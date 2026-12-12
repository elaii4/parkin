import type {
  BookingConfirmation,
  Participant,
  PaymentPlan,
  VenueCandidate,
} from "../types";

/**
 * Capa desacoplada de proveedores externos.
 * El núcleo multi-agente solo depende de estas interfaces, nunca de una API concreta.
 */

export interface VenueSearchQuery {
  city: string;
  zones?: string[];
  vibes?: string[];
  maxBudget?: number;
}

export interface VenueProvider {
  readonly name: string;
  searchVenues(query: VenueSearchQuery): Promise<VenueCandidate[]>;
}

export interface BookingRequest {
  roomId: string;
  venue: VenueCandidate;
  dateTime: string;
  partySize: number;
  organizerName: string;
}

export interface BookingProvider {
  readonly name: string;
  createBooking(req: BookingRequest): Promise<BookingConfirmation>;
}

export interface PaymentSplitRequest {
  roomId: string;
  currency: string;
  subtotal: number;
  tipPercent: number;
  participants: Participant[];
  customAmounts?: Record<string, number>;
}

export interface PaymentProvider {
  readonly name: string;
  createPaymentPlan(req: PaymentSplitRequest): Promise<PaymentPlan>;
}
