import type { ParticipantPayment, PaymentPlan } from "../../types";
import type { PaymentProvider, PaymentSplitRequest } from "../interfaces";

const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => Number((cents / 100).toFixed(2));

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock-payment";

  async createPaymentPlan(req: PaymentSplitRequest): Promise<PaymentPlan> {
    if (!req.participants.length) {
      throw new Error("Se requiere al menos un participante para dividir la cuenta.");
    }
    if (!Number.isFinite(req.subtotal) || req.subtotal < 0) {
      throw new Error("El subtotal debe ser un número válido no negativo.");
    }
    if (!Number.isFinite(req.tipPercent) || req.tipPercent < 0) {
      throw new Error("La propina debe ser un porcentaje válido no negativo.");
    }

    const totalCents = toCents(req.subtotal * (1 + req.tipPercent / 100));
    const isCustom = req.customAmounts !== undefined;

    let itemCentsList: number[];

    if (isCustom) {
      itemCentsList = req.participants.map((p) => {
        const raw = req.customAmounts?.[p.id];
        if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) {
          throw new Error(`Monto personalizado inválido para ${p.name}.`);
        }
        return toCents(raw);
      });
    } else {
      const count = req.participants.length;
      const baseCents = Math.floor(totalCents / count);
      const remainder = totalCents - baseCents * count;
      itemCentsList = req.participants.map(
        (_, index) => baseCents + (index < remainder ? 1 : 0)
      );
    }

    const items: ParticipantPayment[] = req.participants.map((participant, index) => {
      const amount = fromCents(itemCentsList[index]);
      const amountLabel = amount.toFixed(2);
      const paymentUrl = `https://parkin.pay/r/${encodeURIComponent(
        req.roomId
      )}/${encodeURIComponent(participant.id)}?amount=${amountLabel}&currency=${encodeURIComponent(
        req.currency
      )}`;
      const qrPayload = `PARKIN|ROOM:${req.roomId}|USER:${participant.name}|AMOUNT:${amountLabel}${req.currency}`;

      return {
        participantId: participant.id,
        participantName: participant.name,
        amount,
        status: "PENDING",
        paymentUrl,
        qrPayload,
        reminderCount: 0,
      };
    });

    return {
      subtotal: fromCents(toCents(req.subtotal)),
      tipPercent: req.tipPercent,
      total: fromCents(totalCents),
      currency: req.currency,
      splitMode: isCustom ? "CUSTOM" : "EQUAL",
      items,
    };
  }
}
