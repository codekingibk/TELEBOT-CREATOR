import { api, wsUrl } from "./api";

export interface SocketEvent {
  type: string;
  projectId?: string;
  [key: string]: any;
}

/**
 * Opens an authenticated WebSocket and subscribes to one project room.
 * Tickets are one-time and short-lived; reconnects fetch a fresh ticket.
 * Returns an unsubscribe function that closes the socket.
 */
export function connectProjectSocket(
  projectId: string,
  onEvent: (event: SocketEvent) => void,
  onConnectionChange?: (connected: boolean) => void
): () => void {
  let socket: WebSocket | null = null;
  let closed = false;
  let attempt = 0;
  let retryTimer: number | undefined;
  let ticketRequest = 0;

  const scheduleReconnect = () => {
    if (closed) return;
    attempt += 1;
    const delay = Math.min(8000, 700 * attempt);
    retryTimer = window.setTimeout(() => void open(), delay);
  };

  const open = async () => {
    if (closed) return;
    const requestId = ++ticketRequest;
    try {
      const { ticket } = await api<{ ticket: string }>("/ws-ticket", { method: "POST" });
      if (closed || requestId !== ticketRequest) return;
      const ws = new WebSocket(`${wsUrl()}?ticket=${encodeURIComponent(ticket)}`);
      socket = ws;
      ws.onopen = () => {
        attempt = 0;
        onConnectionChange?.(true);
        ws.send(JSON.stringify({ type: "subscribe", projectId }));
      };
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as SocketEvent;
          if (data && typeof data.type === "string") onEvent(data);
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onclose = () => {
        onConnectionChange?.(false);
        if (socket === ws) socket = null;
        scheduleReconnect();
      };
      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      };
    } catch {
      onConnectionChange?.(false);
      scheduleReconnect();
    }
  };

  void open();

  return () => {
    closed = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    try {
      socket?.close();
    } catch {
      /* ignore */
    }
    socket = null;
  };
}
