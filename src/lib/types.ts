/**
 * =============================================================================
 * CONTRATO COMPARTIDO DEL DOMINIO — PARKIN
 * =============================================================================
 * Archivo dueño del esquema único de datos entre:
 *   - Persona 1 (Frontend / UI / Cliente API)
 *   - Persona 2 (Orquestador / 4 Agentes Gemini / Algoritmo Ponderado)
 *   - Persona 3 (API Routes / Upstash Redis / Capa de Providers)
 *
 * REGLA DE EQUIPO:
 *   Cualquier cambio en estas interfaces debe consensuarse antes de mergear
 *   a `main` para evitar romper contratos entre capas.
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// 1. ESTADOS DE LA MÁQUINA DE ESTADOS Y ROLES DE AGENTES
// -----------------------------------------------------------------------------

/**
 * Fases secuenciales del ciclo de vida de una sala de Parkin:
 * POLLING -> PLANNING -> RESERVING -> COLLECTING -> DONE
 */
export type RoomPhase =
  | "POLLING"
  | "PLANNING"
  | "RESERVING"
  | "COLLECTING"
  | "DONE";

/** Identificador de cada uno de los 4 agentes autónomos (+ eventos del sistema). */
export type AgentRole =
  | "ENCUESTADOR"
  | "PLANIFICADOR"
  | "RESERVADOR"
  | "COBRADOR"
  | "SISTEMA";

// -----------------------------------------------------------------------------
// 2. PARTICIPANTES Y PREFERENCIAS (ALIMENTA AL ENCUESTADOR Y PLANIFICADOR)
// -----------------------------------------------------------------------------

/**
 * Preferencias estructuradas extraídas desde el chat grupal por el Encuestador.
 * Incluye las 4 dimensiones principales + vetos duros.
 */
export interface ParticipantPreferences {
  /** Presupuesto máximo individual en la moneda de la sala (ej. 25 USD). */
  budgetMax?: number;
  /** Zonas preferidas mencionadas en el chat (ej. ["Casco Viejo", "San Francisco"]). */
  zones: string[];
  /** Vibes o tipos de comida/plan (ej. ["chill", "rooftop", "tacos"]). */
  vibes: string[];
  /** Franjas horarias disponibles (ej. ["20:00", "21:00"]). */
  timeSlots: string[];
  /** Restricciones absolutas que descalifican candidatos (ej. ["mariscos", "sin opciones veganas"]). */
  vetoes: string[];
  /** Indica si este participante ya respondió al menos una preferencia útil. */
  responded: boolean;
}

export interface Participant {
  id: string;
  name: string;
  isOrganizer: boolean;
  preferences: ParticipantPreferences;
  /** Cantidad de recordatorios automáticos enviados por el Encuestador. */
  nudgeCount: number;
}

// -----------------------------------------------------------------------------
// 3. MENSAJERÍA DEL CHAT GRUPAL
// -----------------------------------------------------------------------------

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderType: "USER" | "AGENT";
  /** Solo presente cuando senderType === "AGENT". */
  agentRole?: AgentRole;
  content: string;
  timestamp: string;
}

// -----------------------------------------------------------------------------
// 4. LUGARES CANDIDATOS Y DESGLOSE DEL ALGORITMO PONDERADO (PLANIFICADOR)
// -----------------------------------------------------------------------------

export interface VenueCandidate {
  id: string;
  name: string;
  zone: string;
  avgPrice: number;
  vibes: string[];
  /** Etiquetas usadas para evaluar vetos duros y afinidad (ej. ["mariscos", "vegano", "terraza"]). */
  tags: string[];
  availableSlots: string[];
  rating: number;
  address: string;
  /** Indica si el candidato vino del catálogo curado local o del adapter híbrido Google Places. */
  source: "local" | "google_places";
}

/**
 * Resultado del algoritmo ponderado determinístico (`scoring.ts`):
 *   totalScore = 0.35 * budgetScore + 0.30 * vibeScore + 0.20 * zoneScore + 0.15 * ratingScore
 */
export interface VenueScoreBreakdown {
  venue: VenueCandidate;
  /** Motivos de descalificación por veto duro (ej. ["Ana: no mariscos"]). Vacío si es elegible. */
  disqualifiedBy: string[];
  /** Puntaje de ajuste de presupuesto (0-100, peso 35%). */
  budgetScore: number;
  /** Puntaje de coincidencia de vibe/tipo (0-100, peso 30%). */
  vibeScore: number;
  /** Puntaje de cercanía/match de zona (0-100, peso 20%). */
  zoneScore: number;
  /** Puntaje de disponibilidad horaria + rating (0-100, peso 15%). */
  ratingScore: number;
  /** Puntaje total ponderado (0-100). */
  totalScore: number;
  /** Explicación en lenguaje natural redactada por Gemini sobre por qué ganó/quedó en este puesto. */
  reasoning?: string;
}

// -----------------------------------------------------------------------------
// 5. RESERVA (RESERVADOR) Y COBRO / SPLIT (COBRADOR)
// -----------------------------------------------------------------------------

export interface BookingConfirmation {
  confirmationCode: string;
  venueId: string;
  venueName: string;
  address: string;
  dateTime: string;
  partySize: number;
  /** Contenido RFC 5545 listo para descargar como archivo .ics. */
  icsContent: string;
  provider: "mock" | "external";
}

export interface ParticipantPayment {
  participantId: string;
  participantName: string;
  amount: number;
  status: "PENDING" | "PAID";
  paymentUrl: string;
  /** Texto/URL codificado para generar el código QR individual. */
  qrPayload: string;
  paidAt?: string;
  /** Cantidad de recordatorios enviados por el Cobrador solo a morosos. */
  reminderCount: number;
}

export interface PaymentPlan {
  subtotal: number;
  tipPercent: number;
  total: number;
  currency: string;
  splitMode: "EQUAL" | "CUSTOM";
  items: ParticipantPayment[];
}

// -----------------------------------------------------------------------------
// 6. TRAZA DE EVENTOS EN VIVO Y ESTADO RAÍZ DE LA SALA
// -----------------------------------------------------------------------------

export interface AgentEvent {
  id: string;
  agent: AgentRole;
  phase: RoomPhase;
  title: string;
  detail: string;
  timestamp: string;
}

export interface RoomState {
  id: string;
  title: string;
  city: string;
  currency: string;
  targetDate: string;
  phase: RoomPhase;
  /** Umbral de respuestas necesarias para cerrar encuesta automáticamente (default: 0.7). */
  quorumThreshold: number;
  participants: Participant[];
  messages: ChatMessage[];
  rankedVenues: VenueScoreBreakdown[];
  selectedVenueId?: string;
  booking?: BookingConfirmation;
  paymentPlan?: PaymentPlan;
  agentLogs: AgentEvent[];
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// 7. CONTRATO HTTP ENTRE FRONTEND (PERSONA 1) Y API ROUTES (PERSONA 3)
// -----------------------------------------------------------------------------

/** Payload para POST /api/rooms */
export interface CreateRoomPayload {
  title: string;
  city: string;
  currency: string;
  targetDate: string;
  organizerName: string;
  guestNames: string[];
  /** Si es true, inicializa la sala con contexto listo para demo rápida. */
  useDemoPreset?: boolean;
}

/** Payload para POST /api/rooms/[id]/messages */
export interface SendMessagePayload {
  senderId: string;
  senderName: string;
  content: string;
}

/**
 * Acciones rápidas soportadas por POST /api/rooms/[id]/actions.
 * Permiten controlar tanto flujos reales (aprobar lugar, pagar, editar split)
 * como controles de demo en vivo (simular respuestas, nudge, cerrar encuesta).
 */
export type RoomActionPayload =
  | { type: "JOIN_GUEST"; name: string }
  | { type: "SIMULATE_REPLIES" }
  | { type: "NUDGE_PENDING" }
  | { type: "CLOSE_POLL" }
  | { type: "CONFIRM_VENUE"; venueId: string }
  | {
      type: "UPDATE_SPLIT";
      subtotal: number;
      tipPercent: number;
      splitMode: "EQUAL" | "CUSTOM";
      customAmounts?: Record<string, number>;
    }
  | { type: "MARK_PAID"; participantId: string }
  | { type: "NUDGE_UNPAID" };
