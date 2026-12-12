import type { VenueCandidate } from "../../types";
import type { VenueProvider, VenueSearchQuery } from "../interfaces";

const PLACES_SEARCH_TEXT_URL = "https://places.googleapis.com/v1/places:searchText";
const PLACES_TIMEOUT_MS = 3_500;

export class GooglePlacesError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "GooglePlacesError";
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  rating?: number;
  priceLevel?:
    | "PRICE_LEVEL_FREE"
    | "PRICE_LEVEL_INEXPENSIVE"
    | "PRICE_LEVEL_MODERATE"
    | "PRICE_LEVEL_EXPENSIVE"
    | "PRICE_LEVEL_VERY_EXPENSIVE";
  types?: string[];
  primaryType?: string;
}

interface GooglePlacesResponse {
  places?: GooglePlaceItem[];
}

function estimatePrice(level?: GooglePlaceItem["priceLevel"]): number {
  switch (level) {
    case "PRICE_LEVEL_FREE":
      return 10;
    case "PRICE_LEVEL_INEXPENSIVE":
      return 15;
    case "PRICE_LEVEL_MODERATE":
      return 25;
    case "PRICE_LEVEL_EXPENSIVE":
      return 42;
    case "PRICE_LEVEL_VERY_EXPENSIVE":
      return 65;
    default:
      return 24;
  }
}

function inferZone(address: string, city: string, queryZones?: string[]): string {
  const lower = address.toLowerCase();
  const knownZones = [
    "Casco Viejo",
    "San Francisco",
    "El Cangrejo",
    "Costa del Este",
    "Obarrio",
    "Bella Vista",
    "Roma Norte",
    "Condesa",
    "Polanco",
    ...(queryZones ?? []),
  ];

  for (const zone of knownZones) {
    if (lower.includes(zone.toLowerCase())) {
      return zone;
    }
  }

  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length >= 2 ? parts[1] : city;
}

function mapTypesToVibesAndTags(
  types: string[] = [],
  name: string
): { vibes: string[]; tags: string[] } {
  const vibes = new Set<string>(["casual"]);
  const tags = new Set<string>();
  const all = [...types, name.toLowerCase()].join(" ");

  if (all.includes("seafood") || all.includes("marisco") || all.includes("cevich")) {
    tags.add("mariscos");
  }
  if (all.includes("sushi") || all.includes("japanese")) {
    tags.add("sushi");
  }
  if (all.includes("steak")) {
    tags.add("carnes");
  }
  if (all.includes("vegan") || all.includes("vegetarian")) {
    tags.add("vegano");
  }
  if (all.includes("pizza")) {
    vibes.add("pizza");
    tags.add("pizza");
  }
  if (all.includes("bar") || all.includes("pub") || all.includes("night_club")) {
    vibes.add("cocteles");
    vibes.add("chill");
    tags.add("cocteles");
    tags.add("cerveza");
  }
  if (all.includes("rooftop") || all.includes("terraza")) {
    vibes.add("rooftop");
    vibes.add("terraza");
    tags.add("rooftop");
    tags.add("terraza");
  }
  if (all.includes("tapas") || all.includes("spanish")) {
    vibes.add("tapas");
    tags.add("tapas");
  }

  return {
    vibes: Array.from(vibes),
    tags: Array.from(tags),
  };
}

export class GooglePlacesVenueProvider implements VenueProvider {
  readonly name = "google-places";

  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async searchVenues(query: VenueSearchQuery): Promise<VenueCandidate[]> {
    const cleanKey = this.apiKey.trim();
    if (!cleanKey) {
      throw new GooglePlacesError("GOOGLE_PLACES_API_KEY no configurada.");
    }

    const parts = ["restaurantes bares rooftop", query.city];
    if (query.zones?.length) parts.push(query.zones.join(" "));
    if (query.vibes?.length) parts.push(query.vibes.join(" "));

    let response: Response;
    try {
      response = await this.fetchImpl(PLACES_SEARCH_TEXT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": cleanKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.rating,places.priceLevel,places.types,places.primaryType",
        },
        body: JSON.stringify({
          textQuery: parts.join(" "),
          languageCode: "es",
          maxResultCount: 8,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(PLACES_TIMEOUT_MS),
      });
    } catch (err) {
      throw new GooglePlacesError("Error de red consultando Google Places.", err);
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => response.statusText);
      throw new GooglePlacesError(
        `Google Places respondió HTTP ${response.status}: ${detail}`
      );
    }

    let data: GooglePlacesResponse;
    try {
      data = (await response.json()) as GooglePlacesResponse;
    } catch (err) {
      throw new GooglePlacesError("Respuesta JSON inválida de Google Places.", err);
    }
    const places = data.places ?? [];

    return places
      .filter((place) => Boolean(place.displayName?.text))
      .map((place, index): VenueCandidate => {
        const displayName = place.displayName?.text?.trim() || `Lugar ${index + 1}`;
        const address = place.formattedAddress?.trim() || query.city;
        const { vibes, tags } = mapTypesToVibesAndTags(
          [...(place.types ?? []), ...(place.primaryType ? [place.primaryType] : [])],
          displayName
        );
        return {
          id: `gp-${place.id ?? index}`,
          name: displayName,
          zone: inferZone(address, query.city, query.zones),
          avgPrice: estimatePrice(place.priceLevel),
          vibes,
          tags,
          availableSlots: ["19:30", "20:00", "20:30", "21:00"],
          rating: typeof place.rating === "number" ? place.rating : 4.4,
          address,
          source: "google_places",
        };
      });
  }
}
