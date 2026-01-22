import { useCallback, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export interface ChatMessage {
    id: string;
    conversation_id: string;
    sender_id: string;
    sender_name: string;
    sender_role: string;
    content: string;
    message_type: string;
    read_by: string[];
    created_at: string;
}

export interface TypingEvent {
    conversation_id: string;
    user_id: string;
    is_typing: boolean;
}

export interface ReadReceiptEvent {
    message_id: string;
    user_id: string;
}

export interface ChatWebSocketMessage {
    type: 'chat_message' | 'notification';
    data: ChatMessage | TypingEvent | ReadReceiptEvent | { type: string;[key: string]: any };
}

interface UseChatWebSocketOptions {
    onNewMessage?: (message: ChatMessage) => void;
    onTyping?: (event: TypingEvent) => void;
    onReadReceipt?: (event: ReadReceiptEvent) => void;
    onConnected?: () => void;
    onDisconnected?: () => void;
}

export function useChatWebSocket({
    onNewMessage,
    onTyping,
    onReadReceipt,
    onConnected,
    onDisconnected,
}: UseChatWebSocketOptions) {
    const { token } = useAuth();
    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
    const shouldReconnect = useRef(true);
    const reconnectAttempt = useRef(0);
    const maxReconnectAttempts = 10;

    // Use refs for callbacks to avoid stale closures
    const onNewMessageRef = useRef(onNewMessage);
    const onTypingRef = useRef(onTyping);
    const onReadReceiptRef = useRef(onReadReceipt);
    const onConnectedRef = useRef(onConnected);
    const onDisconnectedRef = useRef(onDisconnected);

    // Update refs when callbacks change
    useEffect(() => {
        onNewMessageRef.current = onNewMessage;
        onTypingRef.current = onTyping;
        onReadReceiptRef.current = onReadReceipt;
        onConnectedRef.current = onConnected;
        onDisconnectedRef.current = onDisconnected;
    }, [onNewMessage, onTyping, onReadReceipt, onConnected, onDisconnected]);

    const connect = useCallback(() => {
        if (!token) {
            console.log('[ChatWebSocket] No token, skipping connection');
            return;
        }

        if (wsRef.current?.readyState === WebSocket.OPEN) {
            console.log('[ChatWebSocket] Already connected');
            return;
        }

        const wsUrl = `ws://localhost:8000/ws/${token}`;
        console.log('[ChatWebSocket] Connecting...');

        const ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            console.log('[ChatWebSocket] Connected');
            reconnectAttempt.current = 0;
            onConnectedRef.current?.();
        };

        ws.onmessage = (event) => {
            try {
                // Handle ping/pong
                if (event.data === 'ping') {
                    ws.send('pong');
                    return;
                }
                if (event.data === 'pong') {
                    return;
                }

                const message: ChatWebSocketMessage = JSON.parse(event.data);
                console.log('[ChatWebSocket] Received:', message);

                if (message.type === 'chat_message') {
                    const data = message.data as ChatMessage | { type: string;[key: string]: any };

                    // Check if it's a typing indicator
                    if ('type' in data && data.type === 'typing') {
                        onTypingRef.current?.(data as unknown as TypingEvent);
                        return;
                    }

                    // Check if it's a read receipt
                    if ('type' in data && data.type === 'read_receipt') {
                        onReadReceiptRef.current?.(data as unknown as ReadReceiptEvent);
                        return;
                    }

                    // It's a new message
                    onNewMessageRef.current?.(data as ChatMessage);
                }
            } catch (error) {
                console.error('[ChatWebSocket] Error parsing message:', error);
            }
        };

        ws.onerror = (error) => {
            console.error('[ChatWebSocket] Error:', error);
        };

        ws.onclose = () => {
            console.log('[ChatWebSocket] Disconnected');
            wsRef.current = null;
            onDisconnectedRef.current?.();

            // Attempt reconnect with exponential backoff
            if (shouldReconnect.current && reconnectAttempt.current < maxReconnectAttempts) {
                const delay = Math.min(3000 * Math.pow(2, reconnectAttempt.current), 30000);
                console.log(`[ChatWebSocket] Reconnecting in ${delay}ms (attempt ${reconnectAttempt.current + 1}/${maxReconnectAttempts})`);

                reconnectTimeoutRef.current = setTimeout(() => {
                    reconnectAttempt.current += 1;
                    connect();
                }, delay);
            }
        };

        wsRef.current = ws;
    }, [token]);

    const disconnect = useCallback(() => {
        console.log('[ChatWebSocket] Disconnecting...');
        shouldReconnect.current = false;

        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
        }

        if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
        }
    }, []);

    const sendMessage = useCallback((data: any) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(data));
            return true;
        }
        console.warn('[ChatWebSocket] Cannot send - not connected');
        return false;
    }, []);

    // Connect on mount when token is available
    useEffect(() => {
        if (!token) return;

        shouldReconnect.current = true;
        connect();

        return () => {
            disconnect();
        };
    }, [token, connect, disconnect]);

    return {
        sendMessage,
        disconnect,
        reconnect: connect,
        isConnected: wsRef.current?.readyState === WebSocket.OPEN,
    };
}

