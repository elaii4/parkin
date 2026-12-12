import { z } from "zod";
import type { BookingProvider } from "../providers/interfaces";
import type { RoomState, VenueCandidate } from "../types";
import { announce, recordEvent } from "./activity";
import type { AgentLanguage } from "./gemini";

export async function reserveVenue(
  room: RoomState, venue: VenueCandidate, provider: BookingProvider, language: AgentLanguage,
) {
  if (room.booking) return;
  const preferredSlots = room.participants.flatMap((participant) => participant.preferences.timeSlots);
  const count = (slot: string) => preferredSlots.filter((value) => value === slot).length;
  const slot = [...venue.availableSlots].sort((a, b) => count(b) - count(a) || a.localeCompare(b))[0];
  const dateTime = slot && !/\b\d{1,2}:\d{2}\b/.test(room.targetDate)
    ? `${room.targetDate} ${slot}` : room.targetDate;
  const booking = await provider.createBooking({
    roomId: room.id,
    venue,
    dateTime,
    partySize: room.participants.length,
    organizerName: room.participants.find((participant) => participant.isOrganizer)?.name ?? "Organizador",
  });
  room.booking = booking;
  const heading = await language.generate(
    z.object({ opening: z.enum(["¡Mesa lista!", "¡Ya quedó la reserva!"]) }),
    "Elige una frase de apertura para anunciar una reserva confirmada en el chat de Parkin.",
    { partySize: booking.partySize },
  );
  const detail = `${booking.venueName}, ${booking.dateTime}, ${booking.partySize} personas. Código: ${booking.confirmationCode}.`;
  recordEvent(room, "RESERVADOR", "Reserva confirmada", detail);
  announce(room, "RESERVADOR", `${heading?.opening ?? "¡Mesa lista!"} ${detail} La invitación de calendario está en el panel.`);
}
