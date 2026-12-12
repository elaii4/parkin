import type { Participant, VenueCandidate, VenueScoreBreakdown } from "../types";

const normalize = (value: string) => value.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function scoreVenues(participants: readonly Participant[], venues: readonly VenueCandidate[], currency = "USD"): VenueScoreBreakdown[] {
  const activeParticipants = participants.filter((p) => p.preferences.responded);
  const budgets = activeParticipants
    .map((p) => p.preferences.budgetMax)
    .filter((b): b is number => typeof b === "number" && b > 0);
  const groupMaxBudget = budgets.length > 0 ? Math.min(...budgets) : 30;

  const allZones = activeParticipants.flatMap((p) => p.preferences.zones);
  const allVibes = activeParticipants.flatMap((p) => p.preferences.vibes);
  const allSlots = activeParticipants.flatMap((p) => p.preferences.timeSlots);

  const scored: VenueScoreBreakdown[] = venues.map((venue) => {
    // 1) Evaluación de vetos duros
    const disqualifiedBy: string[] = [];
    for (const p of participants) {
      for (const veto of p.preferences.vetoes.filter((value) => value.trim())) {
        if ([...venue.tags, ...venue.vibes].some((tag) => (` ${normalize(tag)} `).includes(` ${normalize(veto)} `))) {
          disqualifiedBy.push(`${p.name}: no ${veto}`);
        }
      }
    }

    // 2) Score de Presupuesto (35%)
    const budgetScore =
      venue.avgPrice <= groupMaxBudget
        ? 100
        : Math.max(15, Math.round(100 - ((venue.avgPrice - groupMaxBudget) / groupMaxBudget) * 110));

    // 3) Score de Vibe (30%)
    const vibeMatches = allVibes.filter(
      (v) => [...venue.vibes, ...venue.tags].some((tag) => normalize(tag) === normalize(v))
    ).length;
    const vibeScore =
      allVibes.length === 0
        ? 75
        : Math.min(100, Math.round(45 + (vibeMatches / Math.max(1, allVibes.length)) * 85));

    // 4) Score de Zona (20%)
    const zoneMatches = allZones.filter((z) => normalize(z) === normalize(venue.zone)).length;
    const zoneScore =
      allZones.length === 0
        ? 75
        : Math.min(100, Math.round(35 + (zoneMatches / allZones.length) * 65));

    // 5) Score de Disponibilidad y Rating (15%)
    const hasSlotMatch =
      allSlots.length === 0 ||
      allSlots.some((s) => venue.availableSlots.includes(s));
    const ratingNormalized = Math.max(0, Math.min(100, Math.round((venue.rating / 5) * 100)));
    const ratingScore = hasSlotMatch ? ratingNormalized : Math.max(40, ratingNormalized - 25);

    const totalScore = Math.round(
      budgetScore * 0.35 + vibeScore * 0.3 + zoneScore * 0.2 + ratingScore * 0.15
    );

    const reasoning =
      disqualifiedBy.length > 0
        ? `Descartado automáticamente por veto duro (${disqualifiedBy.join(", ")}).`
        : `Precio medio ${venue.avgPrice} ${currency} (presupuesto de referencia: ${groupMaxBudget} ${currency}). Afinidad de ambiente: ${vibeScore}/100, zona: ${zoneScore}/100, horario y valoración: ${ratingScore}/100.`;

    return {
      venue,
      disqualifiedBy,
      budgetScore,
      vibeScore,
      zoneScore,
      ratingScore,
      totalScore,
      reasoning,
    };
  });

  // Elegibles primero ordenados por totalScore descendente; descalificados al final
  return scored.sort((a, b) => {
    const aDisq = a.disqualifiedBy.length > 0 ? 1 : 0;
    const bDisq = b.disqualifiedBy.length > 0 ? 1 : 0;
    if (aDisq !== bDisq) return aDisq - bDisq;
    return b.totalScore - a.totalScore;
  });
}
