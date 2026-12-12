import { createHash } from "node:crypto";
import type { BookingConfirmation } from "../../types";
import type { BookingProvider, BookingRequest } from "../interfaces";
import { buildIcsCalendar } from "./ics";

export { buildIcsCalendar } from "./ics";

const BOOKING_CACHE_KEY = "__parkin_mock_booking_cache_v1__";
const MAX_BOOKING_CACHE_ENTRIES = 500;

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

    if (cache.size >= MAX_BOOKING_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(cacheKey, structuredClone(confirmation));
    return confirmation;
  }
}
