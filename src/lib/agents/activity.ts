import { randomUUID } from "node:crypto";
import type { AgentRole, RoomState } from "../types";

export function recordEvent(room: RoomState, agent: AgentRole, title: string, detail: string) {
  const timestamp = new Date().toISOString();
  room.agentLogs.push({ id: randomUUID(), agent, phase: room.phase, title, detail, timestamp });
  room.updatedAt = timestamp;
}

export function announce(room: RoomState, agent: AgentRole, content: string) {
  const role = agent.toLowerCase();
  room.messages.push({
    id: randomUUID(),
    senderId: `agent-${role}`,
    senderName: role[0].toUpperCase() + role.slice(1),
    senderType: "AGENT",
    agentRole: agent,
    content,
    timestamp: new Date().toISOString(),
  });
}
