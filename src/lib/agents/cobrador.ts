import { z } from "zod";
import type { PaymentProvider } from "../providers/interfaces";
import type { RoomActionPayload, RoomState } from "../types";
import { announce, recordEvent } from "./activity";
import type { AgentLanguage } from "./gemini";

type Split = Omit<Extract<RoomActionPayload, { type: "UPDATE_SPLIT" }>, "type">;
const cents = (amount: number) => Math.round(amount * 100);

export async function collectPayments(
  room: RoomState, split: Split, provider: PaymentProvider, language: AgentLanguage,
) {
  const { subtotal, tipPercent, splitMode, customAmounts } = split;
  const total = cents(subtotal * (1 + tipPercent / 100));
  if (subtotal < 0 || tipPercent < 0 || !Number.isFinite(tipPercent) || !Number.isSafeInteger(total)) {
    throw new Error("Subtotal o propina inválidos.");
  }
  if (room.paymentPlan?.items.some((item) => item.status === "PAID")) {
    throw new Error("La división queda fija después del primer pago.");
  }
  const ids = room.participants.map((participant) => participant.id);
  if (splitMode === "CUSTOM") {
    const amounts = Object.values(customAmounts ?? {});
    if (amounts.length !== ids.length ||
        ids.some((id) => !Number.isFinite(customAmounts?.[id]) || customAmounts![id] < 0) ||
        amounts.reduce((sum, amount) => sum + cents(amount), 0) !== total) {
      throw new Error("Los montos personalizados deben cubrir el total con propina.");
    }
  }
  const plan = await provider.createPaymentPlan({
    roomId: room.id, currency: room.currency, subtotal, tipPercent, participants: room.participants,
    customAmounts: splitMode === "CUSTOM" ? customAmounts : undefined,
  });
  if (plan.items.length !== ids.length || ids.some((id) => !plan.items.some((item) => item.participantId === id)) ||
      plan.items.some((item) => !Number.isFinite(item.amount) || item.amount < 0 ||
        (splitMode === "CUSTOM" && cents(item.amount) !== cents(customAmounts![item.participantId]))) ||
      plan.items.reduce((sum, item) => sum + cents(item.amount), 0) !== total ||
      !Number.isFinite(plan.total) || cents(plan.total) !== total) {
    throw new Error("El proveedor devolvió una división inválida.");
  }
  const updating = room.paymentPlan !== undefined;
  room.paymentPlan = plan;
  room.phase = "COLLECTING";
  const detail = `${total / 100} ${room.currency} con ${tipPercent}% de propina.`;
  recordEvent(room, "COBRADOR", updating ? "División actualizada" : "Cobros abiertos", detail);
  if (updating) return;
  const heading = await language.generate(
    z.object({ opening: z.enum(["Ya dividí la cuenta.", "La cuenta está lista."]) }),
    "Elige una frase breve para abrir el cobro en el chat de Parkin.",
    { participants: room.participants.length },
  );
  announce(room, "COBRADOR", `${heading?.opening ?? "Ya dividí la cuenta."} Total: ${detail} Cada persona tiene su monto y QR en el panel.`);
}

export function remindUnpaid(room: RoomState, automatic: boolean) {
  const pending = room.paymentPlan?.items.filter((item) =>
    item.status === "PENDING" && (!automatic || item.reminderCount === 0)) ?? [];
  if (!pending.length) return;
  pending.forEach((item) => item.reminderCount++);
  const names = pending.map((item) => item.participantName).join(", ");
  announce(room, "COBRADOR", `${names}, sus pagos siguen pendientes. Pueden abrir su enlace desde el panel.`);
  recordEvent(room, "COBRADOR", "Recordatorio de pago", names);
}

export function markPaid(room: RoomState, participantId: string) {
  const items = room.paymentPlan?.items ?? [];
  const item = items.find((payment) => payment.participantId === participantId);
  if (!item || item.status === "PAID") return;
  item.status = "PAID";
  item.paidAt = new Date().toISOString();
  recordEvent(room, "COBRADOR", "Pago registrado", item.participantName);
  if (items.every((payment) => payment.status === "PAID")) {
    room.phase = "DONE";
    recordEvent(room, "COBRADOR", "Cuenta saldada", "Todos los pagos quedaron registrados.");
    announce(room, "COBRADOR", "¡Ya quedó el parkin! Todos los pagos quedaron registrados.");
  }
}
