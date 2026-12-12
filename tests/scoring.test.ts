import { describe, expect, it } from "vitest";
import { scoreVenues } from "@/lib/agents/scoring";
import type { Participant, VenueCandidate } from "@/lib/types";

function makeParticipant(
  id: string,
  name: string,
  overrides: Partial<Participant["preferences"]> = {}
): Participant {
  return {
    id,
    name,
    isOrganizer: id === "p_org",
    nudgeCount: 0,
    preferences: {
      zones: [],
      vibes: [],
      timeSlots: [],
      vetoes: [],
      responded: true,
      ...overrides,
    },
  };
}

const SAMPLE_VENUES: VenueCandidate[] = [
  {
    id: "v-seafood",
    name: "Cevichería del Puerto",
    zone: "Casco Viejo",
    avgPrice: 16,
    vibes: ["casual", "terraza", "chill"],
    tags: ["mariscos", "ceviche", "terraza"],
    availableSlots: ["20:00"],
    rating: 4.8,
    address: "Cinta Costera",
    source: "local",
  },
  {
    id: "v-rooftop",
    name: "Tantalo Rooftop",
    zone: "Casco Viejo",
    avgPrice: 24,
    vibes: ["rooftop", "chill", "tapas"],
    tags: ["rooftop", "terraza", "vegano", "tapas"],
    availableSlots: ["20:00", "21:00"],
    rating: 4.7,
    address: "Calle 8",
    source: "local",
  },
  {
    id: "v-far",
    name: "Nómada Sky Lounge",
    zone: "Costa del Este",
    avgPrice: 40,
    vibes: ["rooftop", "cocteles"],
    tags: ["rooftop", "sushi", "carnes"],
    availableSlots: ["22:00"],
    rating: 4.8,
    address: "Town Center",
    source: "local",
  },
];

describe("scoreVenues", () => {
  it("disqualifies seafood venues when a participant vetoes seafood or synonyms", () => {
    const participants = [
      makeParticipant("p_org", "Eli", {
        budgetMax: 25,
        zones: ["Casco Viejo"],
        vibes: ["rooftop", "chill"],
        vetoes: ["pescado"],
      }),
    ];

    const ranked = scoreVenues(participants, SAMPLE_VENUES, "USD");
    const seafood = ranked.find((r) => r.venue.id === "v-seafood")!;
    expect(seafood.disqualifiedBy).toEqual(["Eli: no pescado"]);
    expect(ranked[0].venue.id).toBe("v-rooftop");
    expect(ranked[ranked.length - 1].disqualifiedBy.length).toBeGreaterThan(0);
  });

  it("handles accidental negation prefixes in vetoes and linear vibe scoring", () => {
    const participants = [
      makeParticipant("p_org", "Ana", {
        budgetMax: 25,
        zones: ["Casco Viejo"],
        vibes: ["rooftop", "chill", "tapas", "cocteles"],
        vetoes: ["sin mariscos"],
      }),
    ];

    const ranked = scoreVenues(participants, SAMPLE_VENUES, "USD");
    const seafood = ranked.find((r) => r.venue.id === "v-seafood")!;
    const rooftop = ranked.find((r) => r.venue.id === "v-rooftop")!;

    expect(seafood.disqualifiedBy).toEqual(["Ana: no mariscos"]);
    // 3 out of 4 vibes match -> 45 + 0.75 * 55 = 86 (does not saturate early to 100)
    expect(rooftop.vibeScore).toBe(86);
    expect(rooftop.budgetScore).toBe(100);
    expect(rooftop.zoneScore).toBe(100);
  });
});
