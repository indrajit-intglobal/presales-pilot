import { useState, useEffect, useCallback, useRef } from 'react';

export interface WebSocketMessage {
    id: string;
    type: string;
    title: string;
    message: string;
    metadata?: Record<string, any>;
    read: boolean;
    created_at: string;
}

interface UseWebSocketOptions {
    url: string;
    onMessage?: (message: WebSocketMessage) => void;
    onOpen?: () => void;
    onClose?: () => void;
    onError?: (error: Event) => void;
    reconnectInterval?: number;
    maxReconnectAttempts?: number;
}

export function useWebSocket({
    url,
    onMessage,
    onOpen,
    onClose,
    onError,
    reconnectInterval = 3000,
    maxReconnectAttempts = 10,
}: UseWebSocketOptions) {
    const [isConnected, setIsConnected] = useState(false);
    const [reconnectAttempt, setReconnectAttempt] = useState(0);
    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
    const shouldReconnect = useRef(true);

    const connect = useCallback(() => {
        // Don't attempt connection if no URL provided
        if (!url || url.trim() === '') {
            console.log('[WebSocket] No URL provided, skipping connection');
            return;
        }

        if (wsRef.current?.readyState === WebSocket.OPEN) {
            console.log('[WebSocket] Already connected');
            return;
        }

        console.log('[WebSocket] Connecting to:', url);
        const ws = new WebSocket(url);

        ws.onopen = () => {
            console.log('[WebSocket] Connected');
            setIsConnected(true);
            setReconnectAttempt(0);
            onOpen?.();
        };

        ws.onmessage = (event) => {
            try {
                // Handle ping/pong keep-alive
                if (event.data === 'ping') {
                    ws.send('pong');
                    return;
                }
                if (event.data === 'pong') {
                    return;
                }

                // Parse JSON notification message
                const message: WebSocketMessage = JSON.parse(event.data);
                console.log('[WebSocket] Received message:', message);
                onMessage?.(message);
            } catch (error) {
                console.error('[WebSocket] Error parsing message:', error);
            }
        };

        ws.onerror = (error) => {
            console.error('[WebSocket] Error:', error);
            onError?.(error);
        };

        ws.onclose = () => {
            console.log('[WebSocket] Disconnected');
            setIsConnected(false);
            wsRef.current = null;
            onClose?.();

            // Attempt to reconnect with exponential backoff
            if (shouldReconnect.current && reconnectAttempt < maxReconnectAttempts && url && url.trim() !== '') {
                const delay = Math.min(
                    reconnectInterval * Math.pow(2, reconnectAttempt),
                    30000 // Max 30 seconds
                );
                console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${reconnectAttempt + 1}/${maxReconnectAttempts})`);

                reconnectTimeoutRef.current = setTimeout(() => {
                    setReconnectAttempt((prev) => prev + 1);
                    connect();
                }, delay);
            }
        };

        wsRef.current = ws;
    }, [url, onMessage, onOpen, onClose, onError, reconnectAttempt, reconnectInterval, maxReconnectAttempts]);

    const disconnect = useCallback(() => {
        console.log('[WebSocket] Disconnecting...');
        shouldReconnect.current = false;

        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
        }

        if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
        }

        setIsConnected(false);
    }, []);

    const sendMessage = useCallback((message: any) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(typeof message === 'string' ? message : JSON.stringify(message));
            return true;
        }
        console.warn('[WebSocket] Cannot send message - not connected');
        return false;
    }, []);

    // Connect on mount - only if URL is provided
    useEffect(() => {
        if (!url || url.trim() === '') {
            console.log('[WebSocket] No URL provided, not connecting');
            return;
        }

        shouldReconnect.current = true;
        connect();

        // Cleanup on unmount
        return () => {
            disconnect();
        };
    }, [url]); // Only reconnect if URL changes

    return {
        isConnected,
        sendMessage,
        disconnect,
        reconnect: connect,
    };
}
