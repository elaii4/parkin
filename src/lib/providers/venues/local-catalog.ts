import type { VenueCandidate } from "../../types";
import type { VenueProvider, VenueSearchQuery } from "../interfaces";

interface CatalogEntry {
  cityGroup: "panama" | "cdmx";
  venue: VenueCandidate;
}

const CATALOG_ENTRIES: CatalogEntry[] = [
  // --- Ciudad de Panamá (15 lugares reales curados) ---
  {
    cityGroup: "panama",
    venue: {
      id: "pa-tantalo-rooftop",
      name: "Tantalo Rooftop & Kitchen",
      zone: "Casco Viejo",
      avgPrice: 24,
      vibes: ["rooftop", "chill", "tapas", "cocteles"],
      tags: ["rooftop", "terraza", "vegano", "tapas", "cocteles", "musica"],
      availableSlots: ["19:30", "20:00", "20:30", "21:00"],
      rating: 4.7,
      address: "Calle 8 Este y Avenida B, Casco Viejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-mahalo-casco",
      name: "Mahalo Cocina y Jardín",
      zone: "Casco Viejo",
      avgPrice: 21,
      vibes: ["chill", "terraza", "casual", "cocteles"],
      tags: ["terraza", "vegano", "chill", "cocteles", "casual"],
      availableSlots: ["19:00", "19:30", "20:00", "20:30"],
      rating: 4.7,
      address: "Calle 10 Este y Avenida A, Casco Viejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-rana-casco",
      name: "La Rana Dorada — Casco Viejo",
      zone: "Casco Viejo",
      avgPrice: 18,
      vibes: ["chill", "cerveza", "pizza", "casual"],
      tags: ["cerveza", "pizza", "vegano", "casual", "grupos"],
      availableSlots: ["19:00", "20:00", "20:30", "21:30"],
      rating: 4.6,
      address: "Calle 11 Oeste y Avenida B, Casco Viejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-cevicheria-puerto",
      name: "Cevichería del Puerto",
      zone: "Casco Viejo",
      avgPrice: 16,
      vibes: ["casual", "terraza", "chill"],
      tags: ["mariscos", "ceviche", "terraza", "economico"],
      availableSlots: ["19:00", "20:00", "21:00"],
      rating: 4.8,
      address: "Cinta Costera, entrada Casco Viejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-casacasco-lounge",
      name: "CasaCasco Terraza & Lounge",
      zone: "Casco Viejo",
      avgPrice: 30,
      vibes: ["rooftop", "cocteles", "tapas", "terraza"],
      tags: ["rooftop", "terraza", "cocteles", "sushi", "musica"],
      availableSlots: ["20:00", "21:00", "22:00"],
      rating: 4.6,
      address: "Plaza Herrera, Calle 10 Oeste, Casco Viejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-selina-rooftop",
      name: "Selina Rooftop — Casco Viejo",
      zone: "Casco Viejo",
      avgPrice: 20,
      vibes: ["rooftop", "chill", "cocteles", "casual"],
      tags: ["rooftop", "terraza", "cocteles", "vegano", "musica"],
      availableSlots: ["19:30", "20:00", "21:00", "21:30"],
      rating: 4.5,
      address: "Calle 12 Este, Casco Viejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-rana-sf",
      name: "La Rana Dorada — San Francisco",
      zone: "San Francisco",
      avgPrice: 18,
      vibes: ["chill", "cerveza", "pizza", "casual"],
      tags: ["cerveza", "pizza", "vegano", "casual", "grupos"],
      availableSlots: ["19:00", "20:00", "20:30", "21:30"],
      rating: 4.6,
      address: "Calle 74 Este, San Francisco, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-esa-flaca-rica",
      name: "Esa Flaca Rica — San Francisco",
      zone: "San Francisco",
      avgPrice: 17,
      vibes: ["casual", "cerveza", "chill"],
      tags: ["carnes", "burgers", "cerveza", "casual", "grupos"],
      availableSlots: ["19:30", "20:00", "20:30", "21:00"],
      rating: 4.6,
      address: "Calle 73 Este, San Francisco, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-athens-sf",
      name: "Athens Pizza & Terraza",
      zone: "San Francisco",
      avgPrice: 20,
      vibes: ["pizza", "terraza", "casual", "chill"],
      tags: ["pizza", "terraza", "vegano", "grupos", "casual"],
      availableSlots: ["19:30", "20:00", "21:00"],
      rating: 4.5,
      address: "Calle 72 Este, San Francisco, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-tapas-sf",
      name: "Mercado 74 Tapas & Bar",
      zone: "San Francisco",
      avgPrice: 23,
      vibes: ["tapas", "cocteles", "chill", "terraza"],
      tags: ["tapas", "cocteles", "terraza", "grupos"],
      availableSlots: ["19:30", "20:00", "20:30", "21:00"],
      rating: 4.6,
      address: "Calle 74 Este, Plaza San Francisco, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-armonica-cangrejo",
      name: "Armónica Café & Cervecería",
      zone: "El Cangrejo",
      avgPrice: 18,
      vibes: ["chill", "cerveza", "casual"],
      tags: ["cerveza", "vegano", "musica", "casual", "grupos"],
      availableSlots: ["19:30", "20:00", "20:30", "21:30"],
      rating: 4.6,
      address: "Calle D, El Cangrejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-trapiche-cangrejo",
      name: "El Trapiche — Vía Argentina",
      zone: "El Cangrejo",
      avgPrice: 19,
      vibes: ["casual", "chill"],
      tags: ["tipico", "carnes", "grupos", "centrico"],
      availableSlots: ["19:00", "20:00", "21:00"],
      rating: 4.6,
      address: "Vía Argentina, El Cangrejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-central-cevicheria",
      name: "Central Cevichería — El Cangrejo",
      zone: "El Cangrejo",
      avgPrice: 21,
      vibes: ["casual", "cerveza", "terraza"],
      tags: ["mariscos", "ceviche", "cerveza", "terraza"],
      availableSlots: ["19:30", "20:00", "21:00"],
      rating: 4.5,
      address: "Vía Argentina y Calle José Martí, El Cangrejo, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-nomada-cde",
      name: "Nómada Sky Lounge",
      zone: "Costa del Este",
      avgPrice: 36,
      vibes: ["rooftop", "cocteles", "terraza"],
      tags: ["rooftop", "terraza", "cocteles", "sushi", "mariscos", "premium"],
      availableSlots: ["20:00", "21:00", "22:00"],
      rating: 4.8,
      address: "Town Center, Costa del Este, Panamá",
      source: "local",
    },
  },
  {
    cityGroup: "panama",
    venue: {
      id: "pa-legitima-cde",
      name: "Cervecería Legítima — Costa del Este",
      zone: "Costa del Este",
      avgPrice: 25,
      vibes: ["cerveza", "pizza", "chill", "terraza"],
      tags: ["cerveza", "pizza", "terraza", "grupos"],
      availableSlots: ["19:30", "20:00", "21:00"],
      rating: 4.6,
      address: "Avenida Centenario, Costa del Este, Panamá",
      source: "local",
    },
  },

  // --- Ciudad de México (5 lugares reales curados para pruebas MX) ---
  {
    cityGroup: "cdmx",
    venue: {
      id: "mx-supra-roma",
      name: "Supra Roma Rooftop",
      zone: "Roma Norte",
      avgPrice: 28,
      vibes: ["rooftop", "cocteles", "chill", "tapas"],
      tags: ["rooftop", "terraza", "cocteles", "tapas", "musica"],
      availableSlots: ["19:30", "20:00", "21:00"],
      rating: 4.7,
      address: "Álvaro Obregón 151, Roma Norte, CDMX",
      source: "local",
    },
  },
  {
    cityGroup: "cdmx",
    venue: {
      id: "mx-dr-pizza",
      name: "Dr. Pizza — Roma Norte",
      zone: "Roma Norte",
      avgPrice: 18,
      vibes: ["pizza", "cerveza", "casual", "chill"],
      tags: ["pizza", "cerveza", "vegano", "casual", "grupos"],
      availableSlots: ["19:30", "20:00", "20:30", "21:30"],
      rating: 4.7,
      address: "Lucerna 70 / Roma Norte, CDMX",
      source: "local",
    },
  },
  {
    cityGroup: "cdmx",
    venue: {
      id: "mx-contramar",
      name: "Contramar",
      zone: "Roma Norte",
      avgPrice: 35,
      vibes: ["terraza", "cocteles", "casual"],
      tags: ["mariscos", "ceviche", "terraza", "grupos"],
      availableSlots: ["19:00", "20:00", "21:00"],
      rating: 4.8,
      address: "Durango 200, Roma Norte, CDMX",
      source: "local",
    },
  },
  {
    cityGroup: "cdmx",
    venue: {
      id: "mx-baltra-condesa",
      name: "Baltra Bar",
      zone: "Condesa",
      avgPrice: 24,
      vibes: ["cocteles", "chill", "casual"],
      tags: ["cocteles", "chill", "musica"],
      availableSlots: ["20:00", "20:30", "21:30"],
      rating: 4.7,
      address: "Iztaccíhuatl 36D, Hipódromo Condesa, CDMX",
      source: "local",
    },
  },
  {
    cityGroup: "cdmx",
    venue: {
      id: "mx-el-parnita",
      name: "El Parnita",
      zone: "Roma Norte",
      avgPrice: 17,
      vibes: ["casual", "cerveza", "tapas"],
      tags: ["tacos", "cerveza", "carnes", "grupos"],
      availableSlots: ["19:00", "20:00", "21:00"],
      rating: 4.6,
      address: "Yucatán 84, Roma Norte, CDMX",
      source: "local",
    },
  },
];

export const CURATED_VENUES: VenueCandidate[] = CATALOG_ENTRIES.map(
  (entry) => entry.venue
);

function normalize(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function detectCityGroup(city: string): "panama" | "cdmx" | null {
  const norm = normalize(city);
  if (
    norm.includes("cdmx") ||
    norm.includes("mexico") ||
    norm === "df" ||
    norm.includes("distrito federal")
  ) {
    return "cdmx";
  }
  if (norm.includes("panam") || norm === "pty") {
    return "panama";
  }
  return null;
}

export class LocalCatalogVenueProvider implements VenueProvider {
  readonly name = "local-catalog";

  async searchVenues(query: VenueSearchQuery): Promise<VenueCandidate[]> {
    const group = detectCityGroup(query.city) ?? "panama";
    const cityVenues = CATALOG_ENTRIES.filter((entry) => entry.cityGroup === group).map(
      (entry) => structuredClone(entry.venue)
    );

    let filtered = cityVenues;

    if (query.zones?.length) {
      const targetZones = query.zones.map(normalize);
      const byZone = filtered.filter((v) => targetZones.includes(normalize(v.zone)));
      if (byZone.length > 0) filtered = byZone;
    }

    if (query.vibes?.length) {
      const targetVibes = query.vibes.map(normalize);
      const byVibe = filtered.filter((v) =>
        [...v.vibes, ...v.tags].some((t) => targetVibes.includes(normalize(t)))
      );
      if (byVibe.length > 0) filtered = byVibe;
    }

    if (typeof query.maxBudget === "number" && query.maxBudget > 0) {
      const byBudget = filtered.filter((v) => v.avgPrice <= query.maxBudget!);
      if (byBudget.length > 0) filtered = byBudget;
    }

    return filtered;
  }
}
