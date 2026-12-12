import type { RoomState } from "../types";
import {
  PerKeyMutex,
  RoomConflictError,
  RoomNotFoundError,
  type RoomStore,
} from "./types";

const GLOBAL_MEMORY_KEY = "__parkin_memory_room_store_v1__";

interface MemoryStoreGlobals {
  rooms: Map<string, RoomState>;
  mutex: PerKeyMutex;
}

function getSharedMemoryGlobals(): MemoryStoreGlobals {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_MEMORY_KEY]?: MemoryStoreGlobals;
  };
  if (!g[GLOBAL_MEMORY_KEY]) {
    g[GLOBAL_MEMORY_KEY] = {
      rooms: new Map<string, RoomState>(),
      mutex: new PerKeyMutex(),
    };
  }
  return g[GLOBAL_MEMORY_KEY];
}

export class MemoryRoomStore implements RoomStore {
  readonly backendName = "memory";
  private readonly rooms: Map<string, RoomState>;
  private readonly mutex: PerKeyMutex;

  constructor(isolated = false) {
    if (isolated) {
      this.rooms = new Map<string, RoomState>();
      this.mutex = new PerKeyMutex();
    } else {
      const shared = getSharedMemoryGlobals();
      this.rooms = shared.rooms;
      this.mutex = shared.mutex;
    }
  }

  async create(room: RoomState): Promise<RoomState> {
    return this.mutex.run(room.id, async () => {
      if (this.rooms.has(room.id)) {
        throw new RoomConflictError(room.id);
      }
      const copy = structuredClone(room);
      this.rooms.set(room.id, copy);
      return structuredClone(copy);
    });
  }

  async get(roomId: string): Promise<RoomState | null> {
    const found = this.rooms.get(roomId);
    return found ? structuredClone(found) : null;
  }

  async save(room: RoomState): Promise<RoomState> {
    return this.mutex.run(room.id, async () => {
      const copy = structuredClone(room);
      this.rooms.set(room.id, copy);
      return structuredClone(copy);
    });
  }

  async update(
    roomId: string,
    updater: (current: RoomState) => Promise<RoomState> | RoomState
  ): Promise<RoomState> {
    return this.mutex.run(roomId, async () => {
      const existing = this.rooms.get(roomId);
      if (!existing) {
        throw new RoomNotFoundError(roomId);
      }
      const updated = await updater(structuredClone(existing));
      const copy = structuredClone(updated);
      this.rooms.set(roomId, copy);
      return structuredClone(copy);
    });
  }
}
