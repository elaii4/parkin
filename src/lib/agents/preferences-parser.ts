import { z } from "zod";
import { normalizeText } from "../text";

export const preferencesSchema = z.object({
  budgetMax: z.number().positive().nullable(),
  zones: z.array(z.string().trim().min(1).max(60)).max(12),
  vibes: z.array(z.string().trim().min(1).max(60)).max(12),
  timeSlots: z.array(z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)).max(12),
  vetoes: z.array(z.string().trim().min(1).max(60)).max(12),
});

export type ExtractedPreferencesPayload = z.infer<typeof preferencesSchema>;

const ZONE_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcasco(?:\s+viejo)?\b/, "Casco Viejo"],
  [/\bsan francisco\b/, "San Francisco"],
  [/\b(?:cangrejo|via argentina)\b/, "El Cangrejo"],
  [/\bcosta del este\b/, "Costa del Este"],
  [/\bobarrio\b/, "Obarrio"],
  [/\bbella vista\b/, "Bella Vista"],
  [/\broma(?:\s+norte)?\b/, "Roma Norte"],
  [/\bcondesa\b/, "Condesa"],
  [/\bpolanco\b/, "Polanco"],
];

const KNOWN_VIBES = [
  "chill",
  "rooftop",
  "terraza",
  "cerveza",
  "pizza",
  "tapas",
  "cocteles",
  "casual",
  "tacos",
  "sushi",
  "musica",
  "vegano",
] as const;

export function sanitizeVetoes(vetoes: string[]): string[] {
  return vetoes
    .map((v) =>
      normalizeText(v)
        .replace(/^(?:no|sin|cero|nada de|alergia a)\s+/, "")
        .trim()
    )
    .filter(Boolean);
}

/**
 * Parser determinístico (browser-safe, sin llamadas externas) que extrae
 * presupuesto, zonas, vibes, horarios y vetos duros desde un mensaje en español.
 */
export function parsePreferencesDeterministically(
  message: string
): ExtractedPreferencesPayload {
  const text = normalizeText(message);
  const budget =
    text.match(
      /(?:[$]|(?:hasta|max(?:imo)?|presupuesto(?:\s+de)?)\s*[: ]*[$]?)\s*(\d+(?:[.,]\d{1,2})?)/
    ) ??
    text.match(
      /\b(\d+(?:[.,]\d{1,2})?)\s*(?:usd|dolares|mxn|pesos|eur|euros|pab)\b/
    );
  const budgetMax = Number(budget?.[1]?.replace(",", "."));

  const explicitVetoes = Array.from(
    text.matchAll(
      /\b(?:no|sin|cero|nada de|alergi(?:a|co|ca)\s+a)\s+(mariscos|pescado|camarones?|ceviche|sushi|carnes?|gluten|lacteos|mani|alcohol|cerveza)\b/g
    ),
    ([, tag]) => {
      if (tag === "carne") return "carnes";
      if (tag === "camaron" || tag === "camarones" || tag === "pescado") {
        return "mariscos";
      }
      return tag;
    }
  );

  const vegVetoes = /\bsoy\s+(?:vegano|vegetariano|vegana|vegetariana)\b/.test(
    text
  )
    ? ["carnes", "mariscos"]
    : [];

  const timeSlots = Array.from(
    text.matchAll(/\b(\d{1,2})(?::([0-5]\d)\s*(am|pm)?|\s*(am|pm))\b/g)
  ).flatMap(([, hours, minutes, suffix, bareSuffix]) => {
    const hour = Number(hours);
    const period = suffix ?? bareSuffix;
    if (period ? hour < 1 || hour > 12 : hour > 23) return [];
    const normalized = period ? (hour % 12) + (period === "pm" ? 12 : 0) : hour;
    return [`${String(normalized).padStart(2, "0")}:${minutes ?? "00"}`];
  });

  return {
    budgetMax: Number.isFinite(budgetMax) && budgetMax > 0 ? budgetMax : null,
    zones: ZONE_PATTERNS.filter(([pattern]) => pattern.test(text)).map(
      ([, zone]) => zone
    ),
    vibes: KNOWN_VIBES.filter((vibe) =>
      new RegExp(`\\b${vibe}\\b`).test(text)
    ),
    timeSlots,
    vetoes: [...new Set([...explicitVetoes, ...vegVetoes])],
  };
}
