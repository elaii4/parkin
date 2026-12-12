import { randomUUID } from "node:crypto";
import type { BookingProvider, PaymentProvider, VenueProvider } from "../providers/interfaces";
import type { RoomActionPayload, RoomState, SendMessagePayload } from "../types";
import { recordEvent } from "./activity";
import { collectPayments, markPaid, remindUnpaid } from "./cobrador";
import { extractPreferences, remindPending } from "./encuestador";
import { createGeminiLanguage, type AgentLanguage } from "./gemini";
import { planVenues } from "./planificador";
import { reserveVenue } from "./reservador";

interface OrchestratorProviders {
  venues: VenueProvider;
  booking: BookingProvider;
  payment: PaymentProvider;
}

const DEMO_REPLIES = [
  "Hasta $25 en Casco Viejo, rooftop a las 8pm. Sin mariscos.",
  "Máximo $22 en San Francisco, tapas a las 8pm.",
  "Hasta $30 en Casco Viejo, algo chill a las 8pm.",
];

export class Orchestrator {
  constructor(
    private readonly providers: OrchestratorProviders,
    private readonly language: AgentLanguage = createGeminiLanguage(),
  ) {}

  // Persist the returned state in a serialized update per room.
  // Providers should deduplicate external operations by roomId when retried.
  async sendMessage(state: RoomState, payload: SendMessagePayload): Promise<RoomState> {
    const room = structuredClone(state);
    await this.addMessage(room, payload.senderId, payload.content, this.language);
    await this.advancePoll(room);
    this.applyReminders(room, Date.now());
    return room;
  }

  async dispatchAction(state: RoomState, action: RoomActionPayload): Promise<RoomState> {
    const room = structuredClone(state);
    switch (action.type) {
      case "JOIN_GUEST": {
        const name = action.name.trim();
        if (!name) break;
        const existing = room.participants.some(
          (p) => p.name.toLowerCase() === name.toLowerCase()
        );
        if (existing) break;
        if (room.phase !== "POLLING") {
          throw new Error("La encuesta ya cerró; no se pueden sumar nuevos invitados.");
        }
        room.participants.push({
          id: randomUUID(),
          name,
          isOrganizer: false,
          nudgeCount: 0,
          preferences: {
            zones: [],
            vibes: [],
            timeSlots: [],
            vetoes: [],
            responded: false,
          },
        });
        recordEvent(room, "ENCUESTADOR", "Invitado unido", name);
        break;
      }
      case "SIMULATE_REPLIES": {
        if (room.phase !== "POLLING") break;
        const pending = room.participants.filter((participant) => !participant.preferences.responded);
        const offline: AgentLanguage = { generate: async () => undefined };
        for (const [index, participant] of pending.entries()) {
          await this.addMessage(room, participant.id, DEMO_REPLIES[index % DEMO_REPLIES.length], offline);
        }
        await this.advancePoll(room);
        break;
      }
      case "NUDGE_PENDING":
        if (room.phase === "POLLING") remindPending(room, false);
        break;
      case "CLOSE_POLL":
        await this.advancePoll(room, true);
        break;
      case "CONFIRM_VENUE":
        await this.confirmVenue(room, action.venueId);
        break;
      case "UPDATE_SPLIT":
        if (room.phase === "COLLECTING") {
          await collectPayments(room, action, this.providers.payment, this.language);
        }
        break;
      case "MARK_PAID":
        if (room.phase === "COLLECTING") markPaid(room, action.participantId);
        break;
      case "NUDGE_UNPAID":
        if (room.phase === "COLLECTING") remindUnpaid(room, false);
        break;
    }
    this.applyReminders(room, Date.now());
    return room;
  }

  runReminders(state: RoomState, now = Date.now()): RoomState {
    const room = structuredClone(state);
    this.applyReminders(room, now);
    return room;
  }

  private applyReminders(room: RoomState, now: number) {
    if (room.phase === "POLLING" && now - Date.parse(room.createdAt) >= 5 * 60_000) {
      remindPending(room, true);
    }
    const collecting = room.agentLogs.find((event) => event.phase === "COLLECTING");
    if (room.phase === "COLLECTING" && collecting && now - Date.parse(collecting.timestamp) >= 10 * 60_000) {
      remindUnpaid(room, true);
    }
  }

  private async addMessage(room: RoomState, senderId: string, text: string, language: AgentLanguage) {
    const participant = room.participants.find((entry) => entry.id === senderId);
    const content = text.trim();
    if (!participant || !content) throw new Error("Participante o mensaje inválido.");
    const timestamp = new Date().toISOString();
    room.messages.push({
      id: randomUUID(), senderId, senderName: participant.name, senderType: "USER", content, timestamp,
    });
    room.updatedAt = timestamp;
    if (room.phase !== "POLLING") return;
    participant.preferences = await extractPreferences(content, participant.preferences, language);
    if (participant.preferences.responded) {
      recordEvent(room, "ENCUESTADOR", "Respuesta registrada", participant.name);
    }
  }

  private async advancePoll(room: RoomState, force = false) {
    if (room.phase !== "POLLING" || !room.participants.length) return;
    const responded = room.participants.filter((participant) => participant.preferences.responded).length;
    if (!force && responded / room.participants.length < room.quorumThreshold) return;
    try {
      await planVenues(room, this.providers.venues, this.language);
    } catch {
      recordEvent(room, "PLANIFICADOR", "Búsqueda pendiente", "Puedes volver a cerrar la encuesta para reintentar.");
    }
  }

  private async confirmVenue(room: RoomState, venueId: string) {
    if (room.phase !== "PLANNING" && room.phase !== "RESERVING") return;
    if (room.phase === "RESERVING" && room.selectedVenueId !== venueId) return;
    const venue = room.rankedVenues.find((entry) => entry.venue.id === venueId && !entry.disqualifiedBy.length)?.venue;
    if (!venue) return;
    if (room.phase === "PLANNING") {
      room.selectedVenueId = venueId;
      room.phase = "RESERVING";
      recordEvent(room, "RESERVADOR", "Reserva solicitada", venue.name);
    }
    try {
      await reserveVenue(room, venue, this.providers.booking, this.language);
      await collectPayments(room, {
        subtotal: venue.avgPrice * room.participants.length, tipPercent: 10, splitMode: "EQUAL",
      }, this.providers.payment, this.language);
    } catch {
      const agent = room.booking ? "COBRADOR" : "RESERVADOR";
      recordEvent(room, agent, "Operación pendiente", "Puedes volver a confirmar el mismo lugar para reintentar.");
    }
  }
}
