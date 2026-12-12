/**
 * =============================================================================
 * METADATOS VISUALES DE AGENTES Y FASES — PERSONA 1 (FRONTEND)
 * =============================================================================
 * Centraliza nombres, colores, badges y orden de fases para que ChatPanel,
 * AgentPanel y DemoToolbar mantengan coherencia visual sin duplicar lógica.
 * =============================================================================
 */

import type { AgentRole, RoomPhase } from "@/lib/types";

export interface AgentVisualMeta {
  label: string;
  shortDesc: string;
  badgeClass: string;
  bubbleClass: string;
  dotClass: string;
}

export const AGENT_META: Record<AgentRole, AgentVisualMeta> = {
  ENCUESTADOR: {
    label: "Encuestador",
    shortDesc: "Extrae preferencias, vetos y persigue rezagados",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    bubbleClass: "bg-sky-950/50 border-sky-500/30",
    dotClass: "bg-sky-400",
  },
  PLANIFICADOR: {
    label: "Planificador",
    shortDesc: "Algoritmo ponderado (35/30/20/15) + vetos duros",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    bubbleClass: "bg-violet-950/50 border-violet-500/30",
    dotClass: "bg-violet-400",
  },
  RESERVADOR: {
    label: "Reservador",
    shortDesc: "Confirma mesa, código PK y genera .ics",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    bubbleClass: "bg-amber-950/50 border-amber-500/30",
    dotClass: "bg-amber-400",
  },
  COBRADOR: {
    label: "Cobrador",
    shortDesc: "Split, QR individuales y seguimiento a morosos",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    bubbleClass: "bg-emerald-950/50 border-emerald-500/30",
    dotClass: "bg-emerald-400",
  },
  SISTEMA: {
    label: "Sistema",
    shortDesc: "Estado de sala y orquestación",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    bubbleClass: "bg-slate-900/70 border-slate-700",
    dotClass: "bg-slate-400",
  },
};

export const PHASE_STEPS: Array<{
  phase: RoomPhase;
  label: string;
  agent: AgentRole;
}> = [
  { phase: "POLLING", label: "Encuesta", agent: "ENCUESTADOR" },
  { phase: "PLANNING", label: "Plan Ponderado", agent: "PLANIFICADOR" },
  { phase: "RESERVING", label: "Reserva", agent: "RESERVADOR" },
  { phase: "COLLECTING", label: "Cobro", agent: "COBRADOR" },
  { phase: "DONE", label: "¡Ya quedó!", agent: "SISTEMA" },
];

/** Retorna el índice numérico de la fase para calcular progreso en el stepper. */
export function getPhaseIndex(phase: RoomPhase): number {
  return PHASE_STEPS.findIndex((s) => s.phase === phase);
}

/** Formatea una marca ISO a hora corta local (HH:MM). */
export function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("es-PA", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
