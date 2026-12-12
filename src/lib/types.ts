export type RoomPhase =
  | "POLLING"
  | "PLANNING"
  | "RESERVING"
  | "COLLECTING"
  | "DONE";

export type AgentRole =
  | "ENCUESTADOR"
  | "PLANIFICADOR"
  | "RESERVADOR"
  | "COBRADOR"
  | "SISTEMA";

export interface ParticipantPreferences {
  budgetMax?: number;
  zones: string[];
  vibes: string[];
  timeSlots: string[];
  vetoes: string[];
  responded: boolean;
}

export interface Participant {
  id: string;
  name: string;
  isOrganizer: boolean;
  preferences: ParticipantPreferences;
  nudgeCount: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderType: "USER" | "AGENT";
  agentRole?: AgentRole;
  content: string;
  timestamp: string;
}

export interface VenueCandidate {
  id: string;
  name: string;
  zone: string;
  avgPrice: number;
  vibes: string[];
  tags: string[]; // e.g. ["mariscos", "vegano", "terraza"]
  availableSlots: string[];
  rating: number;
  address: string;
  source: "local" | "google_places";
}

export interface VenueScoreBreakdown {
  venue: VenueCandidate;
  disqualifiedBy: string[];
  budgetScore: number; // 0-100 (peso 35%)
  vibeScore: number; // 0-100 (peso 30%)
  zoneScore: number; // 0-100 (peso 20%)
  ratingScore: number; // 0-100 (peso 15%)
  totalScore: number; // 0-100
  reasoning?: string;
}

export interface BookingConfirmation {
  confirmationCode: string;
  venueId: string;
  venueName: string;
  address: string;
  dateTime: string;
  partySize: number;
  icsContent: string;
  provider: "mock" | "external";
}

export interface ParticipantPayment {
  participantId: string;
  participantName: string;
  amount: number;
  status: "PENDING" | "PAID";
  paymentUrl: string;
  qrPayload: string;
  paidAt?: string;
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
  quorumThreshold: number; // default 0.7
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
