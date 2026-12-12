import type { RoomState } from "../types";
import {
  PerKeyMutex,
  RoomConflictError,
  RoomNotFoundError,
  type RoomStore,
} from "./types";

const GLOBAL_MEMORY_KEY = "__parkin_memory_room_store_v2__";
const DEFAULT_TTL_MS = 60 * 60 * 24 * 1000; // 24 horas

interface StoredEntry {
  room: RoomState;
  expiresAt: number;
}

interface MemoryStoreGlobals {
  rooms: Map<string, StoredEntry>;
  mutex: PerKeyMutex;
}

function getSharedMemoryGlobals(): MemoryStoreGlobals {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_MEMORY_KEY]?: MemoryStoreGlobals;
  };
  if (!g[GLOBAL_MEMORY_KEY]) {
    g[GLOBAL_MEMORY_KEY] = {
      rooms: new Map<string, StoredEntry>(),
      mutex: new PerKeyMutex(),
    };
  }
  return g[GLOBAL_MEMORY_KEY];
}

export class MemoryRoomStore implements RoomStore {
  readonly backendName = "memory";
  private readonly rooms: Map<string, StoredEntry>;
  private readonly mutex: PerKeyMutex;
  private readonly ttlMs: number;

  constructor(isolated = false, ttlMs = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
    if (isolated) {
      this.rooms = new Map<string, StoredEntry>();
      this.mutex = new PerKeyMutex();
    } else {
      const shared = getSharedMemoryGlobals();
      this.rooms = shared.rooms;
      this.mutex = shared.mutex;
    }
  }

  private pruneExpired(now = Date.now()): void {
    if (this.rooms.size <= 100) return;
    for (const [id, entry] of this.rooms.entries()) {
      if (entry.expiresAt <= now) {
        this.rooms.delete(id);
      }
    }
  }

  private getValidEntry(roomId: string, now = Date.now()): RoomState | null {
    const entry = this.rooms.get(roomId);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
      this.rooms.delete(roomId);
      return null;
    }
    return entry.room;
  }

  async create(room: RoomState): Promise<RoomState> {
    return this.mutex.run(room.id, async () => {
      const now = Date.now();
      this.pruneExpired(now);
      if (this.getValidEntry(room.id, now)) {
        throw new RoomConflictError(room.id);
      }
      const copy = structuredClone(room);
      this.rooms.set(room.id, { room: copy, expiresAt: now + this.ttlMs });
      return structuredClone(copy);
    });
  }

  async get(roomId: string): Promise<RoomState | null> {
    const found = this.getValidEntry(roomId);
    return found ? structuredClone(found) : null;
  }

  async save(room: RoomState): Promise<RoomState> {
    return this.mutex.run(room.id, async () => {
      const now = Date.now();
      this.pruneExpired(now);
      const copy = structuredClone(room);
      this.rooms.set(room.id, { room: copy, expiresAt: now + this.ttlMs });
      return structuredClone(copy);
    });
  }

  async update(
    roomId: string,
    updater: (current: RoomState) => Promise<RoomState> | RoomState
  ): Promise<RoomState> {
    return this.mutex.run(roomId, async () => {
      const now = Date.now();
      const existing = this.getValidEntry(roomId, now);
      if (!existing) {
        throw new RoomNotFoundError(roomId);
      }
      const updated = await updater(structuredClone(existing));
      const copy = structuredClone(updated);
      this.rooms.set(roomId, { room: copy, expiresAt: now + this.ttlMs });
      return structuredClone(copy);
    });
  }
}
