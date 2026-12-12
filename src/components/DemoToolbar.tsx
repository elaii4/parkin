/**
 * =============================================================================
 * BARRA DE DEMO BENTO Y CONTROL DE PARTICIPANTES — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Barra superior limpia en blanco hueso/blanco con botones en forma de
 *   píldora (`rounded-full`), cero sombras pesadas, switcher rápido de perfiles
 *   y controles de aceleración para la demo en vivo.
 * =============================================================================
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Check,
  Copy,
  FastForward,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { RoomActionPayload, RoomState } from "@/lib/types";
import type { BackendMode } from "@/lib/api-client";

interface DemoToolbarProps {
  room: RoomState;
  activeParticipantId: string;
  backendMode: BackendMode;
  busy: boolean;
  onSelectParticipant: (participantId: string) => void;
  onAction: (action: RoomActionPayload) => Promise<void>;
}

export function DemoToolbar({
  room,
  activeParticipantId,
  backendMode,
  busy,
  onSelectParticipant,
  onAction,
}: DemoToolbarProps) {
  const [copied, setCopied] = useState(false);

  const pendingPollCount = room.participants.filter(
    (p) => !p.preferences.responded
  ).length;

  /** Copia el URL actual de la sala para compartir con invitados reales o jurado. */
  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso si el navegador bloquea clipboard
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#111318]/10 bg-[#F8F6F0]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Identidad de la sala y estado de conexión */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-3.5 py-1.5 font-[family-name:var(--font-display)] text-xs font-bold tracking-tight text-[#FCE895] transition hover:bg-[#262B36]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Parkin
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-[family-name:var(--font-display)] text-base font-bold text-[#111318]">
                {room.title}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full border border-[#111318]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#111318] ${
                  backendMode === "live" ? "bg-[#CBEFD8]" : "bg-[#FCE895]"
                }`}
                title={
                  backendMode === "live"
                    ? "Conectado a las rutas /api/rooms/* reales (Persona 3)"
                    : "Usando motor local de demo (cambia automáticamente al detectar /api/rooms/*)"
                }
              >
                {backendMode === "live" ? (
                  <Wifi className="h-3 w-3" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                {backendMode === "live" ? "API Real" : "Demo Local"}
              </span>
            </div>
            <p className="text-xs font-medium text-[#111318]/60">
              {room.city} · {room.targetDate} · {room.participants.length} personas
            </p>
          </div>
        </div>

        {/* Selector rápido de persona + Link compartible + Controles de encuesta */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-[#111318]/15 bg-white px-3.5 py-1.5">
            <Users className="h-3.5 w-3.5 text-[#111318]/60" />
            <span className="text-xs text-[#111318]/60">Como:</span>
            <select
              aria-label="Cambiar perfil activo en el chat"
              value={activeParticipantId}
              onChange={(e) => onSelectParticipant(e.target.value)}
              className="bg-transparent text-xs font-bold text-[#111318] outline-none"
            >
              {room.participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.isOrganizer ? "(Org)" : ""}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#111318]/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111318] transition hover:bg-[#EFECE4]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Link copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#111318]/60" />
                Copiar link
              </>
            )}
          </button>

          {room.phase === "POLLING" && (
            <div className="flex flex-wrap items-center gap-1.5 border-l border-[#111318]/10 pl-2">
              <button
                type="button"
                disabled={busy || pendingPollCount === 0}
                onClick={() => onAction({ type: "SIMULATE_REPLIES" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D5E6FF] px-3.5 py-1.5 text-xs font-bold text-[#111318] transition hover:bg-[#BFD8FF] disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simular respuestas
              </button>

              <button
                type="button"
                disabled={busy || pendingPollCount === 0}
                onClick={() => onAction({ type: "NUDGE_PENDING" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE895] px-3 py-1.5 text-xs font-bold text-[#111318] transition hover:bg-[#F7DC6F] disabled:opacity-40"
              >
                <BellRing className="h-3.5 w-3.5" />
                Nudge ({pendingPollCount})
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onAction({ type: "CLOSE_POLL" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#262B36] disabled:opacity-40"
              >
                <FastForward className="h-3.5 w-3.5" />
                Cerrar encuesta
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
