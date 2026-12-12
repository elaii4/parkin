import { createHash } from "node:crypto";
import type { BookingConfirmation } from "../../types";
import type { BookingProvider, BookingRequest } from "../interfaces";

const BOOKING_CACHE_KEY = "__parkin_mock_booking_cache_v1__";

function getBookingCache(): Map<string, BookingConfirmation> {
  const g = globalThis as typeof globalThis & {
    [BOOKING_CACHE_KEY]?: Map<string, BookingConfirmation>;
  };
  if (!g[BOOKING_CACHE_KEY]) {
    g[BOOKING_CACHE_KEY] = new Map<string, BookingConfirmation>();
  }
  return g[BOOKING_CACHE_KEY];
}

function deterministicConfirmationCode(roomId: string, venueId: string): string {
  const digest = createHash("sha256")
    .update(`${roomId}:${venueId}`)
    .digest();
  const num = ((digest[0] << 8) | digest[1]) % 9000 + 1000;
  return `PK-${num}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Convierte descripciones como "2026-12-12 20:00" o "Hoy sábado 20:30"
 * en una fecha UTC válida (asumiendo UTC-5 Panamá/MX cuando no hay zona horaria explícita).
 */
function resolveEventWindow(dateTime: string): { start: Date; end: Date } {
  const isoDateMatch = dateTime.match(/(\d{4})-(\d{2})-(\d{2})/);
  const timeMatch = dateTime.match(/(\d{1,2}):(\d{2})/);

  const now = new Date();
  const year = isoDateMatch ? Number(isoDateMatch[1]) : now.getUTCFullYear();
  const month = isoDateMatch ? Number(isoDateMatch[2]) - 1 : now.getUTCMonth();
  const day = isoDateMatch ? Number(isoDateMatch[3]) : now.getUTCDate();
  const hour = timeMatch ? Number(timeMatch[1]) : 20;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;

  // Hora local Panamá/MX (UTC-5) convertida a UTC (+5h)
  const startUtcMs = Date.UTC(year, month, day, hour + 5, minute, 0);
  const start = new Date(startUtcMs);
  const end = new Date(startUtcMs + 3 * 60 * 60 * 1000);
  return { start, end };
}

export function buildIcsCalendar(params: {
  confirmationCode: string;
  roomId: string;
  venueName: string;
  address: string;
  dateTime: string;
  partySize: number;
  organizerName: string;
}): string {
  const { start, end } = resolveEventWindow(params.dateTime);
  const dtStamp = formatIcsUtc(new Date());

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Parkin Multi-Agent//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${params.confirmationCode}-${params.roomId}@parkin.app`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(`Parkin @ ${params.venueName}`)}`,
    `LOCATION:${escapeIcsText(params.address)}`,
    `DESCRIPTION:${escapeIcsText(
      `Reserva confirmada (${params.confirmationCode}) para ${params.partySize} personas. Organiza: ${params.organizerName}.`
    )}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export class MockBookingProvider implements BookingProvider {
  readonly name = "mock-booking";

  async createBooking(req: BookingRequest): Promise<BookingConfirmation> {
    const cacheKey = `${req.roomId}:${req.venue.id}`;
    const cache = getBookingCache();
    const existing = cache.get(cacheKey);
    if (existing) {
      return structuredClone(existing);
    }

    const confirmationCode = deterministicConfirmationCode(req.roomId, req.venue.id);
    const icsContent = buildIcsCalendar({
      confirmationCode,
      roomId: req.roomId,
      venueName: req.venue.name,
      address: req.venue.address,
      dateTime: req.dateTime,
      partySize: req.partySize,
      organizerName: req.organizerName,
    });

    const confirmation: BookingConfirmation = {
      confirmationCode,
      venueId: req.venue.id,
      venueName: req.venue.name,
      address: req.venue.address,
      dateTime: req.dateTime,
      partySize: req.partySize,
      icsContent,
      provider: "mock",
    };

    cache.set(cacheKey, structuredClone(confirmation));
    return confirmation;
  }
}
