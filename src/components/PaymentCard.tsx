/**
 * =============================================================================
 * TARJETA BENTO DE COBRO, SPLIT, QR Y MOROSOS — PERSONA 1 (FRONTEND)
 * =============================================================================
 * Tarjeta pastel verde menta (#CBEFD8) con el personaje pixel-art del Cobrador,
 * split equitativo/editable, propina, QR SVG determinístico y botones píldora.
 * =============================================================================
 */

"use client";

import { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  QrCode,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ParticipantPayment, PaymentPlan, RoomActionPayload } from "@/lib/types";
import { AgentDotSprite, OrganicBlobShape } from "./AgentDotSprite";

interface PaymentCardProps {
  paymentPlan: PaymentPlan;
  busy: boolean;
  onAction: (action: RoomActionPayload) => Promise<void>;
}

/** Matriz visual estilo QR determinística sin dependencias externas. */
function DeterministicQrSvg({ payload }: { payload: string }) {
  const size = 15;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTopLeft = x < 4 && y < 4;
      const inTopRight = x >= size - 4 && y < 4;
      const inBottomLeft = x < 4 && y >= size - 4;

      if (inTopLeft || inTopRight || inBottomLeft) {
        const lx = inTopRight ? x - (size - 4) : x;
        const ly = inBottomLeft ? y - (size - 4) : y;
        const isBorder = lx === 0 || ly === 0 || lx === 3 || ly === 3;
        const isCenter = lx === 1 && ly === 1;
        if (isBorder || isCenter) cells.push({ x, y });
        continue;
      }

      const bit = ((hash >>> ((x * 7 + y * 13) % 24)) ^ (x * y + payload.length)) & 1;
      if (bit === 1) cells.push({ x, y });
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-36 w-36 rounded-2xl border border-[#111318]/15 bg-white p-2.5"
      role="img"
      aria-label={`Código QR de pago: ${payload}`}
    >
      {cells.map((c) => (
        <rect
          key={`${c.x}-${c.y}`}
          x={c.x}
          y={c.y}
          width={1}
          height={1}
          fill="#111318"
        />
      ))}
    </svg>
  );
}

export function PaymentCard({ paymentPlan, busy, onAction }: PaymentCardProps) {
  const [editing, setEditing] = useState(false);
  const [subtotal, setSubtotal] = useState(String(paymentPlan.subtotal));
  const [tipPercent, setTipPercent] = useState(paymentPlan.tipPercent);
  const [splitMode, setSplitMode] = useState<"EQUAL" | "CUSTOM">(paymentPlan.splitMode);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      paymentPlan.items.map((it) => [it.participantId, String(it.amount)])
    )
  );
  const [qrItem, setQrItem] = useState<ParticipantPayment | null>(null);

  const paidCount = paymentPlan.items.filter((i) => i.status === "PAID").length;
  const totalCount = paymentPlan.items.length;
  const pendingCount = totalCount - paidCount;
  const progressPct = Math.round((paidCount / Math.max(1, totalCount)) * 100);

  async function handleSaveSplit() {
    const parsedSubtotal = Math.max(1, Number(subtotal) || paymentPlan.subtotal);
    const parsedCustom: Record<string, number> = {};
    for (const item of paymentPlan.items) {
      parsedCustom[item.participantId] = Math.max(
        0,
        Number(customAmounts[item.participantId]) || item.amount
      );
    }

    await onAction({
      type: "UPDATE_SPLIT",
      subtotal: parsedSubtotal,
      tipPercent,
      splitMode,
      customAmounts: splitMode === "CUSTOM" ? parsedCustom : undefined,
    });
    setEditing(false);
  }

  return (
    <div className="relative space-y-3 overflow-hidden rounded-[28px] border border-[#111318]/10 bg-[#CBEFD8] p-4">
      <OrganicBlobShape
        fill="#A9E3BF"
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 opacity-75"
      />

      {/* Encabezado */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
            <AgentDotSprite role="COBRADOR" size={28} />
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
              Tracker del Cobrador
            </h3>
            <p className="text-xs text-[#111318]/75">
              Total{" "}
              <span className="font-mono font-bold text-[#111318]">
                ${paymentPlan.total.toFixed(2)} {paymentPlan.currency}
              </span>{" "}
              · {paymentPlan.tipPercent}% propina
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-[#111318]/15 bg-white px-3 py-1 text-[11px] font-bold text-[#111318] transition hover:bg-[#F8F6F0]"
        >
          <SlidersHorizontal className="h-3 w-3" />
          {editing ? "Cancelar" : "Ajustar"}
        </button>
      </div>

      {/* Progreso de pagos */}
      <div className="relative z-10 space-y-1">
        <div className="flex justify-between text-[11px] font-semibold text-[#111318]">
          <span>
            {paidCount} de {totalCount} pagados
          </span>
          <span className="font-mono font-bold">{progressPct}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white/80">
          <div
            className="h-full rounded-full bg-[#111318] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Editor inline de split */}
      {editing && (
        <div className="relative z-10 space-y-3 rounded-[20px] border border-[#111318]/10 bg-white p-3.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-[#111318]">
                Subtotal ({paymentPlan.currency})
              </span>
              <input
                type="number"
                min={1}
                step="0.5"
                value={subtotal}
                onChange={(e) => setSubtotal(e.target.value)}
                className="w-full rounded-xl border border-[#111318]/15 bg-[#F8F6F0] px-2.5 py-1.5 font-mono font-semibold text-[#111318] outline-none focus:border-[#111318]"
              />
            </label>

            <div className="space-y-1">
              <span className="font-semibold text-[#111318]">Propina</span>
              <div className="flex gap-1">
                {[0, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setTipPercent(pct)}
                    className={`flex-1 rounded-full border py-1.5 font-mono text-[11px] font-bold transition ${
                      tipPercent === pct
                        ? "border-[#111318] bg-[#111318] text-white"
                        : "border-[#111318]/15 bg-[#F8F6F0] text-[#111318]"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSplitMode("EQUAL")}
              className={`flex-1 rounded-full border py-1.5 font-bold ${
                splitMode === "EQUAL"
                  ? "border-[#111318] bg-[#111318] text-white"
                  : "border-[#111318]/15 bg-[#F8F6F0] text-[#111318]"
              }`}
            >
              Equitativo
            </button>
            <button
              type="button"
              onClick={() => setSplitMode("CUSTOM")}
              className={`flex-1 rounded-full border py-1.5 font-bold ${
                splitMode === "CUSTOM"
                  ? "border-[#111318] bg-[#111318] text-white"
                  : "border-[#111318]/15 bg-[#F8F6F0] text-[#111318]"
              }`}
            >
              Por persona
            </button>
          </div>

          {splitMode === "CUSTOM" && (
            <div className="space-y-1.5">
              {paymentPlan.items.map((it) => (
                <div
                  key={it.participantId}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-[#111318]">
                    {it.participantName}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={customAmounts[it.participantId] ?? it.amount}
                    onChange={(e) =>
                      setCustomAmounts((prev) => ({
                        ...prev,
                        [it.participantId]: e.target.value,
                      }))
                    }
                    className="w-24 rounded-xl border border-[#111318]/15 bg-[#F8F6F0] px-2.5 py-1 text-right font-mono font-semibold text-[#111318] outline-none focus:border-[#111318]"
                  />
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleSaveSplit}
            className="w-full rounded-full bg-[#111318] py-2 font-bold text-white transition hover:bg-[#262B36] disabled:opacity-40"
          >
            Aplicar nuevo split
          </button>
        </div>
      )}

      {/* Lista de pagos */}
      <div className="relative z-10 space-y-2">
        {paymentPlan.items.map((item) => {
          const isPaid = item.status === "PAID";
          return (
            <div
              key={item.participantId}
              className={`flex items-center justify-between gap-2 rounded-[18px] border px-3.5 py-2.5 ${
                isPaid
                  ? "border-[#111318]/15 bg-white/95"
                  : "border-[#111318]/10 bg-white"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#111318]">
                  {item.participantName}
                </p>
                <p className="font-mono text-[11px] font-semibold text-[#111318]/65">
                  ${item.amount.toFixed(2)} {paymentPlan.currency}
                  {item.reminderCount > 0 && !isPaid && (
                    <span className="ml-1.5 rounded-full bg-[#FCE895] px-1.5 py-0.5 text-[10px] text-[#111318]">
                      {item.reminderCount} nudge
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQrItem(item)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#111318]/15 bg-[#F8F6F0] px-2.5 py-1 text-[11px] font-bold text-[#111318] transition hover:bg-[#EFECE4]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR
                </button>

                {isPaid ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#CBEFD8] px-3 py-1 text-[11px] font-bold text-[#111318]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Pagado
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction({ type: "MARK_PAID", participantId: item.participantId })
                    }
                    className="rounded-full bg-[#111318] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#262B36] disabled:opacity-40"
                  >
                    Ya pagué
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recordatorio a morosos */}
      {pendingCount > 0 && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onAction({ type: "NUDGE_UNPAID" })}
          className="relative z-10 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#111318] py-2.5 text-xs font-bold text-[#FCE895] transition hover:bg-[#262B36] disabled:opacity-40"
        >
          <BellRing className="h-3.5 w-3.5" />
          Cobrador: recordar solo a los {pendingCount} pendientes
        </button>
      )}

      {/* Modal QR */}
      {qrItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-[28px] border border-[#111318]/15 bg-[#F8F6F0] p-5 text-center">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-[#111318]">
                QR de Pago — {qrItem.participantName}
              </span>
              <button
                type="button"
                onClick={() => setQrItem(null)}
                className="rounded-full bg-white p-1.5 text-[#111318] hover:bg-[#EFECE4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <DeterministicQrSvg payload={qrItem.qrPayload} />
            </div>
            <p className="mt-3 font-mono text-2xl font-extrabold text-[#111318]">
              ${qrItem.amount.toFixed(2)} {paymentPlan.currency}
            </p>
            <p className="mt-1 break-all font-mono text-[10px] text-[#111318]/60">
              {qrItem.paymentUrl}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
