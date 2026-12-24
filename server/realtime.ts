import { randomUUID } from "crypto";
import type { Server } from "http";
import { WebSocketServer, type WebSocket } from "ws";
import { findProjectById, findUserById } from "./store";

interface Ticket {
  userId: string;
  expiresAt: number;
}

interface ClientState {
  userId: string;
  projectIds: Set<string>;
  alive: boolean;
}

const tickets = new Map<string, Ticket>();
const clients = new Map<WebSocket, ClientState>();
const rooms = new Map<string, Set<WebSocket>>();
let wss: WebSocketServer | null = null;
let heartbeat: NodeJS.Timeout | null = null;

export function issueWsTicket(userId: string): string {
  const now = Date.now();
  for (const [key, ticket] of tickets) {
    if (ticket.expiresAt < now) tickets.delete(key);
  }
  const token = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
  tickets.set(token, { userId, expiresAt: now + 90_000 });
  return token;
}

function canAccessProject(userId: string, projectId: string): boolean {
  const project = findProjectById(projectId);
  if (!project) return false;
  if (project.userId === userId) return true;
  return Boolean(findUserById(userId)?.isAdmin);
}

export function broadcastProject(projectId: string, payload: Record<string, unknown>): void {
  const room = rooms.get(projectId);
  if (!room) return;
  const data = JSON.stringify({ ...payload, projectId });
  for (const socket of room) {
    if (socket.readyState === socket.OPEN) {
      try {
        socket.send(data);
      } catch {
        /* ignore broken sockets */
      }
    }
  }
}

export function broadcastAll(payload: Record<string, unknown>): void {
  const data = JSON.stringify(payload);
  for (const socket of clients.keys()) {
    if (socket.readyState === socket.OPEN) {
      try {
        socket.send(data);
      } catch {
        /* ignore */
      }
    }
  }
}

function send(socket: WebSocket, payload: Record<string, unknown>): void {
  if (socket.readyState === socket.OPEN) {
    try {
      socket.send(JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }
}

function handleMessage(socket: WebSocket, state: ClientState, raw: string): void {
  let message: any;
  try {
    message = JSON.parse(raw);
  } catch {
    return;
  }
  if (!message || typeof message.type !== "string") return;
  if (message.type === "subscribe" && typeof message.projectId === "string") {
    const projectId = message.projectId;
    if (!canAccessProject(state.userId, projectId)) {
      send(socket, { type: "error", error: "You do not have access to this project." });
      return;
    }
    state.projectIds.add(projectId);
    let room = rooms.get(projectId);
    if (!room) {
      room = new Set();
      rooms.set(projectId, room);
    }
    room.add(socket);
    send(socket, { type: "subscribed", projectId });
  } else if (message.type === "unsubscribe" && typeof message.projectId === "string") {
    state.projectIds.delete(message.projectId);
    rooms.get(message.projectId)?.delete(socket);
  } else if (message.type === "ping") {
    send(socket, { type: "pong" });
  }
}

export function attachRealtime(server: Server): void {
  wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  server.on("upgrade", (req, socket, head) => {
    let url: URL;
    try {
      url = new URL(req.url || "/", "http://localhost");
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }
    const ticketKey = url.searchParams.get("ticket") || "";
    const ticket = tickets.get(ticketKey);
    tickets.delete(ticketKey);
    if (!ticket || ticket.expiresAt < Date.now() || !findUserById(ticket.userId)) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss!.handleUpgrade(req, socket, head, (ws) => {
      wss!.emit("connection", ws, req, ticket.userId);
    });
  });

  wss.on("connection", (socket: WebSocket, _req: import("http").IncomingMessage, userId: string) => {
    const state: ClientState = { userId, projectIds: new Set(), alive: true };
    clients.set(socket, state);
    send(socket, { type: "welcome" });

    socket.on("pong", () => {
      state.alive = true;
    });
    socket.on("message", (data) => {
      handleMessage(socket, state, data.toString());
    });
    socket.on("close", () => {
      clients.delete(socket);
      for (const projectId of state.projectIds) {
        const room = rooms.get(projectId);
        room?.delete(socket);
        if (room && room.size === 0) rooms.delete(projectId);
      }
    });
    socket.on("error", () => {
      try {
        socket.terminate();
      } catch {
        /* ignore */
      }
    });
  });

  heartbeat = setInterval(() => {
    for (const [socket, state] of clients) {
      if (!state.alive) {
        try {
          socket.terminate();
        } catch {
          /* ignore */
        }
        continue;
      }
      state.alive = false;
      try {
        socket.ping();
      } catch {
        /* ignore */
      }
    }
  }, 25_000);
  heartbeat.unref?.();
}

export function closeRealtime(): void {
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
  for (const socket of clients.keys()) {
    try {
      socket.terminate();
    } catch {
      /* ignore */
    }
  }
  clients.clear();
  rooms.clear();
  tickets.clear();
  wss?.close();
  wss = null;
}

export function realtimeStats() {
  return { connections: clients.size, rooms: rooms.size };
}
