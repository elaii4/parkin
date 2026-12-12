import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  RedisLockTimeoutError,
  RoomConflictError,
  RoomNotFoundError,
} from "../store/room-store";

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BadRequestError("El cuerpo de la petición debe ser JSON válido.");
  }
}

export function assertValidRoomId(roomId: string): string {
  const clean = roomId.trim();
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(clean)) {
    throw new BadRequestError("El identificador de sala es inválido.");
  }
  return clean;
}

const KNOWN_DOMAIN_MESSAGES = new Set([
  "El identificador de sala es inválido.",
  "La encuesta ya cerró; no se pueden sumar nuevos invitados.",
  "Participante o mensaje inválido.",
  "Subtotal o propina inválidos.",
  "La división queda fija después del primer pago.",
  "Los montos personalizados deben cubrir el total con propina.",
  "El proveedor devolvió una división inválida.",
]);

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof BadRequestError) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Datos de entrada inválidos." },
      { status: 400 }
    );
  }
  if (err instanceof RoomNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof RoomConflictError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }
  if (err instanceof RedisLockTimeoutError) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }
  if (err instanceof Error && KNOWN_DOMAIN_MESSAGES.has(err.message)) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }

  console.error("[Parkin API Error]", err);
  return NextResponse.json(
    { error: "Error interno del servidor." },
    { status: 500 }
  );
}
