import { randomUUID } from "node:crypto";
import type { RoomState } from "../types";
import {
  PerKeyMutex,
  RoomConflictError,
  RoomNotFoundError,
  type RoomStore,
} from "./types";

const DEFAULT_TTL_SECONDS = 60 * 60 * 24; // 24 horas
const LOCK_TTL_MS = 20_000;
const LOCK_WAIT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 4_000;

export class RedisTransportError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "RedisTransportError";
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

export class RedisLockTimeoutError extends Error {
  constructor(roomId: string) {
    super(`Tiempo de espera agotado al bloquear la sala "${roomId}".`);
    this.name = "RedisLockTimeoutError";
  }
}

export interface RedisStoreOptions {
  url: string;
  token: string;
  keyPrefix?: string;
  ttlSeconds?: number;
  fetchImpl?: typeof fetch;
}

const RELEASE_LOCK_LUA =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RedisRoomStore implements RoomStore {
  readonly backendName = "redis";
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly keyPrefix: string;
  private readonly ttlSeconds: number;
  private readonly fetchImpl: typeof fetch;
  private readonly localMutex = new PerKeyMutex();

  constructor(options: RedisStoreOptions) {
    this.baseUrl = options.url.replace(/\/+$/, "");
    this.token = options.token;
    this.keyPrefix = options.keyPrefix ?? "parkin:room:";
    this.ttlSeconds = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private roomKey(roomId: string): string {
    return `${this.keyPrefix}${roomId}`;
  }

  private lockKey(roomId: string): string {
    return `${this.keyPrefix}lock:${roomId}`;
  }

  private async command<T = unknown>(args: Array<string | number>): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.baseUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new RedisTransportError("Error de red comunicándose con Upstash Redis.", err);
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => response.statusText);
      throw new RedisTransportError(
        `Upstash Redis respondió HTTP ${response.status}: ${detail}`
      );
    }

    let payload: { result?: T; error?: string };
    try {
      payload = (await response.json()) as { result?: T; error?: string };
    } catch (err) {
      throw new RedisTransportError("Respuesta JSON inválida de Upstash Redis.", err);
    }

    if (payload.error) {
      throw new RedisTransportError(`Error de comando Redis: ${payload.error}`);
    }

    return payload.result as T;
  }

  async ping(): Promise<boolean> {
    const res = await this.command<string>(["PING"]);
    return res === "PONG";
  }

  async create(room: RoomState): Promise<RoomState> {
    return this.localMutex.run(room.id, async () => {
      const copy = structuredClone(room);
      const res = await this.command<string | null>([
        "SET",
        this.roomKey(room.id),
        JSON.stringify(copy),
        "EX",
        this.ttlSeconds,
        "NX",
      ]);
      if (res !== "OK") {
        throw new RoomConflictError(room.id);
      }
      return structuredClone(copy);
    });
  }

  async get(roomId: string): Promise<RoomState | null> {
    const raw = await this.command<string | null>(["GET", this.roomKey(roomId)]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as RoomState;
    } catch (err) {
      throw new RedisTransportError(`Estado corrupto en Redis para "${roomId}".`, err);
    }
  }

  async save(room: RoomState): Promise<RoomState> {
    return this.localMutex.run(room.id, async () => {
      const copy = structuredClone(room);
      await this.command<string>([
        "SET",
        this.roomKey(room.id),
        JSON.stringify(copy),
        "EX",
        this.ttlSeconds,
      ]);
      return structuredClone(copy);
    });
  }

  async update(
    roomId: string,
    updater: (current: RoomState) => Promise<RoomState> | RoomState
  ): Promise<RoomState> {
    return this.localMutex.run(roomId, async () => {
      const lockKey = this.lockKey(roomId);
      const lockToken = randomUUID();
      const deadline = Date.now() + LOCK_WAIT_MS;
      let acquired = false;

      let attempt = 0;
      while (Date.now() < deadline) {
        const res = await this.command<string | null>([
          "SET",
          lockKey,
          lockToken,
          "NX",
          "PX",
          LOCK_TTL_MS,
        ]);
        if (res === "OK") {
          acquired = true;
          break;
        }
        const backoffMs = Math.min(400, Math.round(50 * 1.5 ** attempt));
        attempt += 1;
        await sleep(backoffMs + Math.floor(Math.random() * 45));
      }

      if (!acquired) {
        throw new RedisLockTimeoutError(roomId);
      }

      try {
        const existing = await this.get(roomId);
        if (!existing) {
          throw new RoomNotFoundError(roomId);
        }
        const updated = await updater(structuredClone(existing));
        const copy = structuredClone(updated);
        await this.command<string>([
          "SET",
          this.roomKey(roomId),
          JSON.stringify(copy),
          "EX",
          this.ttlSeconds,
        ]);
        return structuredClone(copy);
      } finally {
        await this.command<number>([
          "EVAL",
          RELEASE_LOCK_LUA,
          1,
          lockKey,
          lockToken,
        ]).catch(() => undefined);
      }
    });
  }
}
