import { useCallback, useEffect, useRef, useState } from 'react';

export type WsIncoming =
  | { type: 'connected'; userId: number }
  | { type: 'online'; userIds: number[] }
  | { type: 'disconnect'; userId: number }
  | { type: 'message'; message: unknown; channelId?: string; dm?: boolean }
  | { type: 'typing'; userId: number; username: string; channelId?: string | null; toUserId?: number | null }
  | { type: 'pong'; t: number }
  | { type: 'heartbeat'; t: number }
  | { type: 'error'; code?: string }
  | Record<string, unknown>;

function wsUrl() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function useWintozoSocket(enabled: boolean, onMessage: (msg: WsIncoming) => void) {
  const [onlineIds, setOnlineIds] = useState<number[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const attemptRef = useRef(0);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const connect = useCallback(() => {
    if (!enabled) return;
    const ws = new WebSocket(wsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      attemptRef.current = 0;
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as WsIncoming;
        if (data.type === 'online' && 'userIds' in data && Array.isArray(data.userIds)) {
          setOnlineIds(data.userIds as number[]);
        }
        onMessageRef.current(data);
      } catch {
        /* ignore */
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
      const delay = Math.min(30000, 800 * Math.pow(2, attemptRef.current++));
      setTimeout(() => {
        if (enabled) connect();
      }, delay);
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }
    connect();
    const id = window.setInterval(() => {
      const w = wsRef.current;
      if (w?.readyState === WebSocket.OPEN) {
        w.send(JSON.stringify({ type: 'heartbeat' }));
      }
    }, 20000);
    return () => {
      clearInterval(id);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled, connect]);

  const send = useCallback((payload: Record<string, unknown>) => {
    const w = wsRef.current;
    if (w?.readyState === WebSocket.OPEN) {
      w.send(JSON.stringify(payload));
    }
  }, []);

  return { onlineIds, send };
}
