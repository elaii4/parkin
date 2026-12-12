import { afterEach, describe, expect, it, vi } from "vitest";
import { buildIcsCalendar, MockBookingProvider } from "@/lib/providers/booking/mock-booking";
import type { VenueProvider } from "@/lib/providers/interfaces";
import { HybridVenueProvider } from "@/lib/providers/venues/hybrid-venues";
import { LocalCatalogVenueProvider } from "@/lib/providers/venues/local-catalog";

describe("booking and hybrid venues", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves UTC-5 today date in .ics even after 19:00 UTC-5", () => {
    // 2026-12-12 22:00 UTC-5 == 2026-12-13T03:00:00Z
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T03:00:00.000Z"));

    const ics = buildIcsCalendar({
      confirmationCode: "PK-1234",
      roomId: "room-1",
      venueName: "Tantalo, Rooftop",
      address: "Calle 8; Casco Viejo",
      dateTime: "Hoy sábado 20:00",
      partySize: 4,
      organizerName: "Eli",
    });

    // 2026-12-12 20:00 UTC-5 == 20261213T010000Z (not 20261214!)
    expect(ics).toContain("DTSTART:20261213T010000Z");
    expect(ics).toContain("DTEND:20261213T040000Z");
    expect(ics).toContain("SUMMARY:Parkin @ Tantalo\\, Rooftop");
    expect(ics).toContain("LOCATION:Calle 8\\; Casco Viejo");
  });

  it("generates deterministic confirmation codes in MockBookingProvider", async () => {
    const provider = new MockBookingProvider();
    const venue = (await new LocalCatalogVenueProvider().searchVenues({ city: "Panamá" }))[0];
    const req = {
      roomId: "abc123",
      venue,
      dateTime: "2026-12-12 20:00",
      partySize: 4,
      organizerName: "Eli",
    };

    const a = await provider.createBooking(req);
    const b = await provider.createBooking(req);
    expect(a.confirmationCode).toMatch(/^PK-\d{4}$/);
    expect(a.confirmationCode).toBe(b.confirmationCode);
  });

  it("keeps full curated city catalog in HybridVenueProvider and avoids mixing Panama into unsupported cities", async () => {
    const receivedQueries: Array<{ zones?: string[]; vibes?: string[] }> = [];
    const mockExternal: VenueProvider = {
      name: "mock-places",
      async searchVenues(query) {
        receivedQueries.push({ zones: query.zones, vibes: query.vibes });
        return [
          {
            id: "gp-bog-1",
            name: "Andrés D.C.",
            zone: "Zona T",
            avgPrice: 30,
            vibes: ["rooftop"],
            tags: ["carnes"],
            availableSlots: ["20:00"],
            rating: 4.7,
            address: "Bogotá",
            source: "google_places",
          },
        ];
      },
    };

    const hybrid = new HybridVenueProvider(new LocalCatalogVenueProvider(), mockExternal);

    const bogota = await hybrid.searchVenues({
      city: "Bogotá",
      zones: ["Zona T"],
      vibes: ["rooftop"],
    });
    expect(bogota.map((v) => v.name)).toEqual(["Andrés D.C."]);
    expect(receivedQueries[0]).toEqual({ zones: ["Zona T"], vibes: ["rooftop"] });

    const cdmx = await hybrid.searchVenues({
      city: "CDMX",
      zones: ["Roma Norte"],
    });
    // Should include all 5 CDMX curated venues (e.g. Condesa too) + external result
    expect(cdmx.some((v) => v.zone === "Condesa")).toBe(true);
    expect(cdmx.some((v) => v.source === "google_places")).toBe(true);
  });
});
