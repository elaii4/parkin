/**
 * =============================================================================
 * METADATOS VISUALES BENTO (PASTEL ALTO CONTRASTE) — PERSONA 1 (FRONTEND)
 * =============================================================================
 * Paleta oficial del rediseño Bento UI sobre fondo blanco hueso (#F8F6F0):
 *   - Cero sombras pesadas: contraste por bloques de color pastel + texto #111318
 *   - Cada agente tiene su color pastel característico + personaje pixel-art
 * =============================================================================
 */

import type { AgentRole, RoomPhase } from "@/lib/types";

export interface AgentVisualMeta {
  label: string;
  shortDesc: string;
  /** Fondo pastel de tarjeta Bento. */
  cardBgClass: string;
  /** Etiqueta/píldora de alto contraste. */
  badgeClass: string;
  /** Burbuja en el chat grupal. */
  bubbleClass: string;
  /** Punto indicador de estado. */
  dotClass: string;
}

export const AGENT_META: Record<AgentRole, AgentVisualMeta> = {
  ENCUESTADOR: {
    label: "Encuestador",
    shortDesc: "Extrae presupuesto, zona, vibe, hora y vetos del chat",
    cardBgClass: "bg-[#D5E6FF] border-[#111318]/10",
    badgeClass: "bg-[#D5E6FF] text-[#111318] border-[#111318]/15",
    bubbleClass: "bg-[#E7F0FF] border-[#111318]/10",
    dotClass: "bg-[#4BA3E3]",
  },
  PLANIFICADOR: {
    label: "Planificador",
    shortDesc: "Algoritmo ponderado (35/30/20/15) + vetos duros",
    cardBgClass: "bg-[#E7DCFF] border-[#111318]/10",
    badgeClass: "bg-[#E7DCFF] text-[#111318] border-[#111318]/15",
    bubbleClass: "bg-[#F1EBFF] border-[#111318]/10",
    dotClass: "bg-[#9E7BFF]",
  },
  RESERVADOR: {
    label: "Reservador",
    shortDesc: "Confirma mesa, código PK y descarga .ics",
    cardBgClass: "bg-[#FCE895] border-[#111318]/10",
    badgeClass: "bg-[#FCE895] text-[#111318] border-[#111318]/15",
    bubbleClass: "bg-[#FDF3C4] border-[#111318]/10",
    dotClass: "bg-[#E6C245]",
  },
  COBRADOR: {
    label: "Cobrador",
    shortDesc: "Split equitativo/editable, QR y nudge a morosos",
    cardBgClass: "bg-[#CBEFD8] border-[#111318]/10",
    badgeClass: "bg-[#CBEFD8] text-[#111318] border-[#111318]/15",
    bubbleClass: "bg-[#E2F7EA] border-[#111318]/10",
    dotClass: "bg-[#46C27E]",
  },
  SISTEMA: {
    label: "Sistema",
    shortDesc: "Orquestación y estado de la sala",
    cardBgClass: "bg-[#FAD8EA] border-[#111318]/10",
    badgeClass: "bg-[#FAD8EA] text-[#111318] border-[#111318]/15",
    bubbleClass: "bg-[#FDECF5] border-[#111318]/10",
    dotClass: "bg-[#F57DB0]",
  },
};

export const PHASE_STEPS: Array<{
  phase: RoomPhase;
  label: string;
  agent: AgentRole;
}> = [
  { phase: "POLLING", label: "Encuesta", agent: "ENCUESTADOR" },
  { phase: "PLANNING", label: "Ponderado", agent: "PLANIFICADOR" },
  { phase: "RESERVING", label: "Reserva", agent: "RESERVADOR" },
  { phase: "COLLECTING", label: "Cobro", agent: "COBRADOR" },
  { phase: "DONE", label: "¡Ya quedó!", agent: "SISTEMA" },
];

export function getPhaseIndex(phase: RoomPhase): number {
  return PHASE_STEPS.findIndex((s) => s.phase === phase);
}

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
