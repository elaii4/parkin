/**
 * =============================================================================
 * TARJETA DE COBRO, SPLIT, QR Y MOROSOS — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Renderiza el flujo del Agente Cobrador:
 *     1. Permite ajustar subtotal, propina (0% / 10% / 15%) y alternar entre
 *        split equitativo o montos editables por persona.
 *     2. Muestra un QR visual determinístico (SVG sin dependencias externas)
 *        y link de pago individual por participante.
 *     3. Lleva el tracker de progreso hasta el 100% ("¡Ya quedó!") con botón
 *        "Ya pagué" por invitado y botón "Recordar a morosos" que dispara el
 *        nudge selectivo del Cobrador.
 * =============================================================================
 */

"use client";

import { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  CreditCard,
  QrCode,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ParticipantPayment, PaymentPlan, RoomActionPayload } from "@/lib/types";

interface PaymentCardProps {
  paymentPlan: PaymentPlan;
  busy: boolean;
  onAction: (action: RoomActionPayload) => Promise<void>;
}

/**
 * Genera una matriz visual estilo QR determinística a partir del payload
 * (sin llamadas externas ni librerías pesadas) para la demostración en vivo.
 */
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
      // Esquinas fijas tipo finder-pattern
      const inTopLeft = x < 4 && y < 4;
      const inTopRight = x >= size - 4 && y < 4;
      const inBottomLeft = x < 4 && y >= size - 4;

      if (inTopLeft || inTopRight || inBottomLeft) {
        const lx = inTopRight ? x - (size - 4) : x;
        const ly = inBottomLeft ? y - (size - 4) : y;
        const isBorder = lx === 0 || ly === 0 || lx === 3 || ly === 3;
        const isCenter = lx === 1 || lx === 2 ? ly === 1 || ly === 2 : false;
        if (isBorder || (isCenter && lx === 1 && ly === 1)) {
          cells.push({ x, y });
        }
        continue;
      }

      const bit = ((hash >>> ((x * 7 + y * 13) % 24)) ^ (x * y + payload.length)) & 1;
      if (bit === 1) {
        cells.push({ x, y });
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-36 w-36 rounded-lg bg-white p-2"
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
          fill="#0B0E14"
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
    <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#141A25] p-4">
      {/* Encabezado y progreso */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-emerald-400" />
            <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-white">
              Tracker del Cobrador
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Total{" "}
            <span className="font-mono font-semibold text-white">
              ${paymentPlan.total.toFixed(2)} {paymentPlan.currency}
            </span>{" "}
            ({paymentPlan.splitMode === "EQUAL" ? "Equitativo" : "Personalizado"} ·{" "}
            {paymentPlan.tipPercent}% propina)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-white/10"
        >
          <SlidersHorizontal className="h-3 w-3" />
          {editing ? "Cancelar" : "Ajustar split"}
        </button>
      </div>

      {/* Barra de progreso de pagos */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px]">
          <span className="text-slate-400">
            {paidCount} de {totalCount} pagados
          </span>
          <span className="font-mono font-semibold text-emerald-300">
            {progressPct}%
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Editor inline de subtotal, propina y montos personalizados */}
      {editing && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0E131D] p-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-slate-400">Subtotal ({paymentPlan.currency})</span>
              <input
                type="number"
                min={1}
                step="0.5"
                value={subtotal}
                onChange={(e) => setSubtotal(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#161C29] px-2.5 py-1.5 font-mono text-white outline-none focus:border-emerald-400"
              />
            </label>

            <div className="space-y-1">
              <span className="text-slate-400">Propina</span>
              <div className="flex gap-1">
                {[0, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setTipPercent(pct)}
                    className={`flex-1 rounded-lg border py-1.5 font-mono font-semibold transition ${
                      tipPercent === pct
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                        : "border-white/10 bg-[#161C29] text-slate-400"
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
              className={`flex-1 rounded-lg border py-1.5 font-medium ${
                splitMode === "EQUAL"
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 text-slate-400"
              }`}
            >
              Equitativo
            </button>
            <button
              type="button"
              onClick={() => setSplitMode("CUSTOM")}
              className={`flex-1 rounded-lg border py-1.5 font-medium ${
                splitMode === "CUSTOM"
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 text-slate-400"
              }`}
            >
              Editable por persona
            </button>
          </div>

          {splitMode === "CUSTOM" && (
            <div className="space-y-1.5">
              {paymentPlan.items.map((it) => (
                <div
                  key={it.participantId}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-slate-300">{it.participantName}</span>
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
                    className="w-24 rounded-lg border border-white/10 bg-[#161C29] px-2 py-1 text-right font-mono text-white outline-none focus:border-emerald-400"
                  />
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleSaveSplit}
            className="w-full rounded-lg bg-emerald-500 py-1.5 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
          >
            Aplicar nuevo split
          </button>
        </div>
      )}

      {/* Lista de pagos por invitado */}
      <div className="space-y-2">
        {paymentPlan.items.map((item) => {
          const isPaid = item.status === "PAID";
          return (
            <div
              key={item.participantId}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                isPaid
                  ? "border-emerald-500/30 bg-emerald-500/10"
                  : "border-white/10 bg-[#0F131D]"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {item.participantName}
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  ${item.amount.toFixed(2)} {paymentPlan.currency}
                  {item.reminderCount > 0 && !isPaid && (
                    <span className="ml-1.5 text-amber-300">
                      · {item.reminderCount} recordatorio(s)
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQrItem(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300 transition hover:bg-white/10"
                  title="Ver QR individual"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR
                </button>

                {isPaid ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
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
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
                  >
                    Ya pagué
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Botón de recordatorio selectivo a morosos */}
      {pendingCount > 0 && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onAction({ type: "NUDGE_UNPAID" })}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-40"
        >
          <BellRing className="h-3.5 w-3.5" />
          Cobrador: recordar solo a los {pendingCount} pendientes
        </button>
      )}

      {/* Modal compacto de QR individual */}
      {qrItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#121723] p-5 text-center shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-300">
                QR de Pago — {qrItem.participantName}
              </span>
              <button
                type="button"
                onClick={() => setQrItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <DeterministicQrSvg payload={qrItem.qrPayload} />
            </div>
            <p className="mt-3 font-mono text-lg font-bold text-white">
              ${qrItem.amount.toFixed(2)} {paymentPlan.currency}
            </p>
            <p className="mt-1 break-all font-mono text-[10px] text-slate-400">
              {qrItem.paymentUrl}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
