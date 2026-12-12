import { normalizeText } from "../text";
import type { Participant, VenueCandidate, VenueScoreBreakdown } from "../types";

const VETO_SYNONYMS: Record<string, string[]> = {
  pescado: ["mariscos", "ceviche", "sushi", "pescado"],
  camaron: ["mariscos", "ceviche"],
  camarones: ["mariscos", "ceviche"],
  carne: ["carnes", "burgers"],
  carnes: ["carnes", "burgers"],
  alcohol: ["cerveza", "cocteles"],
  vegano: ["carnes", "mariscos", "sushi", "burgers"],
  vegetariano: ["carnes", "mariscos", "sushi", "burgers"],
};

function cleanVetoTag(raw: string): string {
  return normalizeText(raw).replace(/^(?:no|sin|cero|alergia a)\s+/, "").trim();
}

function venueMatchesVeto(venue: VenueCandidate, rawVeto: string): boolean {
  const veto = cleanVetoTag(rawVeto);
  if (!veto) return false;
  const targets = VETO_SYNONYMS[veto] ?? [veto];
  const venueTokens = [...venue.tags, ...venue.vibes].map(normalizeText);
  return targets.some((target) =>
    venueTokens.some((token) => ` ${token} `.includes(` ${target} `))
  );
}

export function scoreVenues(
  participants: readonly Participant[],
  venues: readonly VenueCandidate[],
  currency = "USD"
): VenueScoreBreakdown[] {
  const activeParticipants = participants.filter((p) => p.preferences.responded);
  const budgets = activeParticipants
    .map((p) => p.preferences.budgetMax)
    .filter((b): b is number => typeof b === "number" && b > 0);
  const groupMaxBudget = budgets.length > 0 ? Math.min(...budgets) : 30;

  const allZones = activeParticipants.flatMap((p) =>
    Array.from(new Set(p.preferences.zones.map(normalizeText)))
  );
  const allVibes = activeParticipants.flatMap((p) =>
    Array.from(new Set(p.preferences.vibes.map(normalizeText)))
  );
  const allSlots = activeParticipants.flatMap((p) =>
    Array.from(new Set(p.preferences.timeSlots))
  );

  const scored: VenueScoreBreakdown[] = venues.map((venue) => {
    // 1) Evaluación de vetos duros
    const disqualifiedBy: string[] = [];
    for (const p of participants) {
      for (const veto of p.preferences.vetoes.filter((value) => value.trim())) {
        if (venueMatchesVeto(venue, veto)) {
          disqualifiedBy.push(`${p.name}: no ${cleanVetoTag(veto)}`);
        }
      }
    }

    // 2) Score de Presupuesto (35%)
    const budgetScore =
      venue.avgPrice <= groupMaxBudget
        ? 100
        : Math.max(
            15,
            Math.round(
              100 - ((venue.avgPrice - groupMaxBudget) / groupMaxBudget) * 110
            )
          );

    // 3) Score de Vibe (30%) — mapeo lineal [45..100] según porcentaje de match
    const venueVibesAndTags = [...venue.vibes, ...venue.tags].map(normalizeText);
    const vibeMatches = allVibes.filter((v) =>
      venueVibesAndTags.includes(v)
    ).length;
    const vibeScore =
      allVibes.length === 0
        ? 75
        : Math.min(
            100,
            Math.round(45 + (vibeMatches / Math.max(1, allVibes.length)) * 55)
          );

    // 4) Score de Zona (20%)
    const normVenueZone = normalizeText(venue.zone);
    const zoneMatches = allZones.filter((z) => z === normVenueZone).length;
    const zoneScore =
      allZones.length === 0
        ? 75
        : Math.min(
            100,
            Math.round(35 + (zoneMatches / allZones.length) * 65)
          );

    // 5) Score de Disponibilidad y Rating (15%)
    const hasSlotMatch =
      allSlots.length === 0 ||
      allSlots.some((s) => venue.availableSlots.includes(s));
    const ratingNormalized = Math.max(
      0,
      Math.min(100, Math.round((venue.rating / 5) * 100))
    );
    const ratingScore = hasSlotMatch
      ? ratingNormalized
      : Math.max(40, ratingNormalized - 25);

    const totalScore = Math.round(
      budgetScore * 0.35 +
        vibeScore * 0.3 +
        zoneScore * 0.2 +
        ratingScore * 0.15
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
