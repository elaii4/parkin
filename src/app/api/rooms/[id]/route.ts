import { NextResponse } from "next/server";
import { assertValidRoomId, handleApiError } from "@/lib/server/http-errors";
import { getParkinRuntime } from "@/lib/server/parkin-runtime";
import { RoomNotFoundError } from "@/lib/store/room-store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = assertValidRoomId(rawId);
    const { store, orchestrator } = getParkinRuntime();
    const room = await store.get(id);
    if (!room) {
      throw new RoomNotFoundError(id);
    }

    const withReminders = orchestrator.runReminders(room);
    const changed =
      withReminders.updatedAt !== room.updatedAt ||
      withReminders.messages.length !== room.messages.length ||
      withReminders.agentLogs.length !== room.agentLogs.length;

    if (!changed) {
      return NextResponse.json(room);
    }

    const synced = await store.update(id, (current) => orchestrator.runReminders(current));
    return NextResponse.json(synced);
  } catch (err) {
    return handleApiError(err);
  }
}
