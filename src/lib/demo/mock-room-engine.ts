/**
 * =============================================================================
 * MOTOR LOCAL DE DEMO / FALLBACK — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Simula localmente el ciclo completo de los 4 agentes (Encuestador,
 *   Planificador ponderado, Reservador y Cobrador) guardando el estado de cada
 *   sala en `localStorage` del navegador.
 *
 * POR QUÉ EXISTE (DESACOPLAMIENTO):
 *   Permite que Persona 1 pruebe y demuestre toda la interfaz en tiempo real
 *   incluso antes de que Persona 2 (agentes Gemini) y Persona 3 (API Routes +
 *   Redis) terminen su parte. Cuando existan las rutas `/api/rooms/*`,
 *   `api-client.ts` deja de llamar a este archivo automáticamente.
 *
 * REGLA DE NO CONFLICTO:
 *   Este archivo vive en `src/lib/demo/` y NO toca `src/lib/agents/`,
 *   `src/lib/store/` ni `src/app/api/`.
 * =============================================================================
 */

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
  VenueScoreBreakdown,
} from "../types";

const STORAGE_PREFIX = "parkin_mock_room_v1:";

// =============================================================================
// 1. CATÁLOGO LOCAL DE REFERENCIA (SOLO PARA FALLBACK DE FRONTEND)
// =============================================================================

const DEMO_VENUES: VenueCandidate[] = [
  {
    id: "v-selina-rooftop",
    name: "Tantalo Rooftop & Kitchen",
    zone: "Casco Viejo",
    avgPrice: 24,
    vibes: ["rooftop", "chill", "tapas", "cocteles"],
    tags: ["terraza", "vegano", "tapas", "cocteles", "musica"],
    availableSlots: ["19:30", "20:00", "20:30", "21:00"],
    rating: 4.7,
    address: "Calle 8 Este y Avenida B, Casco Viejo, Panamá",
    source: "local",
  },
  {
    id: "v-la-rana-sf",
    name: "La Rana Dorada — San Francisco",
    zone: "San Francisco",
    avgPrice: 18,
    vibes: ["chill", "cerveza", "pizza", "casual"],
    tags: ["cerveza", "pizza", "vegano", "casual", "grupos"],
    availableSlots: ["19:00", "20:00", "20:30", "21:30"],
    rating: 4.6,
    address: "Calle 74 Este, San Francisco, Panamá",
    source: "local",
  },
  {
    id: "v-mercado-mariscos",
    name: "Cevichería del Puerto",
    zone: "Casco Viejo",
    avgPrice: 16,
    vibes: ["casual", "aire libre", "chill"],
    tags: ["mariscos", "ceviche", "terraza", "economico"],
    availableSlots: ["19:00", "20:00", "21:00"],
    rating: 4.8,
    address: "Cinta Costera, entrada Casco Viejo, Panamá",
    source: "local",
  },
  {
    id: "v-bistro-cangrejo",
    name: "El Trapiche & Brasa Urbana",
    zone: "El Cangrejo",
    avgPrice: 22,
    vibes: ["comida", "casual", "grupos", "chill"],
    tags: ["tipico", "carnes", "vegano", "grupos", "centrico"],
    availableSlots: ["19:30", "20:00", "21:00"],
    rating: 4.5,
    address: "Vía Argentina, El Cangrejo, Panamá",
    source: "local",
  },
  {
    id: "v-sky-cde",
    name: "Nómada Sky Lounge",
    zone: "Costa del Este",
    avgPrice: 38,
    vibes: ["rooftop", "elegante", "cocteles"],
    tags: ["terraza", "cocteles", "sushi", "mariscos", "premium"],
    availableSlots: ["20:00", "21:00", "22:00"],
    rating: 4.8,
    address: "Town Center, Costa del Este, Panamá",
    source: "local",
  },
];

// =============================================================================
// 2. UTILIDADES DE PERSISTENCIA LOCAL Y GENERACIÓN DE IDs
// =============================================================================

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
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
  room.agentLogs.unshift(event);
}

// =============================================================================
// 3. EXTRACCIÓN DE PREFERENCIAS (SIMULACIÓN DETERMINÍSTICA DEL ENCUESTADOR)
// =============================================================================

/**
 * Extrae presupuesto, zonas, vibes, horarios y vetos duros de un mensaje libre.
 * En producción (Persona 2), esto lo ejecuta Gemini con `generateObject` + Zod.
 */
function extractPreferencesFromText(
  text: string,
  current: Participant["preferences"]
): Participant["preferences"] {
  const lower = text.toLowerCase();
  const next: Participant["preferences"] = {
    budgetMax: current.budgetMax,
    zones: [...current.zones],
    vibes: [...current.vibes],
    timeSlots: [...current.timeSlots],
    vetoes: [...current.vetoes],
    responded: true,
  };

  // Presupuesto: busca patrones como "$25", "25 dolares", "max 30", "máximo 20"
  const budgetMatch = lower.match(/(?:\$|max(?:imo)?\s*|hasta\s*)(\d{1,3})/);
  if (budgetMatch) {
    next.budgetMax = Number(budgetMatch[1]);
  }

  // Zonas conocidas
  const zoneKeywords: Array<[string, string]> = [
    ["casco", "Casco Viejo"],
    ["san francisco", "San Francisco"],
    ["cangrejo", "El Cangrejo"],
    ["via argentina", "El Cangrejo"],
    ["costa del este", "Costa del Este"],
  ];
  for (const [kw, label] of zoneKeywords) {
    if (lower.includes(kw) && !next.zones.includes(label)) {
      next.zones.push(label);
    }
  }

  // Vibes / tipo de plan
  const vibeKeywords = ["chill", "rooftop", "terraza", "cerveza", "pizza", "tapas", "cocteles", "casual"];
  for (const vibe of vibeKeywords) {
    if (lower.includes(vibe) && !next.vibes.includes(vibe)) {
      next.vibes.push(vibe);
    }
  }

  // Horarios: "8pm", "20:00", "7:30", "9pm"
  const hourMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(pm|h|hrs)?/);
  if (hourMatch) {
    let hour = Number(hourMatch[1]);
    const mins = hourMatch[2] ?? "00";
    if (hourMatch[3] === "pm" && hour < 12) hour += 12;
    if (hour >= 18 && hour <= 23) {
      const slot = `${String(hour).padStart(2, "0")}:${mins}`;
      if (!next.timeSlots.includes(slot)) next.timeSlots.push(slot);
    }
  }

  // Vetos duros ("no mariscos", "cero sushi", "sin mariscos", "vegano")
  const vetoChecks: Array<[RegExp, string]> = [
    [/(?:no|cero|sin|alergia\w*\s+a?)\s*mariscos/, "mariscos"],
    [/(?:no|cero|sin)\s*sushi/, "sushi"],
    [/(?:no|cero|sin)\s*carne/, "carnes"],
  ];
  for (const [regex, vetoTag] of vetoChecks) {
    if (regex.test(lower) && !next.vetoes.includes(vetoTag)) {
      next.vetoes.push(vetoTag);
    }
  }

  return next;
}

// =============================================================================
// 4. ALGORITMO PONDERADO DEL PLANIFICADOR (35% / 30% / 20% / 15% + VETOS DUROS)
// =============================================================================

/**
 * Calcula el ranking transparente de lugares candidatos.
 * Respeta la fórmula oficial definida en el plan técnico:
 *   35% Presupuesto + 30% Vibe + 20% Zona + 15% Disponibilidad/Rating
 */
function runWeightedScoring(room: RoomState): VenueScoreBreakdown[] {
  const activeParticipants = room.participants.filter((p) => p.preferences.responded);
  const budgets = activeParticipants
    .map((p) => p.preferences.budgetMax)
    .filter((b): b is number => typeof b === "number" && b > 0);
  const groupMaxBudget = budgets.length > 0 ? Math.min(...budgets) : 30;

  const allZones = activeParticipants.flatMap((p) => p.preferences.zones);
  const allVibes = activeParticipants.flatMap((p) => p.preferences.vibes);
  const allSlots = activeParticipants.flatMap((p) => p.preferences.timeSlots);

  const scored: VenueScoreBreakdown[] = DEMO_VENUES.map((venue) => {
    // 1) Evaluación de vetos duros
    const disqualifiedBy: string[] = [];
    for (const p of activeParticipants) {
      for (const veto of p.preferences.vetoes) {
        if (venue.tags.some((t) => t.toLowerCase().includes(veto.toLowerCase()))) {
          disqualifiedBy.push(`${p.name}: no ${veto}`);
        }
      }
    }

    // 2) Score de Presupuesto (35%)
    const budgetScore =
      venue.avgPrice <= groupMaxBudget
        ? 100
        : Math.max(15, Math.round(100 - ((venue.avgPrice - groupMaxBudget) / groupMaxBudget) * 110));

    // 3) Score de Vibe (30%)
    const vibeMatches = allVibes.filter(
      (v) => venue.vibes.includes(v) || venue.tags.includes(v)
    ).length;
    const vibeScore =
      allVibes.length === 0
        ? 75
        : Math.min(100, Math.round(45 + (vibeMatches / Math.max(1, allVibes.length)) * 85));

    // 4) Score de Zona (20%)
    const zoneMatches = allZones.filter((z) => z === venue.zone).length;
    const zoneScore =
      allZones.length === 0
        ? 75
        : Math.min(100, Math.round(35 + (zoneMatches / allZones.length) * 65));

    // 5) Score de Disponibilidad y Rating (15%)
    const hasSlotMatch =
      allSlots.length === 0 ||
      allSlots.some((s) => venue.availableSlots.includes(s));
    const ratingNormalized = Math.round((venue.rating / 5) * 100);
    const ratingScore = hasSlotMatch ? ratingNormalized : Math.max(40, ratingNormalized - 25);

    const totalScore = Math.round(
      budgetScore * 0.35 + vibeScore * 0.3 + zoneScore * 0.2 + ratingScore * 0.15
    );

    const reasoning =
      disqualifiedBy.length > 0
        ? `Descartado automáticamente por veto duro (${disqualifiedBy.join(", ")}).`
        : `Encaja con presupuesto ≤ $${groupMaxBudget} (promedio $${venue.avgPrice}), coincide en ambiente (${venue.vibes.slice(0, 2).join(", ")}) y tiene disponibilidad en ${venue.zone}.`;

    return {
      venue,
      disqualifiedBy,
      budgetScore,
      vibeScore,
      zoneScore,
      ratingScore,
      totalScore,
      reasoning,
    };
  });

  // Elegibles primero ordenados por totalScore descendente; descalificados al final
  return scored.sort((a, b) => {
    const aDisq = a.disqualifiedBy.length > 0 ? 1 : 0;
    const bDisq = b.disqualifiedBy.length > 0 ? 1 : 0;
    if (aDisq !== bDisq) return aDisq - bDisq;
    return b.totalScore - a.totalScore;
  });
}

// =============================================================================
// 5. GENERADORES DE RESERVA (.ICS) Y PLAN DE COBRO (COBRADOR)
// =============================================================================

function buildBookingConfirmation(room: RoomState, venue: VenueCandidate): BookingConfirmation {
  const code = `PK-${Math.floor(1000 + Math.random() * 9000)}`;
  const dateTime = `${room.targetDate} 20:00`;
  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Parkin Multi-Agent//ES",
    "BEGIN:VEVENT",
    `UID:${code}@parkin.app`,
    `SUMMARY:Parkin: ${room.title} @ ${venue.name}`,
    `LOCATION:${venue.address}`,
    `DESCRIPTION:Reserva confirmada por Agente Reservador. Código: ${code}. Grupo de ${room.participants.length} personas.`,
    "DTSTART:20261213T010000Z",
    "DTEND:20261213T040000Z",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return {
    confirmationCode: code,
    venueId: venue.id,
    venueName: venue.name,
    address: venue.address,
    dateTime,
    partySize: room.participants.length,
    icsContent,
    provider: "mock",
  };
}

function buildPaymentPlan(
  room: RoomState,
  subtotal: number,
  tipPercent: number,
  splitMode: "EQUAL" | "CUSTOM",
  customAmounts?: Record<string, number>,
  existingItems?: PaymentPlan["items"]
): PaymentPlan {
  const total = Number((subtotal * (1 + tipPercent / 100)).toFixed(2));
  const equalShare = Number((total / Math.max(1, room.participants.length)).toFixed(2));

  const items = room.participants.map((p) => {
    const prev = existingItems?.find((it) => it.participantId === p.id);
    const amount =
      splitMode === "CUSTOM" && customAmounts && typeof customAmounts[p.id] === "number"
        ? Number(customAmounts[p.id].toFixed(2))
        : equalShare;
    const paymentUrl = `https://parkin.pay/r/${room.id}/${p.id}?amount=${amount}`;
    return {
      participantId: p.id,
      participantName: p.name,
      amount,
      status: prev?.status ?? ("PENDING" as const),
      paymentUrl,
      qrPayload: `PARKIN|ROOM:${room.id}|USER:${p.name}|AMOUNT:${amount}${room.currency}`,
      paidAt: prev?.paidAt,
      reminderCount: prev?.reminderCount ?? 0,
    };
  });

  const computedTotal =
    splitMode === "CUSTOM"
      ? Number(items.reduce((acc, it) => acc + it.amount, 0).toFixed(2))
      : total;

  return {
    subtotal,
    tipPercent,
    total: computedTotal,
    currency: room.currency,
    splitMode,
    items,
  };
}

// =============================================================================
// 6. TRANSICIÓN AUTOMÁTICA POLLING -> PLANNING POR QUÓRUM
// =============================================================================

function maybeTransitionToPlanning(room: RoomState, forceClose = false): void {
  if (room.phase !== "POLLING") return;
  const respondedCount = room.participants.filter((p) => p.preferences.responded).length;
  const ratio = respondedCount / Math.max(1, room.participants.length);

  if (!forceClose && ratio < room.quorumThreshold) return;

  room.phase = "PLANNING";
  room.rankedVenues = runWeightedScoring(room);
  const eligibleTop = room.rankedVenues
    .filter((r) => r.disqualifiedBy.length === 0)
    .slice(0, 3);
  const top = eligibleTop[0];
  const disqCount = room.rankedVenues.filter((r) => r.disqualifiedBy.length > 0).length;

  pushLog(
    room,
    "PLANIFICADOR",
    "Algoritmo ponderado ejecutado",
    `Quórum ${Math.round(ratio * 100)}% alcanzado. ${disqCount} lugar(es) descartados por veto duro. Mejor opción: ${top?.venue.name ?? "N/A"} (${top?.totalScore ?? 0}/100).`
  );

  const numberedOptions = eligibleTop
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.venue.name} (${item.venue.zone}, ~$${item.venue.avgPrice}/pers, ${item.totalScore}/100)`
    )
    .join("\n");

  pushMessage(
    room,
    "agent-planificador",
    "Planificador",
    "AGENT",
    eligibleTop.length > 0
      ? `Ya crucé lo que dijo el grupo${
          disqCount > 0 ? ` y descarté ${disqCount} lugar(es) por sus vetos` : ""
        }. Estas son las mejores opciones:\n${numberedOptions}\nElige tu favorita en el panel derecho para reservar de una.`
      : "No encontré opciones que cumplan todos los vetos a la vez; revisa el panel derecho para elegir manualmente.",
    "PLANIFICADOR"
  );
}

// =============================================================================
// 7. OPERACIONES PÚBLICAS DEL MOTOR MOCK (ESPEJO DE LAS 4 RUTAS REST)
// =============================================================================

export function mockCreateRoom(payload: CreateRoomPayload): RoomState {
  const id = Math.random().toString(36).slice(2, 8);
  const organizer: Participant = {
    id: "p_org",
    name: payload.organizerName.trim() || "Organizador",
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

  const guests: Participant[] = payload.guestNames
    .map((n) => n.trim())
    .filter(Boolean)
    .map((name, idx) => ({
      id: `p_${idx + 1}`,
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
    }));

  const room: RoomState = {
    id,
    title: payload.title.trim() || "Parkin del Viernes",
    city: payload.city || "Ciudad de Panamá",
    currency: payload.currency || "USD",
    targetDate: payload.targetDate || "Hoy",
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
    `Se inició "${room.title}" con ${room.participants.length} participantes en ${room.city}.`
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

export function mockSendMessage(roomId: string, payload: SendMessagePayload): RoomState {
  const room = loadRoom(roomId);
  if (!room) throw new Error("Sala no encontrada en almacenamiento local.");

  pushMessage(room, payload.senderId, payload.senderName, "USER", payload.content);

  if (room.phase === "POLLING") {
    const participant = room.participants.find((p) => p.id === payload.senderId);
    if (participant) {
      participant.preferences = extractPreferencesFromText(
        payload.content,
        participant.preferences
      );
      const summaryParts: string[] = [];
      if (participant.preferences.budgetMax) {
        summaryParts.push(`máx $${participant.preferences.budgetMax}`);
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
          `Perfecto ${participant.name}, ya tomé nota de lo tuyo. Solo faltan ${pending.map((p) => p.name).join(" y ")} para pasarle todo al Planificador.`,
          "ENCUESTADOR"
        );
      }
      maybeTransitionToPlanning(room, false);
    }
  }

  return saveRoom(room);
}

export function mockDispatchAction(roomId: string, action: RoomActionPayload): RoomState {
  const room = loadRoom(roomId);
  if (!room) throw new Error("Sala no encontrada en almacenamiento local.");

  switch (action.type) {
    case "JOIN_GUEST": {
      const clean = action.name.trim();
      if (clean && !room.participants.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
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
        pushLog(room, "SISTEMA", "Invitado unido por link", `${clean} entró a la sala.`);
      }
      break;
    }

    case "SIMULATE_REPLIES": {
      if (room.phase !== "POLLING") break;
      // Si la sala se creó solo con el organizador (flujo por link), agrega 3 amigos simulados para la demo
      if (room.participants.length < 2) {
        ["Ana", "Luis", "Sofía"].forEach((name, idx) => {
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
        });
        pushLog(
          room,
          "SISTEMA",
          "Invitados unidos (Demo)",
          "Ana, Luis y Sofía se unieron a la sala por el link compartible."
        );
      }

      const canned = [
        "Yo puedo hasta $25 en Casco Viejo, algo chill o rooftop a las 8pm. Cero mariscos porfa!",
        "Máximo $22, me sirve Casco Viejo o San Francisco, vibe tapas o cerveza después de las 8pm.",
        "Por mí $30 en Casco Viejo, rooftop chill a las 8pm.",
      ];
      const pending = room.participants.filter((p) => !p.preferences.responded);
      const toSimulate = pending.slice(0, Math.max(1, Math.min(3, pending.length)));
      toSimulate.forEach((p, idx) => {
        const text = canned[idx % canned.length];
        pushMessage(room, p.id, p.name, "USER", text);
        p.preferences = extractPreferencesFromText(text, p.preferences);
        pushLog(
          room,
          "ENCUESTADOR",
          `Extracción estructurada (${p.name})`,
          `Presupuesto $${p.preferences.budgetMax ?? "—"} · Zonas: ${p.preferences.zones.join(", ") || "—"} · Vetos: ${p.preferences.vetoes.join(", ") || "ninguno"}`
        );
      });
      maybeTransitionToPlanning(room, false);
      break;
    }

    case "NUDGE_PENDING": {
      const pending = room.participants.filter((p) => !p.preferences.responded);
      if (pending.length === 0) break;
      pending.forEach((p) => {
        p.nudgeCount += 1;
      });
      pushLog(
        room,
        "ENCUESTADOR",
        "Nudge automático enviado",
        `Recordatorio enviado a ${pending.map((p) => p.name).join(", ")}.`
      );
      pushMessage(
        room,
        "agent-encuestador",
        "Encuestador",
        "AGENT",
        `Ey ${pending.map((p) => `@${p.name}`).join(" ")}, solo faltan ustedes para cerrar el parkin. Tiren presupuesto, zona y si tienen algún veto en 1 línea.`,
        "ENCUESTADOR"
      );
      break;
    }

    case "CLOSE_POLL": {
      maybeTransitionToPlanning(room, true);
      break;
    }

    case "CONFIRM_VENUE": {
      const chosen = room.rankedVenues.find((r) => r.venue.id === action.venueId)?.venue;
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

      // Handoff inmediato al Cobrador con estimado inicial (avgPrice * participantes + 10% propina)
      room.phase = "COLLECTING";
      const estimatedSubtotal = chosen.avgPrice * room.participants.length;
      room.paymentPlan = buildPaymentPlan(room, estimatedSubtotal, 10, "EQUAL");
      pushLog(
        room,
        "COBRADOR",
        "Plan de cobro generado",
        `Total ${room.currency} $${room.paymentPlan.total.toFixed(2)} (incl. 10% propina). Links y QR individuales activos.`
      );
      pushMessage(
        room,
        "agent-cobrador",
        "Cobrador",
        "AGENT",
        `Ya dividí la cuenta estimada: son $${room.paymentPlan.total.toFixed(2)} ${room.currency} en total con 10% de propina. Cada quien tiene su monto y su QR en el panel; apenas paguen tocan "Ya pagué" y yo me encargo de avisar a los que falten.`,
        "COBRADOR"
      );
      break;
    }

    case "UPDATE_SPLIT": {
      if (!room.paymentPlan) break;
      room.paymentPlan = buildPaymentPlan(
        room,
        action.subtotal,
        action.tipPercent,
        action.splitMode,
        action.customAmounts,
        room.paymentPlan.items
      );
      pushLog(
        room,
        "COBRADOR",
        "Split actualizado",
        `Modo ${action.splitMode === "EQUAL" ? "Equitativo" : "Personalizado"} · Nuevo total $${room.paymentPlan.total.toFixed(2)} ${room.currency}.`
      );
      break;
    }

    case "MARK_PAID": {
      if (!room.paymentPlan) break;
      const item = room.paymentPlan.items.find((i) => i.participantId === action.participantId);
      if (!item || item.status === "PAID") break;
      item.status = "PAID";
      item.paidAt = nowIso();

      const remaining = room.paymentPlan.items.filter((i) => i.status === "PENDING");
      pushLog(
        room,
        "COBRADOR",
        `Pago confirmado: ${item.participantName}`,
        `$${item.amount.toFixed(2)} ${room.currency} recibido. Pendientes: ${remaining.length}.`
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
          `Gracias ${item.participantName}, ya anoté tus $${item.amount.toFixed(2)}. Solo faltan ${remaining.map((r) => r.participantName).join(" y ")}.`,
          "COBRADOR"
        );
      }
      break;
    }

    case "NUDGE_UNPAID": {
      if (!room.paymentPlan) break;
      const unpaid = room.paymentPlan.items.filter((i) => i.status === "PENDING");
      if (unpaid.length === 0) break;
      unpaid.forEach((u) => {
        u.reminderCount += 1;
      });
      pushLog(
        room,
        "COBRADOR",
        "Recordatorio a morosos enviado",
        `Notificados: ${unpaid.map((u) => `${u.participantName} ($${u.amount.toFixed(2)})`).join(", ")}.`
      );
      pushMessage(
        room,
        "agent-cobrador",
        "Cobrador",
        "AGENT",
        `Recordatorio amistoso para ${unpaid.map((u) => `@${u.participantName} ($${u.amount.toFixed(2)})`).join(", ")}: ya tienen su QR listo en el panel para cerrar el parkin al 100%.`,
        "COBRADOR"
      );
      break;
    }
  }

  return saveRoom(room);
}
