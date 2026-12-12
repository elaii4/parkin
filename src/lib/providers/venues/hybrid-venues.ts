import type { VenueCandidate } from "../../types";
import type { VenueProvider, VenueSearchQuery } from "../interfaces";
import { GooglePlacesVenueProvider } from "./google-places";
import { LocalCatalogVenueProvider } from "./local-catalog";

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ");
}

/**
 * Proveedor híbrido de lugares:
 *   1. Siempre consulta el catálogo local curado (tags de vetos, precios y horarios confiables).
 *   2. Si GOOGLE_PLACES_API_KEY está configurada, enriquece los resultados con Places API.
 *   3. Si Places falla, hace timeout o está apagada, devuelve el catálogo local sin romper el flujo.
 */
export class HybridVenueProvider implements VenueProvider {
  readonly name = "hybrid-venues";

  constructor(
    private readonly localProvider: VenueProvider = new LocalCatalogVenueProvider(),
    private readonly placesProvider: VenueProvider | null = null
  ) {}

  get hasExternalProvider(): boolean {
    return this.placesProvider !== null;
  }

  async searchVenues(query: VenueSearchQuery): Promise<VenueCandidate[]> {
    const localVenues = await this.localProvider.searchVenues(query);
    if (!this.placesProvider) {
      return localVenues;
    }

    try {
      const externalVenues = await this.placesProvider.searchVenues(query);
      if (!externalVenues.length) {
        return localVenues;
      }

      const seen = new Set(localVenues.map((v) => normalizeName(v.name)));
      const merged = [...localVenues];
      for (const candidate of externalVenues) {
        const key = normalizeName(candidate.name);
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(candidate);
        }
      }
      return merged;
    } catch (err) {
      console.warn(
        "[HybridVenueProvider] Fallback automático al catálogo local:",
        err instanceof Error ? err.message : err
      );
      return localVenues;
    }
  }
}

export function createVenueProvider(
  env: NodeJS.ProcessEnv = process.env
): HybridVenueProvider {
  const apiKey = env.GOOGLE_PLACES_API_KEY?.trim();
  const placesProvider = apiKey ? new GooglePlacesVenueProvider(apiKey) : null;
  return new HybridVenueProvider(new LocalCatalogVenueProvider(), placesProvider);
}
