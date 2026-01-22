import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useWebSocket, WebSocketMessage } from '@/hooks/useWebSocket';
import {
    getNotifications,
    getUnreadCount,
    markNotificationAsRead,
    deleteNotification,
    Notification,
} from '@/lib/notifications';
import { toast } from 'sonner';

interface NotificationContextType {
    notifications: Notification[];
    unreadCount: number;
    isConnected: boolean;
    markAsRead: (notificationId: string) => Promise<void>;
    deleteNotif: (notificationId: string) => Promise<void>;
    refetchNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [token, setToken] = useState<string | null>(null);

    // Monitor token changes
    useEffect(() => {
        const storedToken = localStorage.getItem('access_token');
        setToken(storedToken);

        // Listen for storage changes (login/logout in other tabs)
        const handleStorageChange = () => {
            const newToken = localStorage.getItem('access_token');
            setToken(newToken);
        };

        window.addEventListener('storage', handleStorageChange);
        return () => window.removeEventListener('storage', handleStorageChange);
    }, []);

    // WebSocket URL - only set if token exists
    const wsUrl = token ? `ws://localhost:8000/ws/${token}` : '';

    // Fetch notifications from API
    const refetchNotifications = useCallback(async () => {
        if (!token) return;

        try {
            const [notifs, count] = await Promise.all([
                getNotifications(false),
                getUnreadCount(),
            ]);
            setNotifications(notifs);
            setUnreadCount(count);
        } catch (error) {
            console.error('Failed to fetch notifications:', error);
        }
    }, [token]);

    // Handle incoming WebSocket messages
    const handleWebSocketMessage = useCallback((message: WebSocketMessage) => {
        console.log('Received notification:', message);

        // Add new notification to the list
        setNotifications((prev) => [message as Notification, ...prev]);

        // Increment unread count
        if (!message.read) {
            setUnreadCount((prev) => prev + 1);
        }

        // Show toast notification
        toast.info(message.title, {
            description: message.message,
            duration: 5000,
        });
    }, []);

    // WebSocket connection - only connect if token exists
    const { isConnected } = useWebSocket({
        url: wsUrl,
        onMessage: handleWebSocketMessage,
        onOpen: () => {
            console.log('WebSocket connected');
            // Fetch initial notifications when connected
            refetchNotifications();
        },
        onClose: () => {
            console.log('WebSocket disconnected');
        },
        onError: (error) => {
            console.error('WebSocket error:', error);
        },
    });

    // Mark notification as read
    const markAsRead = useCallback(async (notificationId: string) => {
        try {
            await markNotificationAsRead(notificationId);

            // Update local state
            setNotifications((prev) =>
                prev.map((notif) =>
                    notif.id === notificationId ? { ...notif, read: true } : notif
                )
            );

            // Decrement unread count
            setUnreadCount((prev) => Math.max(0, prev - 1));
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
            toast.error('Failed to mark notification as read');
        }
    }, []);

    // Delete notification
    const deleteNotif = useCallback(async (notificationId: string) => {
        try {
            await deleteNotification(notificationId);

            // Update local state
            const deletedNotif = notifications.find((n) => n.id === notificationId);
            setNotifications((prev) => prev.filter((notif) => notif.id !== notificationId));

            // Decrement unread count if it was unread
            if (deletedNotif && !deletedNotif.read) {
                setUnreadCount((prev) => Math.max(0, prev - 1));
            }

            toast.success('Notification deleted');
        } catch (error) {
            console.error('Failed to delete notification:', error);
            toast.error('Failed to delete notification');
        }
    }, [notifications]);

    // Fetch notifications on mount
    useEffect(() => {
        if (token) {
            refetchNotifications();
        }
    }, [token, refetchNotifications]);

    return (
        <NotificationContext.Provider
            value={{
                notifications,
                unreadCount,
                isConnected,
                markAsRead,
                deleteNotif,
                refetchNotifications,
            }}
        >
            {children}
        </NotificationContext.Provider>
    );
}

export function useNotifications() {
    const context = useContext(NotificationContext);
    if (context === undefined) {
        throw new Error('useNotifications must be used within a NotificationProvider');
    }
    return context;
}
