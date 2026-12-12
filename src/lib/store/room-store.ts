import type { RoomState } from "../types";
import { MemoryRoomStore } from "./memory-store";
import { RedisRoomStore, RedisTransportError } from "./redis-store";
import {
  PerKeyMutex,
  RoomNotFoundError,
  type RoomStore,
} from "./types";

export { RoomConflictError, RoomNotFoundError } from "./types";
export type { RoomStore } from "./types";
export { MemoryRoomStore } from "./memory-store";
export { RedisLockTimeoutError, RedisRoomStore, RedisTransportError } from "./redis-store";

export interface StoreDiagnostics {
  configuredBackend: "redis" | "memory";
  redisUrlConfigured: boolean;
  fallbackActive: boolean;
  lastFallbackReason?: string;
}

/**
 * Store resiliente: usa Upstash Redis cuando está configurado y hace fallback
 * automático al MemoryRoomStore (con espejo local en cada operación exitosa)
 * si Redis no está configurado o falla por red/disponibilidad.
 */
export class ResilientRoomStore implements RoomStore {
  private readonly mutex = new PerKeyMutex();
  private fallbackActive = false;
  private lastFallbackReason?: string;

  constructor(
    private readonly primary: RedisRoomStore | null,
    private readonly fallback: MemoryRoomStore
  ) {}

  get backendName(): string {
    return this.primary && !this.fallbackActive ? "redis" : "memory";
  }

  getDiagnostics(): StoreDiagnostics {
    return {
      configuredBackend: this.primary ? "redis" : "memory",
      redisUrlConfigured: Boolean(this.primary),
      fallbackActive: this.fallbackActive,
      lastFallbackReason: this.lastFallbackReason,
    };
  }

  private markFallback(err: unknown) {
    this.fallbackActive = true;
    this.lastFallbackReason =
      err instanceof Error ? err.message : "Error desconocido de Redis.";
    console.warn("[RoomStore] Fallback automático a memoria:", this.lastFallbackReason);
  }

  private clearFallback() {
    this.fallbackActive = false;
    this.lastFallbackReason = undefined;
  }

  async create(room: RoomState): Promise<RoomState> {
    if (!this.primary) {
      return this.fallback.create(room);
    }

    try {
      const created = await this.primary.create(room);
      this.clearFallback();
      await this.fallback.save(created).catch(() => undefined);
      return created;
    } catch (err) {
      if (!(err instanceof RedisTransportError)) {
        throw err;
      }
      this.markFallback(err);
      return this.fallback.create(room);
    }
  }

  async get(roomId: string): Promise<RoomState | null> {
    if (!this.primary) {
      return this.fallback.get(roomId);
    }

    try {
      const found = await this.primary.get(roomId);
      this.clearFallback();
      if (found) {
        await this.fallback.save(found).catch(() => undefined);
        return found;
      }
      // Si la sala se creó mientras Redis estuvo caído, permite leerla desde memoria.
      return await this.fallback.get(roomId);
    } catch (err) {
      if (!(err instanceof RedisTransportError)) {
        throw err;
      }
      this.markFallback(err);
      return this.fallback.get(roomId);
    }
  }

  async save(room: RoomState): Promise<RoomState> {
    if (!this.primary) {
      return this.fallback.save(room);
    }

    try {
      const saved = await this.primary.save(room);
      this.clearFallback();
      await this.fallback.save(saved).catch(() => undefined);
      return saved;
    } catch (err) {
      if (!(err instanceof RedisTransportError)) {
        throw err;
      }
      this.markFallback(err);
      return this.fallback.save(room);
    }
  }

  async update(
    roomId: string,
    updater: (current: RoomState) => Promise<RoomState> | RoomState
  ): Promise<RoomState> {
    if (!this.primary) {
      return this.fallback.update(roomId, updater);
    }

    return this.mutex.run(roomId, async () => {
      try {
        const updated = await this.primary!.update(roomId, updater);
        this.clearFallback();
        await this.fallback.save(updated).catch(() => undefined);
        return updated;
      } catch (err) {
        if (err instanceof RoomNotFoundError) {
          // Si la sala solo existe en memoria (p. ej. creada durante caída de Redis), la actualiza ahí.
          const inMemory = await this.fallback.get(roomId);
          if (inMemory) {
            return this.fallback.update(roomId, updater);
          }
          throw err;
        }
        if (!(err instanceof RedisTransportError)) {
          throw err;
        }
        this.markFallback(err);
        return this.fallback.update(roomId, updater);
      }
    });
  }
}

export function createRoomStore(env: NodeJS.ProcessEnv = process.env): ResilientRoomStore {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const primary = url && token ? new RedisRoomStore({ url, token }) : null;
  return new ResilientRoomStore(primary, new MemoryRoomStore());
}

const GLOBAL_STORE_KEY = "__parkin_resilient_room_store_v1__";

export function getRoomStore(): ResilientRoomStore {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_STORE_KEY]?: ResilientRoomStore;
  };
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = createRoomStore();
  }
  return g[GLOBAL_STORE_KEY];
}
