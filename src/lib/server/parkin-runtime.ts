import { randomBytes, randomUUID } from "node:crypto";
import { Orchestrator } from "../agents/orchestrator";
import { MockBookingProvider } from "../providers/booking/mock-booking";
import { MockPaymentProvider } from "../providers/payment/mock-payment";
import {
  createVenueProvider,
  type HybridVenueProvider,
} from "../providers/venues/hybrid-venues";
import { createRoomStore, getRoomStore, type ResilientRoomStore } from "../store/room-store";
import type { CreateRoomPayload, Participant, RoomState } from "../types";

export interface ParkinRuntime {
  store: ResilientRoomStore;
  venueProvider: HybridVenueProvider;
  bookingProvider: MockBookingProvider;
  paymentProvider: MockPaymentProvider;
  orchestrator: Orchestrator;
}

export function createParkinRuntime(
  env: NodeJS.ProcessEnv = process.env,
  useSharedStore = false
): ParkinRuntime {
  const store = useSharedStore ? getRoomStore() : createRoomStore(env);
  const venueProvider = createVenueProvider(env);
  const bookingProvider = new MockBookingProvider();
  const paymentProvider = new MockPaymentProvider();
  const orchestrator = new Orchestrator({
    venues: venueProvider,
    booking: bookingProvider,
    payment: paymentProvider,
  });

  return {
    store,
    venueProvider,
    bookingProvider,
    paymentProvider,
    orchestrator,
  };
}

const GLOBAL_RUNTIME_KEY = "__parkin_server_runtime_v1__";

export function getParkinRuntime(): ParkinRuntime {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_RUNTIME_KEY]?: ParkinRuntime;
  };
  if (!g[GLOBAL_RUNTIME_KEY]) {
    g[GLOBAL_RUNTIME_KEY] = createParkinRuntime(process.env, true);
  }
  return g[GLOBAL_RUNTIME_KEY];
}

function emptyPreferences(): Participant["preferences"] {
  return {
    zones: [],
    vibes: [],
    timeSlots: [],
    vetoes: [],
    responded: false,
  };
}

export function buildInitialRoomState(payload: CreateRoomPayload): RoomState {
  const id = randomBytes(4).toString("hex");
  const now = new Date().toISOString();
  const organizerName = payload.organizerName.trim() || "Organizador";
  const title = payload.title.trim() || "Parkin del Viernes";
  const city = payload.city.trim() || "Ciudad de Panamá";
  const currency = payload.currency.trim() || "USD";
  const targetDate = payload.targetDate.trim() || "Hoy";

  const organizer: Participant = {
    id: "p_org",
    name: organizerName,
    isOrganizer: true,
    preferences: emptyPreferences(),
    nudgeCount: 0,
  };

  const rawGuests =
    payload.guestNames.length > 0
      ? payload.guestNames
      : payload.useDemoPreset
      ? ["Ana", "Luis", "Sofía"]
      : [];

  const seenNames = new Set([organizerName.toLowerCase()]);
  const guests: Participant[] = [];

  for (const rawName of rawGuests) {
    const clean = rawName.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    guests.push({
      id: `p_${guests.length + 1}`,
      name: clean,
      isOrganizer: false,
      preferences: emptyPreferences(),
      nudgeCount: 0,
    });
  }

  const participants = [organizer, ...guests];

  return {
    id,
    title,
    city,
    currency,
    targetDate,
    phase: "POLLING",
    quorumThreshold: 0.7,
    participants,
    messages: [
      {
        id: randomUUID(),
        senderId: "agent-encuestador",
        senderName: "Encuestador",
        senderType: "AGENT",
        agentRole: "ENCUESTADOR",
        content: `¡Hola grupo! Vamos a armar este plan sin que ${organizer.name} tenga que perseguir a nadie. Cuéntenme por aquí más o menos cuánto quieren gastar, qué zona les queda bien, qué ambiente buscan y si hay algo que prefieran evitar (como mariscos).`,
        timestamp: now,
      },
    ],
    rankedVenues: [],
    agentLogs: [
      {
        id: randomUUID(),
        agent: "SISTEMA",
        phase: "POLLING",
        title: "Sala creada",
        detail: `Se inició "${title}" con ${participants.length} ${
          participants.length === 1 ? "participante" : "participantes"
        } en ${city}.`,
        timestamp: now,
      },
      {
        id: randomUUID(),
        agent: "ENCUESTADOR",
        phase: "POLLING",
        title: "Ronda de preferencias abierta",
        detail:
          "Esperando presupuesto, zona, vibe, horario y vetos duros del grupo (quórum 70%).",
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
