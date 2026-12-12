import { describe, expect, it } from "vitest";
import { extractPreferences } from "@/lib/agents/encuestador";
import type { AgentLanguage } from "@/lib/agents/gemini";
import { parsePreferencesDeterministically } from "@/lib/agents/preferences-parser";
import type { ParticipantPreferences } from "@/lib/types";

const EMPTY_PREFS: ParticipantPreferences = {
  zones: [],
  vibes: [],
  timeSlots: [],
  vetoes: [],
  responded: false,
};

describe("encuestador preference extraction", () => {
  it("parses Panama and CDMX zones, times, budgets, and vetoes deterministically", () => {
    const panama = parsePreferencesDeterministically(
      "Máximo $25 en Casco Viejo, rooftop chill a las 8pm. Cero mariscos!"
    );
    expect(panama.budgetMax).toBe(25);
    expect(panama.zones).toEqual(["Casco Viejo"]);
    expect(panama.vibes).toEqual(expect.arrayContaining(["rooftop", "chill"]));
    expect(panama.timeSlots).toEqual(["20:00"]);
    expect(panama.vetoes).toEqual(["mariscos"]);

    const cdmx = parsePreferencesDeterministically(
      "Presupuesto 350 mxn por Roma Norte o Condesa, tacos a las 9:30pm, soy vegetariano"
    );
    expect(cdmx.budgetMax).toBe(350);
    expect(cdmx.zones).toEqual(expect.arrayContaining(["Roma Norte", "Condesa"]));
    expect(cdmx.vibes).toContain("tacos");
    expect(cdmx.timeSlots).toEqual(["21:30"]);
    expect(cdmx.vetoes).toEqual(expect.arrayContaining(["carnes", "mariscos"]));
  });

  it("merges deterministic matches with sanitized Gemini output", async () => {
    const mockGemini: AgentLanguage = {
      async generate() {
        return {
          budgetMax: 28,
          zones: ["Condesa"],
          vibes: ["cocteles"],
          timeSlots: [],
          vetoes: ["sin sushi"],
        } as never;
      },
    };

    const result = await extractPreferences(
      "Hasta $25 en Roma Norte, chill a las 8pm",
      EMPTY_PREFS,
      mockGemini
    );

    expect(result.responded).toBe(true);
    expect(result.budgetMax).toBe(28);
    expect(result.zones).toEqual(expect.arrayContaining(["Roma Norte", "Condesa"]));
    expect(result.vibes).toEqual(expect.arrayContaining(["chill", "cocteles"]));
    expect(result.timeSlots).toEqual(["20:00"]);
    expect(result.vetoes).toContain("sushi");
  });
});
