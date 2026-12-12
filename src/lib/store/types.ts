import type { RoomState } from "../types";

export class RoomNotFoundError extends Error {
  constructor(roomId: string) {
    super(`Sala "${roomId}" no encontrada.`);
    this.name = "RoomNotFoundError";
  }
}

export class RoomConflictError extends Error {
  constructor(roomId: string) {
    super(`La sala "${roomId}" ya existe.`);
    this.name = "RoomConflictError";
  }
}

/**
 * Contrato de persistencia desacoplada para salas de Parkin.
 * Todas las mutaciones concurrentes sobre una misma sala deben ejecutarse
 * mediante `update()` para garantizar serialización por `roomId`.
 */
export interface RoomStore {
  readonly backendName: string;
  create(room: RoomState): Promise<RoomState>;
  get(roomId: string): Promise<RoomState | null>;
  save(room: RoomState): Promise<RoomState>;
  update(
    roomId: string,
    updater: (current: RoomState) => Promise<RoomState> | RoomState
  ): Promise<RoomState>;
}

/**
 * Serializa operaciones asincrónicas por `roomId` dentro del proceso actual
 * para evitar condiciones de carrera en memoria o contención innecesaria de locks.
 */
export class PerKeyMutex {
  private readonly chains = new Map<string, Promise<unknown>>();

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.chains.get(key) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(task);
    const tail = next.then(
      () => undefined,
      () => undefined
    );
    this.chains.set(key, tail);
    tail.finally(() => {
      if (this.chains.get(key) === tail) {
        this.chains.delete(key);
      }
    });
    return next;
  }
}
