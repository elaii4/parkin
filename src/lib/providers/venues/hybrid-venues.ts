import { normalizeText } from "../../text";
import type { VenueCandidate } from "../../types";
import type { VenueProvider, VenueSearchQuery } from "../interfaces";
import { GooglePlacesVenueProvider } from "./google-places";
import {
  detectCityGroup,
  LocalCatalogVenueProvider,
} from "./local-catalog";

function normalizeName(name: string): string {
  return normalizeText(name).replace(/[^a-z0-9]+/g, " ");
}

/**
 * Proveedor híbrido de lugares:
 *   1. Para ciudades con catálogo local curado (Panamá / CDMX), carga todo el
 *      catálogo de esa ciudad para que `scoring.ts` evalúe pesos y vetos sin
 *      pre-descartar alternativas.
 *   2. Si GOOGLE_PLACES_API_KEY está configurada, consulta Places usando zona/vibe.
 *      Para ciudades sin catálogo curado, prioriza Places puro sin mezclar Panamá.
 *   3. Si Places falla o está apagada, hace fallback al catálogo local sin romper.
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
    const cityGroup = detectCityGroup(query.city);
    const localVenues = await this.localProvider.searchVenues({ city: query.city });
    if (!this.placesProvider) {
      return localVenues;
    }

    try {
      const externalVenues = await this.placesProvider.searchVenues(query);
      if (!externalVenues.length) {
        return localVenues;
      }

      if (!cityGroup) {
        return externalVenues;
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
