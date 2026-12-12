/**
 * =============================================================================
 * MOTOR LOCAL DE DEMO / FALLBACK — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Simula localmente en el navegador el ciclo completo de los 4 agentes
 *   (Encuestador, Planificador ponderado, Reservador y Cobrador) guardando el
 *   estado en `localStorage` cuando no hay backend o `NEXT_PUBLIC_API_MODE=mock`.
 * =============================================================================
 */

import { parsePreferencesDeterministically } from "../agents/preferences-parser";
import { scoreVenues } from "../agents/scoring";
import { buildIcsCalendar } from "../providers/booking/ics";
import {
  detectCityGroup,
  LocalCatalogVenueProvider,
} from "../providers/venues/local-catalog";
import { formatMoney } from "../text";
import type {
  AgentEvent,
  AgentRole,
  BookingConfirmation,
  ChatMessage,
  CreateRoomPayload,
  Participant,
  PaymentPlan,
  RoomActionPayload,
  RoomState,
  SendMessagePayload,
  VenueCandidate,
} from "../types";

const STORAGE_PREFIX = "parkin_mock_room_v1:";
const localCatalog = new LocalCatalogVenueProvider();

const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => Number((cents / 100).toFixed(2));

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function saveRoom(room: RoomState): RoomState {
  room.updatedAt = nowIso();
  if (typeof window !== "undefined") {
    window.localStorage.setItem(`${STORAGE_PREFIX}${room.id}`, JSON.stringify(room));
  }
  return room;
}

function loadRoom(roomId: string): RoomState | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${roomId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RoomState;
  } catch {
    return null;
  }
}

function pushMessage(
  room: RoomState,
  senderId: string,
  senderName: string,
  senderType: "USER" | "AGENT",
  content: string,
  agentRole?: AgentRole
): void {
  const msg: ChatMessage = {
    id: uid("msg"),
    senderId,
    senderName,
    senderType,
    agentRole,
    content,
    timestamp: nowIso(),
  };
  room.messages.push(msg);
}

function pushLog(
  room: RoomState,
  agent: AgentRole,
  title: string,
  detail: string
): void {
  const event: AgentEvent = {
    id: uid("evt"),
    agent,
    phase: room.phase,
    title,
    detail,
    timestamp: nowIso(),
  };
  room.agentLogs.push(event);
}

function mergePreferences(
  text: string,
  current: Participant["preferences"]
): Participant["preferences"] {
  const parsed = parsePreferencesDeterministically(text);
  const merge = (prev: string[], added: string[]) => [...new Set([...prev, ...added])];
  const next = {
    budgetMax: parsed.budgetMax ?? current.budgetMax,
    zones: merge(current.zones, parsed.zones),
    vibes: merge(current.vibes, parsed.vibes),
    timeSlots: merge(current.timeSlots, parsed.timeSlots),
    vetoes: merge(current.vetoes, parsed.vetoes),
  };

  return {
    ...next,
    responded:
      current.responded ||
      next.budgetMax !== undefined ||
      [next.zones, next.vibes, next.timeSlots, next.vetoes].some(
        (values) => values.length > 0
      ),
  };
}

function buildBookingConfirmation(
  room: RoomState,
  venue: VenueCandidate
): BookingConfirmation {
  const codeNum =
    ((room.id.charCodeAt(0) * 131 + venue.id.charCodeAt(0) * 37) % 9000) + 1000;
  const confirmationCode = `PK-${codeNum}`;
  const preferredSlots = room.participants.flatMap((p) => p.preferences.timeSlots);
  const count = (slot: string) =>
    preferredSlots.filter((value) => value === slot).length;
  const slot = [...venue.availableSlots].sort(
    (a, b) => count(b) - count(a) || a.localeCompare(b)
  )[0];
  const dateTime =
    slot && !/\b\d{1,2}:\d{2}\b/.test(room.targetDate)
      ? `${room.targetDate} ${slot}`
      : room.targetDate;
  const organizerName =
    room.participants.find((p) => p.isOrganizer)?.name ?? "Organizador";

  return {
    confirmationCode,
    venueId: venue.id,
    venueName: venue.name,
    address: venue.address,
    dateTime,
    partySize: room.participants.length,
    icsContent: buildIcsCalendar({
      confirmationCode,
      roomId: room.id,
      venueName: venue.name,
      address: venue.address,
      dateTime,
      partySize: room.participants.length,
      organizerName,
    }),
    provider: "mock",
  };
}

function buildPaymentPlan(
  room: RoomState,
  subtotal: number,
  tipPercent: number,
  splitMode: "EQUAL" | "CUSTOM",
  customAmounts?: Record<string, number>
): PaymentPlan {
  if (!Number.isFinite(subtotal) || subtotal < 0 || !Number.isFinite(tipPercent) || tipPercent < 0) {
    throw new Error("Subtotal o propina inválidos.");
  }

  const totalCents = toCents(subtotal * (1 + tipPercent / 100));
  let itemCentsList: number[];

  if (splitMode === "CUSTOM") {
    const sumCents = room.participants.reduce((acc, p) => {
      const val = customAmounts?.[p.id];
      if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
        throw new Error("Los montos personalizados deben cubrir el total con propina.");
      }
      return acc + toCents(val);
    }, 0);
    if (sumCents !== totalCents) {
      throw new Error("Los montos personalizados deben cubrir el total con propina.");
    }
    itemCentsList = room.participants.map((p) => toCents(customAmounts![p.id]));
  } else {
    const count = Math.max(1, room.participants.length);
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents - baseCents * count;
    itemCentsList = room.participants.map(
      (_, idx) => baseCents + (idx < remainder ? 1 : 0)
    );
  }

  const items = room.participants.map((p, idx) => {
    const amount = fromCents(itemCentsList[idx]);
    const amountLabel = amount.toFixed(2);
    const paymentUrl = `https://parkin.pay/r/${encodeURIComponent(
      room.id
    )}/${encodeURIComponent(p.id)}?amount=${amountLabel}&currency=${encodeURIComponent(
      room.currency
    )}`;
    return {
      participantId: p.id,
      participantName: p.name,
      amount,
      status: "PENDING" as const,
      paymentUrl,
      qrPayload: `PARKIN|ROOM:${room.id}|USER:${p.name}|AMOUNT:${amountLabel}${room.currency}`,
      reminderCount: 0,
    };
  });

  return {
    subtotal: fromCents(toCents(subtotal)),
    tipPercent,
    total: fromCents(totalCents),
    currency: room.currency,
    splitMode,
    items,
  };
}

async function maybeTransitionToPlanning(
  room: RoomState,
  forceClose = false
): Promise<void> {
  if (room.phase !== "POLLING") return;
  const respondedCount = room.participants.filter(
    (p) => p.preferences.responded
  ).length;
  const ratio = respondedCount / Math.max(1, room.participants.length);

  if (!forceClose && ratio < room.quorumThreshold) return;

  const candidates = await localCatalog.searchVenues({ city: room.city });
  room.rankedVenues = scoreVenues(room.participants, candidates, room.currency);
  const eligibleTop = room.rankedVenues
    .filter((r) => r.disqualifiedBy.length === 0)
    .slice(0, 3);
  const top = eligibleTop[0];
  const disqCount = room.rankedVenues.filter(
    (r) => r.disqualifiedBy.length > 0
  ).length;

  if (eligibleTop.length === 0) {
    pushLog(
      room,
      "PLANIFICADOR",
      "Sin opciones elegibles",
      "La encuesta sigue abierta."
    );
    pushMessage(
      room,
      "agent-planificador",
      "Planificador",
      "AGENT",
      "No encontré opciones que cumplan todos los vetos a la vez.",
      "PLANIFICADOR"
    );
    return;
  }

  room.phase = "PLANNING";
  pushLog(
    room,
    "PLANIFICADOR",
    "Algoritmo ponderado ejecutado",
    `Quórum ${Math.round(ratio * 100)}% alcanzado. ${disqCount} lugar(es) descartados por veto duro. Mejor opción: ${top.venue.name} (${top.totalScore}/100).`
  );

  const numberedOptions = eligibleTop
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.venue.name} (${item.venue.zone}, ~${formatMoney(
          item.venue.avgPrice,
          room.currency,
          false
        )}, ${item.totalScore}/100)`
    )
    .join("\n");

  pushMessage(
    room,
    "agent-planificador",
    "Planificador",
    "AGENT",
    `Ya crucé lo que dijo el grupo${
      disqCount > 0 ? ` y descarté ${disqCount} lugar(es) por sus vetos` : ""
    }. Estas son las mejores opciones:\n${numberedOptions}\nElige tu favorita en el panel derecho para reservar de una.`,
    "PLANIFICADOR"
  );
}

export function mockCreateRoom(payload: CreateRoomPayload): RoomState {
  const id = Math.random().toString(36).slice(2, 10);
  const organizerName = payload.organizerName.trim() || "Organizador";
  const organizer: Participant = {
    id: "p_org",
    name: organizerName,
    isOrganizer: true,
    preferences: {
      zones: [],
      vibes: [],
      timeSlots: [],
      vetoes: [],
      responded: false,
    },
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
      preferences: {
        zones: [],
        vibes: [],
        timeSlots: [],
        vetoes: [],
        responded: false,
      },
      nudgeCount: 0,
    });
  }

  const room: RoomState = {
    id,
    title: payload.title.trim() || "Parkin del Viernes",
    city: payload.city.trim() || "Ciudad de Panamá",
    currency: payload.currency.trim() || "USD",
    targetDate: payload.targetDate.trim() || "Hoy",
    phase: "POLLING",
    quorumThreshold: 0.7,
    participants: [organizer, ...guests],
    messages: [],
    rankedVenues: [],
    agentLogs: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  pushLog(
    room,
    "SISTEMA",
    "Sala creada",
    `Se inició "${room.title}" con ${room.participants.length} ${
      room.participants.length === 1 ? "participante" : "participantes"
    } en ${room.city}.`
  );
  pushLog(
    room,
    "ENCUESTADOR",
    "Ronda de preferencias abierta",
    "Esperando presupuesto, zona, vibe, horario y vetos duros del grupo (quórum 70%)."
  );
  pushMessage(
    room,
    "agent-encuestador",
    "Encuestador",
    "AGENT",
    `¡Hola grupo! Vamos a armar este plan sin que ${organizer.name} tenga que perseguir a nadie. Cuéntenme por aquí más o menos cuánto quieren gastar, qué zona les queda bien, qué ambiente buscan y si hay algo que prefieran evitar (como mariscos).`,
    "ENCUESTADOR"
  );

  return saveRoom(room);
}

export function mockGetRoom(roomId: string): RoomState | null {
  return loadRoom(roomId);
}

export async function mockSendMessage(
  roomId: string,
  payload: SendMessagePayload
): Promise<RoomState> {
  const room = loadRoom(roomId);
  if (!room) throw new Error("Sala no encontrada en almacenamiento local.");

  const participant = room.participants.find((p) => p.id === payload.senderId);
  const content = payload.content.trim();
  if (!participant || !content) {
    throw new Error("Participante o mensaje inválido.");
  }

  pushMessage(room, participant.id, participant.name, "USER", content);

  if (room.phase === "POLLING") {
    participant.preferences = mergePreferences(content, participant.preferences);
    if (participant.preferences.responded) {
      const summaryParts: string[] = [];
      if (participant.preferences.budgetMax) {
        summaryParts.push(`máx ${participant.preferences.budgetMax} ${room.currency}`);
      }
      if (participant.preferences.zones.length > 0) {
        summaryParts.push(participant.preferences.zones.join("/"));
      }
      if (participant.preferences.vibes.length > 0) {
        summaryParts.push(participant.preferences.vibes.join(", "));
      }
      if (participant.preferences.vetoes.length > 0) {
        summaryParts.push(`veto: no ${participant.preferences.vetoes.join(", ")}`);
      }

      pushLog(
        room,
        "ENCUESTADOR",
        `Preferencias capturadas de ${participant.name}`,
        summaryParts.length > 0
          ? summaryParts.join(" · ")
          : "Respuesta registrada en encuesta."
      );

      const pending = room.participants.filter((p) => !p.preferences.responded);
      if (pending.length > 0) {
        pushMessage(
          room,
          "agent-encuestador",
          "Encuestador",
          "AGENT",
          `Perfecto ${participant.name}, ya tomé nota de lo tuyo. Solo faltan ${pending
            .map((p) => p.name)
            .join(" y ")} para pasarle todo al Planificador.`,
          "ENCUESTADOR"
        );
      }
      await maybeTransitionToPlanning(room, false);
    }
  }

  return saveRoom(room);
}

export async function mockDispatchAction(
  roomId: string,
  action: RoomActionPayload
): Promise<RoomState> {
  const room = loadRoom(roomId);
  if (!room) throw new Error("Sala no encontrada en almacenamiento local.");

  switch (action.type) {
    case "JOIN_GUEST": {
      const clean = action.name.trim();
      if (!clean) break;
      if (room.participants.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
        break;
      }
      if (room.phase !== "POLLING") {
        throw new Error("La encuesta ya cerró; no se pueden sumar nuevos invitados.");
      }
      room.participants.push({
        id: uid("p"),
        name: clean,
        isOrganizer: false,
        preferences: {
          zones: [],
          vibes: [],
          timeSlots: [],
          vetoes: [],
          responded: false,
        },
        nudgeCount: 0,
      });
      pushLog(room, "ENCUESTADOR", "Invitado unido", clean);
      break;
    }

    case "SIMULATE_REPLIES": {
      if (room.phase !== "POLLING") break;
      if (room.participants.length < 2) {
        ["Ana", "Luis", "Sofía"].forEach((name, idx) => {
          if (!room.participants.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
            room.participants.push({
              id: `p_sim_${idx + 1}`,
              name,
              isOrganizer: false,
              preferences: {
                zones: [],
                vibes: [],
                timeSlots: [],
                vetoes: [],
                responded: false,
              },
              nudgeCount: 0,
            });
          }
        });
        pushLog(
          room,
          "SISTEMA",
          "Invitados unidos (Demo)",
          "Ana, Luis y Sofía se unieron a la sala por el link compartible."
        );
      }

      const isCdmx = detectCityGroup(room.city) === "cdmx";
      const canned = isCdmx
        ? [
            "Yo puedo hasta $28 en Roma Norte, algo chill o rooftop a las 8pm. Cero mariscos porfa!",
            "Máximo $22, me sirve Roma Norte o Condesa, pizza o cerveza después de las 8pm.",
            "Por mí $26 en Condesa, cocteles chill a las 8pm.",
          ]
        : [
            "Yo puedo hasta $25 en Casco Viejo, algo chill o rooftop a las 8pm. Cero mariscos porfa!",
            "Máximo $22, me sirve Casco Viejo o San Francisco, vibe tapas o cerveza después de las 8pm.",
            "Por mí $30 en Casco Viejo, rooftop chill a las 8pm.",
          ];
      const pending = room.participants.filter((p) => !p.preferences.responded);
      pending.forEach((p, idx) => {
        const text = canned[idx % canned.length];
        pushMessage(room, p.id, p.name, "USER", text);
        p.preferences = mergePreferences(text, p.preferences);
        pushLog(
          room,
          "ENCUESTADOR",
          `Extracción estructurada (${p.name})`,
          `Presupuesto ${p.preferences.budgetMax ?? "—"} · Zonas: ${
            p.preferences.zones.join(", ") || "—"
          } · Vetos: ${p.preferences.vetoes.join(", ") || "ninguno"}`
        );
      });
      await maybeTransitionToPlanning(room, false);
      break;
    }

    case "NUDGE_PENDING": {
      if (room.phase !== "POLLING") break;
      const pending = room.participants.filter((p) => !p.preferences.responded);
      if (pending.length === 0) break;
      pending.forEach((p) => {
        p.nudgeCount += 1;
      });
      pushLog(
        room,
        "ENCUESTADOR",
        "Recordatorio de encuesta",
        pending.map((p) => p.name).join(", ")
      );
      pushMessage(
        room,
        "agent-encuestador",
        "Encuestador",
        "AGENT",
        `Ey ${pending
          .map((p) => `@${p.name}`)
          .join(" ")}, solo faltan ustedes para cerrar el parkin. Tiren presupuesto, zona y si tienen algún veto en 1 línea.`,
        "ENCUESTADOR"
      );
      break;
    }

    case "CLOSE_POLL": {
      await maybeTransitionToPlanning(room, true);
      break;
    }

    case "CONFIRM_VENUE": {
      if (room.phase !== "PLANNING" && room.phase !== "RESERVING") break;
      const chosen = room.rankedVenues.find(
        (r) => r.venue.id === action.venueId && r.disqualifiedBy.length === 0
      )?.venue;
      if (!chosen) break;

      room.selectedVenueId = chosen.id;
      room.phase = "RESERVING";
      room.booking = buildBookingConfirmation(room, chosen);
      pushLog(
        room,
        "RESERVADOR",
        `Mesa confirmada (${room.booking.confirmationCode})`,
        `${chosen.name} para ${room.participants.length} personas · ${room.booking.dateTime}. Archivo .ics generado.`
      );
      pushMessage(
        room,
        "agent-reservador",
        "Reservador",
        "AGENT",
        `¡Listo! Ya quedó confirmada la mesa en ${chosen.name} para ${room.participants.length} personas (${room.booking.dateTime}) con el código ${room.booking.confirmationCode}. Les dejé la invitación de calendario a la derecha y le paso la cuenta al Cobrador.`,
        "RESERVADOR"
      );

      room.phase = "COLLECTING";
      const estimatedSubtotal = chosen.avgPrice * room.participants.length;
      room.paymentPlan = buildPaymentPlan(room, estimatedSubtotal, 10, "EQUAL");
      pushLog(
        room,
        "COBRADOR",
        "Plan de cobro generado",
        `Total ${formatMoney(room.paymentPlan.total, room.currency)} (incl. 10% propina). Links y QR individuales activos.`
      );
      pushMessage(
        room,
        "agent-cobrador",
        "Cobrador",
        "AGENT",
        `Ya dividí la cuenta estimada: son ${formatMoney(
          room.paymentPlan.total,
          room.currency
        )} en total con 10% de propina. Cada quien tiene su monto y su QR en el panel; apenas paguen tocan "Ya pagué" y yo me encargo de avisar a los que falten.`,
        "COBRADOR"
      );
      break;
    }

    case "UPDATE_SPLIT": {
      if (room.phase !== "COLLECTING" || !room.paymentPlan) break;
      if (room.paymentPlan.items.some((item) => item.status === "PAID")) {
        throw new Error("La división queda fija después del primer pago.");
      }
      room.paymentPlan = buildPaymentPlan(
        room,
        action.subtotal,
        action.tipPercent,
        action.splitMode,
        action.customAmounts
      );
      pushLog(
        room,
        "COBRADOR",
        "Split actualizado",
        `Modo ${action.splitMode === "EQUAL" ? "Equitativo" : "Personalizado"} · Nuevo total ${formatMoney(
          room.paymentPlan.total,
          room.currency
        )}.`
      );
      break;
    }

    case "MARK_PAID": {
      if (room.phase !== "COLLECTING" || !room.paymentPlan) break;
      const item = room.paymentPlan.items.find(
        (i) => i.participantId === action.participantId
      );
      if (!item || item.status === "PAID") break;
      item.status = "PAID";
      item.paidAt = nowIso();

      const remaining = room.paymentPlan.items.filter((i) => i.status === "PENDING");
      pushLog(
        room,
        "COBRADOR",
        `Pago confirmado: ${item.participantName}`,
        `${formatMoney(item.amount, room.currency)} recibido. Pendientes: ${remaining.length}.`
      );

      if (remaining.length === 0) {
        room.phase = "DONE";
        pushLog(
          room,
          "SISTEMA",
          "¡Ya quedó el parkin!",
          "100% del grupo confirmado, mesa reservada y cuenta saldada."
        );
        pushMessage(
          room,
          "agent-cobrador",
          "Cobrador",
          "AGENT",
          `Listo el pago de ${item.participantName}, ya estamos al 100%. ¡Nos vemos en el parkin!`,
          "COBRADOR"
        );
      } else {
        pushMessage(
          room,
          "agent-cobrador",
          "Cobrador",
          "AGENT",
          `Gracias ${item.participantName}, ya anoté tus ${formatMoney(
            item.amount,
            room.currency
          )}. Solo faltan ${remaining.map((r) => r.participantName).join(" y ")}.`,
          "COBRADOR"
        );
      }
      break;
    }

    case "NUDGE_UNPAID": {
      if (room.phase !== "COLLECTING" || !room.paymentPlan) break;
      const unpaid = room.paymentPlan.items.filter((i) => i.status === "PENDING");
      if (unpaid.length === 0) break;
      unpaid.forEach((u) => {
        u.reminderCount += 1;
      });
      pushLog(
        room,
        "COBRADOR",
        "Recordatorio a morosos enviado",
        `Notificados: ${unpaid
          .map((u) => `${u.participantName} (${formatMoney(u.amount, room.currency)})`)
          .join(", ")}.`
      );
      pushMessage(
        room,
        "agent-cobrador",
        "Cobrador",
        "AGENT",
        `Recordatorio amistoso para ${unpaid
          .map((u) => `@${u.participantName} (${formatMoney(u.amount, room.currency)})`)
          .join(", ")}: ya tienen su QR listo en el panel para cerrar el parkin al 100%.`,
        "COBRADOR"
      );
      break;
    }
  }

  return saveRoom(room);
}
