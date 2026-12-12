import { describe, expect, it } from "vitest";
import { collectPayments, markPaid, remindUnpaid } from "@/lib/agents/cobrador";
import type { AgentLanguage } from "@/lib/agents/gemini";
import { MockPaymentProvider } from "@/lib/providers/payment/mock-payment";
import type { RoomState } from "@/lib/types";

const OFFLINE_LANG: AgentLanguage = {
  generate: async () => undefined,
};

function makeCollectingRoom(): RoomState {
  const now = new Date().toISOString();
  return {
    id: "room-pay-1",
    title: "Test Parkin",
    city: "Ciudad de Panamá",
    currency: "USD",
    targetDate: "Hoy",
    phase: "RESERVING",
    quorumThreshold: 0.7,
    participants: [
      {
        id: "p_org",
        name: "Eli",
        isOrganizer: true,
        nudgeCount: 0,
        preferences: { zones: [], vibes: [], timeSlots: [], vetoes: [], responded: true },
      },
      {
        id: "p_1",
        name: "Ana",
        isOrganizer: false,
        nudgeCount: 0,
        preferences: { zones: [], vibes: [], timeSlots: [], vetoes: [], responded: true },
      },
      {
        id: "p_2",
        name: "Luis",
        isOrganizer: false,
        nudgeCount: 0,
        preferences: { zones: [], vibes: [], timeSlots: [], vetoes: [], responded: true },
      },
    ],
    messages: [],
    rankedVenues: [],
    agentLogs: [],
    createdAt: now,
    updatedAt: now,
  };
}

describe("cobrador payment lifecycle", () => {
  it("splits cents accurately in EQUAL mode, validates CUSTOM sum, and locks after first payment", async () => {
    const room = makeCollectingRoom();
    const provider = new MockPaymentProvider();

    await collectPayments(
      room,
      { subtotal: 100, tipPercent: 0, splitMode: "EQUAL" },
      provider,
      OFFLINE_LANG
    );

    expect(room.phase).toBe("COLLECTING");
    expect(room.paymentPlan?.total).toBe(100);
    // 100 / 3 = 33.34 + 33.33 + 33.33
    expect(room.paymentPlan?.items.map((i) => i.amount)).toEqual([33.34, 33.33, 33.33]);

    // Rejects mismatched custom amounts
    await expect(
      collectPayments(
        room,
        {
          subtotal: 100,
          tipPercent: 10,
          splitMode: "CUSTOM",
          customAmounts: { p_org: 30, p_1: 30, p_2: 30 },
        },
        provider,
        OFFLINE_LANG
      )
    ).rejects.toThrow("Los montos personalizados deben cubrir el total con propina.");

    // Accepts exact custom amounts
    await collectPayments(
      room,
      {
        subtotal: 100,
        tipPercent: 10,
        splitMode: "CUSTOM",
        customAmounts: { p_org: 50, p_1: 30, p_2: 30 },
      },
      provider,
      OFFLINE_LANG
    );
    expect(room.paymentPlan?.total).toBe(110);

    // Mark first payment -> locks split and nudges only unpaid
    markPaid(room, "p_org");
    await expect(
      collectPayments(
        room,
        { subtotal: 90, tipPercent: 0, splitMode: "EQUAL" },
        provider,
        OFFLINE_LANG
      )
    ).rejects.toThrow("La división queda fija después del primer pago.");

    remindUnpaid(room, false);
    expect(room.paymentPlan?.items.find((i) => i.participantId === "p_org")?.reminderCount).toBe(0);
    expect(room.paymentPlan?.items.find((i) => i.participantId === "p_1")?.reminderCount).toBe(1);

    markPaid(room, "p_1");
    markPaid(room, "p_2");
    expect(room.phase).toBe("DONE");
  });
});
