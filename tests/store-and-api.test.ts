import { describe, expect, it, vi } from "vitest";
import { POST as createRoomRoute } from "@/app/api/rooms/route";
import { GET as getRoomRoute } from "@/app/api/rooms/[id]/route";
import { POST as actionsRoute } from "@/app/api/rooms/[id]/actions/route";
import { POST as messagesRoute } from "@/app/api/rooms/[id]/messages/route";
import { GET as healthRoute } from "@/app/api/health/route";
import { MemoryRoomStore } from "@/lib/store/memory-store";
import {
  RedisRoomStore,
  ResilientRoomStore,
} from "@/lib/store/room-store";
import type { RoomState } from "@/lib/types";

function makeSampleRoom(id: string): RoomState {
  const now = new Date().toISOString();
  return {
    id,
    title: "Test Room",
    city: "Ciudad de Panamá",
    currency: "USD",
    targetDate: "Hoy",
    phase: "POLLING",
    quorumThreshold: 0.7,
    participants: [
      {
        id: "p_org",
        name: "Eli",
        isOrganizer: true,
        nudgeCount: 0,
        preferences: { zones: [], vibes: [], timeSlots: [], vetoes: [], responded: false },
      },
    ],
    messages: [],
    rankedVenues: [],
    agentLogs: [],
    createdAt: now,
    updatedAt: now,
  };
}

describe("MemoryRoomStore & ResilientRoomStore", () => {
  it("expires rooms after TTL in MemoryRoomStore", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-12T12:00:00Z"));
      const store = new MemoryRoomStore(true, 1000);
      await store.create(makeSampleRoom("r-ttl"));
      expect(await store.get("r-ttl")).not.toBeNull();

      vi.setSystemTime(new Date("2026-12-12T12:00:02Z"));
      expect(await store.get("r-ttl")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reconciles fallback writes back to Redis once transport recovers", async () => {
    let redisOnline = true;
    const redisData = new Map<string, string>();

    const mockFetch: typeof fetch = async (_url, init) => {
      if (!redisOnline) {
        throw new Error("Network down");
      }
      const args = JSON.parse(String(init?.body)) as Array<string | number>;
      const cmd = String(args[0]).toUpperCase();
      if (cmd === "PING") {
        return new Response(JSON.stringify({ result: "PONG" }), { status: 200 });
      }
      if (cmd === "GET") {
        return new Response(
          JSON.stringify({ result: redisData.get(String(args[1])) ?? null }),
          { status: 200 }
        );
      }
      if (cmd === "SET") {
        const key = String(args[1]);
        const val = String(args[2]);
        const hasNx = args.includes("NX");
        if (hasNx && redisData.has(key)) {
          return new Response(JSON.stringify({ result: null }), { status: 200 });
        }
        redisData.set(key, val);
        return new Response(JSON.stringify({ result: "OK" }), { status: 200 });
      }
      if (cmd === "EVAL") {
        redisData.delete(String(args[3]));
        return new Response(JSON.stringify({ result: 1 }), { status: 200 });
      }
      return new Response(JSON.stringify({ result: null }), { status: 200 });
    };

    const primary = new RedisRoomStore({
      url: "https://redis.example.com",
      token: "test-token",
      fetchImpl: mockFetch,
    });
    const store = new ResilientRoomStore(primary, new MemoryRoomStore(true));

    await store.create(makeSampleRoom("sync-1"));

    // Redis goes down; mutation lands in fallback memory store
    redisOnline = false;
    const updatedOffline = await store.update("sync-1", (r) => ({
      ...r,
      title: "Updated During Outage",
      updatedAt: new Date(Date.now() + 5000).toISOString(),
    }));
    expect(updatedOffline.title).toBe("Updated During Outage");
    expect(store.getDiagnostics().fallbackActive).toBe(true);

    // Redis comes back; read reconciles the newer fallback write into Redis
    redisOnline = true;
    const recovered = await store.get("sync-1");
    expect(recovered?.title).toBe("Updated During Outage");
    expect(JSON.parse(redisData.get("parkin:room:sync-1")!).title).toBe(
      "Updated During Outage"
    );
  });
});

describe("REST API end-to-end flow", () => {
  it("runs POLLING -> PLANNING -> RESERVING/COLLECTING -> DONE and enforces validations", async () => {
    const createRes = await createRoomRoute(
      new Request("http://localhost/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Viernes de Parkin",
          city: "Ciudad de Panamá",
          currency: "USD",
          targetDate: "2026-12-12",
          organizerName: "Eli",
          guestNames: ["Ana", "Luis"],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as RoomState;
    expect(created.phase).toBe("POLLING");
    expect(created.agentLogs[0].title).toBe("Sala creada");

    // Invalid room id rejected with 400
    const badIdRes = await getRoomRoute(new Request("http://localhost/api/rooms/bad!id"), {
      params: Promise.resolve({ id: "bad!id" }),
    });
    expect(badIdRes.status).toBe(400);

    // Organizer sends preference message
    const msgRes = await messagesRoute(
      new Request(`http://localhost/api/rooms/${created.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: "p_org",
          senderName: "Eli",
          content: "Hasta $25 en Casco Viejo, rooftop chill a las 8pm. Cero mariscos!",
        }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(msgRes.status).toBe(200);
    const afterMsg = (await msgRes.json()) as RoomState;
    expect(afterMsg.participants[0].preferences.responded).toBe(true);
    expect(afterMsg.participants[0].preferences.vetoes).toContain("mariscos");

    // Simulate remaining replies -> auto-transitions to PLANNING
    const simRes = await actionsRoute(
      new Request(`http://localhost/api/rooms/${created.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "SIMULATE_REPLIES" }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(simRes.status).toBe(200);
    const planned = (await simRes.json()) as RoomState;
    expect(planned.phase).toBe("PLANNING");
    const topEligible = planned.rankedVenues.find((v) => v.disqualifiedBy.length === 0)!;
    expect(topEligible).toBeDefined();

    // Joining after POLLING closes returns 400
    const lateJoinRes = await actionsRoute(
      new Request(`http://localhost/api/rooms/${created.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "JOIN_GUEST", name: "Tardío" }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(lateJoinRes.status).toBe(400);

    // Confirm venue -> moves to COLLECTING with booking + payment plan
    const confirmRes = await actionsRoute(
      new Request(`http://localhost/api/rooms/${created.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "CONFIRM_VENUE", venueId: topEligible.venue.id }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(confirmRes.status).toBe(200);
    const collecting = (await confirmRes.json()) as RoomState;
    expect(collecting.phase).toBe("COLLECTING");
    expect(collecting.booking?.confirmationCode).toMatch(/^PK-\d{4}$/);
    expect(collecting.paymentPlan?.items).toHaveLength(3);

    // Pay all participants -> DONE
    let latest = collecting;
    for (const item of collecting.paymentPlan!.items) {
      const paidRes = await actionsRoute(
        new Request(`http://localhost/api/rooms/${created.id}/actions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "MARK_PAID", participantId: item.participantId }),
        }),
        { params: Promise.resolve({ id: created.id }) }
      );
      expect(paidRes.status).toBe(200);
      latest = (await paidRes.json()) as RoomState;
    }
    expect(latest.phase).toBe("DONE");

    const healthRes = await healthRoute();
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; geminiModel: string };
    expect(health.ok).toBe(true);
    expect(health.geminiModel).toBeTruthy();
  });
});
