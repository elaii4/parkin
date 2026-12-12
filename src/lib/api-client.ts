/**
 * =============================================================================
 * CLIENTE HTTP DESACOPLADO — PERSONA 1 (FRONTEND) <-> PERSONA 3 (API ROUTES)
 * =============================================================================
 * QUÉ HACE:
 *   Centraliza TODAS las llamadas del frontend hacia el backend:
 *     - POST /api/rooms
 *     - GET  /api/rooms/[id]
 *     - POST /api/rooms/[id]/messages
 *     - POST /api/rooms/[id]/actions
 *
 * PATRÓN DE FALLBACK AUTOMÁTICO ("auto"):
 *   - Si Persona 3 ya desplegó las rutas `/api/rooms/*`, este cliente usa el
 *     backend real (Redis + Agentes Gemini).
 *   - Si la ruta devuelve 404 (aún no implementada en desarrollo), cae
 *     automáticamente al motor local `mock-room-engine.ts` y marca
 *     `backendMode = "mock"` para que la UI muestre el estado real de conexión.
 * =============================================================================
 */

import type {
  CreateRoomPayload,
  RoomActionPayload,
  RoomState,
  SendMessagePayload,
} from "./types";
import {
  mockCreateRoom,
  mockDispatchAction,
  mockGetRoom,
  mockSendMessage,
} from "./demo/mock-room-engine";

export type BackendMode = "live" | "mock";

export interface ApiResult<T> {
  data: T;
  mode: BackendMode;
}

const CONFIGURED_MODE =
  (process.env.NEXT_PUBLIC_API_MODE as "auto" | "live" | "mock" | undefined) ?? "auto";

/**
 * Helper interno: intenta ejecutar la petición HTTP real; si estamos en modo
 * "auto" y el endpoint aún no existe (404 / error de red), delega al fallback.
 */
async function withFallback<T>(
  liveCall: () => Promise<Response>,
  mockCall: () => Promise<T> | T
): Promise<ApiResult<T>> {
  if (CONFIGURED_MODE === "mock") {
    return { data: await mockCall(), mode: "mock" };
  }

  try {
    const res = await liveCall();
    if (res.ok) {
      const json = (await res.json()) as T;
      return { data: json, mode: "live" };
    }
    if (res.status === 404 && CONFIGURED_MODE === "auto") {
      return { data: await mockCall(), mode: "mock" };
    }
    let message = res.statusText;
    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
      if (errJson?.error) {
        message = errJson.error;
      }
    } else {
      const errText = await res.text().catch(() => "");
      if (errText) message = errText;
    }
    throw new Error(message || `API error (${res.status})`);
  } catch (err) {
    if (CONFIGURED_MODE === "auto" && err instanceof TypeError) {
      // Fallo de red local: cae al motor de demo para no bloquear la UI
      return { data: await mockCall(), mode: "mock" };
    }
    throw err;
  }
}

/** Crea una nueva sala de Parkin y retorna su estado inicial. */
export async function createRoom(
  payload: CreateRoomPayload
): Promise<ApiResult<RoomState>> {
  return withFallback(
    () =>
      fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    () => mockCreateRoom(payload)
  );
}

/** Obtiene el estado actual de una sala (usado en carga inicial y polling 1.5s). */
export async function getRoom(
  roomId: string,
  signal?: AbortSignal
): Promise<ApiResult<RoomState | null>> {
  return withFallback(
    () =>
      fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
        cache: "no-store",
        signal,
      }),
    () => mockGetRoom(roomId)
  );
}

/** Envía un mensaje al chat grupal y dispara el Orquestador de agentes. */
export async function sendRoomMessage(
  roomId: string,
  payload: SendMessagePayload
): Promise<ApiResult<RoomState>> {
  return withFallback(
    () =>
      fetch(`/api/rooms/${encodeURIComponent(roomId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    () => mockSendMessage(roomId, payload)
  );
}

/** Ejecuta una acción rápida (simular respuestas, nudge, aprobar lugar, pagar, etc.). */
export async function dispatchRoomAction(
  roomId: string,
  action: RoomActionPayload
): Promise<ApiResult<RoomState>> {
  return withFallback(
    () =>
      fetch(`/api/rooms/${encodeURIComponent(roomId)}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      }),
    () => mockDispatchAction(roomId, action)
  );
}
