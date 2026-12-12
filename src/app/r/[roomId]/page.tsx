/**
 * =============================================================================
 * WORKSPACE BENTO DE SALA EN TIEMPO REAL (/r/[roomId]) — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Contenedor principal en fondo blanco hueso (#F8F6F0) con cuadrícula limpia
 *   de 12 columnas (ChatPanel 7 cols + AgentPanel 5 cols), barra superior
 *   `DemoToolbar`, ingreso de invitados sin login y polling cada 1.5 segundos.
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
import { AgentDotSprite } from "@/components/AgentDotSprite";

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
  const [needsJoinPrompt, setNeedsJoinPrompt] = useState<boolean>(false);
  const [newGuestName, setNewGuestName] = useState("");

  const fetchRoomState = useCallback(async () => {
    try {
      const res = await getRoom(roomId);
      setBackendMode(res.mode);
      if (res.data) {
        setRoom(res.data);
        const savedId =
          typeof window !== "undefined"
            ? window.sessionStorage.getItem(`parkin_identity:${roomId}`)
            : null;
        if (savedId && res.data.participants.some((p) => p.id === savedId)) {
          setActiveParticipantId(savedId);
          setNeedsJoinPrompt(false);
        } else {
          setActiveParticipantId((prev) =>
            prev && res.data?.participants.some((p) => p.id === prev)
              ? prev
              : res.data?.participants[0]?.id ?? ""
          );
          if (!savedId) setNeedsJoinPrompt(true);
        }
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando la sala.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchRoomState();
    const timer = setInterval(fetchRoomState, POLLING_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [fetchRoomState]);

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

  async function handleAction(action: RoomActionPayload) {
    if (!room) return;
    setBusy(true);
    try {
      const res = await dispatchRoomAction(room.id, action);
      setBackendMode(res.mode);
      setRoom(res.data);
      if (action.type === "JOIN_GUEST") {
        const added = res.data.participants.find(
          (p) => p.name.toLowerCase() === action.name.trim().toLowerCase()
        );
        if (added) {
          setActiveParticipantId(added.id);
          setNeedsJoinPrompt(false);
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem(`parkin_identity:${room.id}`, added.id);
          }
        }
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
      <div className="flex min-h-screen items-center justify-center bg-[#F8F6F0] text-[#111318]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#111318]" />
        Cargando sala de Parkin...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8F6F0] p-6 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#111318]">
          Sala no encontrada
        </h1>
        <p className="max-w-md text-sm text-[#111318]/65">
          Esta sala no existe todavía en este navegador (si estás en modo Demo
          Local) o ya expiró en Redis.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#111318] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#262B36]"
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
    <div className="min-h-screen bg-[#F8F6F0] text-[#111318]">
      {/* Modal de bienvenida cuando un compañero entra por el link compartible */}
      {needsJoinPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[30px] border border-[#111318]/15 bg-[#F8F6F0] p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D5E6FF]">
                <AgentDotSprite role="ENCUESTADOR" size={32} animate />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#111318]/60">
                  Te invitaron a coordinar
                </p>
                <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-[#111318]">
                  {room.title}
                </h2>
              </div>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-[#111318]/75">
              Escribe tu nombre para unirte a la misma ventana con el grupo y
              los 4 agentes (sin login ni contraseñas).
            </p>

            <form onSubmit={handleJoinGuest} className="space-y-3">
              <input
                type="text"
                autoFocus
                required
                value={newGuestName}
                onChange={(e) => setNewGuestName(e.target.value)}
                placeholder="Tu nombre (ej. Ana)"
                className="w-full rounded-full border border-[#111318]/20 bg-white px-4 py-3 text-sm font-medium text-[#111318] placeholder:text-[#111318]/45 outline-none focus:border-[#111318]"
              />
              <button
                type="submit"
                disabled={busy || !newGuestName.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111318] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#262B36] disabled:opacity-40"
              >
                <UserPlus className="h-4 w-4" />
                Unirme a la sala
              </button>
              <button
                type="button"
                onClick={() => {
                  setNeedsJoinPrompt(false);
                  if (typeof window !== "undefined") {
                    window.sessionStorage.setItem(
                      `parkin_identity:${room.id}`,
                      activeParticipant.id
                    );
                  }
                }}
                className="w-full text-center text-xs font-semibold text-[#111318]/60 hover:text-[#111318]"
              >
                Entrar como {activeParticipant.name}
              </button>
            </form>
          </div>
        </div>
      )}

      <DemoToolbar
        room={room}
        activeParticipantId={activeParticipant.id}
        backendMode={backendMode}
        busy={busy}
        onSelectParticipant={(id) => {
          setActiveParticipantId(id);
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem(`parkin_identity:${room.id}`, id);
          }
        }}
        onAction={handleAction}
      />

      {error && (
        <div className="mx-auto max-w-[1440px] px-4 pt-3">
          <div className="rounded-2xl border border-[#111318]/15 bg-[#FFD6DC] px-4 py-2 text-xs font-semibold text-[#111318]">
            {error}
          </div>
        </div>
      )}

      {/* Barra discreta para unirse por link sin crear cuenta */}
      <div className="mx-auto max-w-[1440px] px-4 pt-3">
        <form
          onSubmit={handleJoinGuest}
          className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-[#111318]/10 bg-white px-4 py-2 text-xs"
        >
          <span className="font-medium text-[#111318]/70">
            ¿Alguien más entró por el link compartible? Se suma sin login:
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newGuestName}
              onChange={(e) => setNewGuestName(e.target.value)}
              placeholder="Nombre del invitado"
              className="rounded-full border border-[#111318]/15 bg-[#F8F6F0] px-3 py-1 text-xs font-medium text-[#111318] placeholder:text-[#111318]/45 outline-none focus:border-[#111318]"
            />
            <button
              type="submit"
              disabled={busy || !newGuestName.trim()}
              className="inline-flex items-center gap-1 rounded-full bg-[#111318] px-3.5 py-1 font-bold text-white transition hover:bg-[#262B36] disabled:opacity-40"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Unirse
            </button>
          </div>
        </form>
      </div>

      {/* Cuadrícula Bento principal: Chat (7 cols) + Panel en Vivo (5 cols) */}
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
