/**
 * =============================================================================
 * WORKSPACE DE SALA EN TIEMPO REAL (/r/[roomId]) — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Orquesta la experiencia principal en 2 columnas:
 *     - Barra superior (`DemoToolbar`): link compartible, switcher de perfiles
 *       y controles rápidos de demo.
 *     - Columna izquierda (`ChatPanel`): conversación grupal con los 4 agentes.
 *     - Columna derecha (`AgentPanel`): stepper, preferencias, algoritmo
 *       ponderado, reserva `.ics`, cobrador/QR y log en vivo.
 *
 * SINCRONIZACIÓN SIN WEBSOCKETS:
 *   Realiza polling ligero cada `1500ms` sobre `GET /api/rooms/[roomId]`
 *   (o `localStorage` cuando corre en modo fallback local), evitando complejidad
 *   de sockets en Vercel serverless.
 * =============================================================================
 */

"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, UserPlus } from "lucide-react";
import type { RoomActionPayload, RoomState } from "@/lib/types";
import {
  type BackendMode,
  dispatchRoomAction,
  getRoom,
  sendRoomMessage,
} from "@/lib/api-client";
import { DemoToolbar } from "@/components/DemoToolbar";
import { ChatPanel } from "@/components/ChatPanel";
import { AgentPanel } from "@/components/AgentPanel";

const POLLING_INTERVAL_MS = 1500;

export default function RoomWorkspacePage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [backendMode, setBackendMode] = useState<BackendMode>("mock");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeParticipantId, setActiveParticipantId] = useState<string>("");
  const [newGuestName, setNewGuestName] = useState("");

  /** Sincroniza el estado de la sala desde el backend real o el fallback local. */
  const fetchRoomState = useCallback(async () => {
    try {
      const res = await getRoom(roomId);
      setBackendMode(res.mode);
      if (res.data) {
        setRoom(res.data);
        setActiveParticipantId((prev) =>
          prev && res.data?.participants.some((p) => p.id === prev)
            ? prev
            : res.data?.participants[0]?.id ?? ""
        );
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando la sala.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  // Carga inicial + polling cada 1.5 segundos para links compartibles entre dispositivos
  useEffect(() => {
    fetchRoomState();
    const timer = setInterval(fetchRoomState, POLLING_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [fetchRoomState]);

  /** Envía un mensaje del usuario activo y actualiza inmediatamente la UI. */
  async function handleSendMessage(content: string) {
    if (!room) return;
    const sender =
      room.participants.find((p) => p.id === activeParticipantId) ??
      room.participants[0];
    if (!sender) return;

    setBusy(true);
    try {
      const res = await sendRoomMessage(room.id, {
        senderId: sender.id,
        senderName: sender.name,
        content,
      });
      setBackendMode(res.mode);
      setRoom(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error enviando mensaje.");
    } finally {
      setBusy(false);
    }
  }

  /** Ejecuta acciones de control de flujo o demo sobre la sala. */
  async function handleAction(action: RoomActionPayload) {
    if (!room) return;
    setBusy(true);
    try {
      const res = await dispatchRoomAction(room.id, action);
      setBackendMode(res.mode);
      setRoom(res.data);
      // Si se unió un invitado nuevo, seleccionarlo como hablante activo
      if (action.type === "JOIN_GUEST") {
        const added = res.data.participants.find(
          (p) => p.name.toLowerCase() === action.name.trim().toLowerCase()
        );
        if (added) setActiveParticipantId(added.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error ejecutando acción.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinGuest(e: React.FormEvent) {
    e.preventDefault();
    const clean = newGuestName.trim();
    if (!clean) return;
    setNewGuestName("");
    await handleAction({ type: "JOIN_GUEST", name: clean });
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0E14] text-slate-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#FF5A36]" />
        Cargando sala de Parkin...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0B0E14] p-6 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-white">
          Sala no encontrada
        </h1>
        <p className="max-w-md text-sm text-slate-400">
          Esta sala no existe todavía en este navegador (si estás en modo Demo
          Local) o ya expiró en Redis.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A36] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#FF6E4E]"
        >
          <ArrowLeft className="h-4 w-4" />
          Crear un nuevo Parkin
        </Link>
      </div>
    );
  }

  const activeParticipant =
    room.participants.find((p) => p.id === activeParticipantId) ??
    room.participants[0];

  return (
    <div className="min-h-screen bg-[#0B0E14]">
      <DemoToolbar
        room={room}
        activeParticipantId={activeParticipant.id}
        backendMode={backendMode}
        busy={busy}
        onSelectParticipant={setActiveParticipantId}
        onAction={handleAction}
      />

      {error && (
        <div className="mx-auto max-w-[1440px] px-4 pt-3">
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        </div>
      )}

      {/* Barra discreta para que un invitado externo que entró por link se una sin login */}
      <div className="mx-auto max-w-[1440px] px-4 pt-3">
        <form
          onSubmit={handleJoinGuest}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#101520] px-3 py-2 text-xs"
        >
          <span className="text-slate-400">
            ¿Alguien más entró por el link compartible? Puede sumarse sin crear cuenta:
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newGuestName}
              onChange={(e) => setNewGuestName(e.target.value)}
              placeholder="Nombre del invitado"
              className="rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1 text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#FF5A36]"
            />
            <button
              type="submit"
              disabled={busy || !newGuestName.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Unirse
            </button>
          </div>
        </form>
      </div>

      {/* Layout principal 2 columnas: Chat (izq) + Panel en Vivo de Agentes (der) */}
      <main className="mx-auto grid max-w-[1440px] gap-4 p-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChatPanel
            room={room}
            activeParticipant={activeParticipant}
            busy={busy}
            onSendMessage={handleSendMessage}
          />
        </div>
        <div className="lg:col-span-5">
          <AgentPanel room={room} busy={busy} onAction={handleAction} />
        </div>
      </main>
    </div>
  );
}
