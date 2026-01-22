const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export interface Notification {
    id: string;
    user_id: string;
    type: string;
    title: string;
    message: string;
    metadata?: {
        draft_id?: string;
        project_id?: string;
        analyst_id?: string;
        analyst_name?: string;
        manager_id?: string;
        manager_name?: string;
        feedback?: string;
    };
    read: boolean;
    created_at: string;
}

export interface UnreadCountResponse {
    count: number;
}

/**
 * Fetch notifications for the current user
 */
export async function getNotifications(unreadOnly: boolean = false): Promise<Notification[]> {
    const token = localStorage.getItem('access_token');
    if (!token) {
        throw new Error('No authentication token found');
    }

    const url = new URL(`${API_URL}/api/v1/notifications`);
    if (unreadOnly) {
        url.searchParams.set('unread_only', 'true');
    }

    const response = await fetch(url.toString(), {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch notifications: ${response.statusText}`);
    }

    return response.json();
}

/**
 * Get count of unread notifications
 */
export async function getUnreadCount(): Promise<number> {
    const token = localStorage.getItem('access_token');
    if (!token) {
        throw new Error('No authentication token found');
    }

    const response = await fetch(`${API_URL}/api/v1/notifications/unread-count`, {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch unread count: ${response.statusText}`);
    }

    const data: UnreadCountResponse = await response.json();
    return data.count;
}

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(notificationId: string): Promise<void> {
    const token = localStorage.getItem('access_token');
    if (!token) {
        throw new Error('No authentication token found');
    }

    const response = await fetch(`${API_URL}/api/v1/notifications/${notificationId}/read`, {
        method: 'PATCH',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to mark notification as read: ${response.statusText}`);
    }
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string): Promise<void> {
    const token = localStorage.getItem('access_token');
    if (!token) {
        throw new Error('No authentication token found');
    }

    const response = await fetch(`${API_URL}/api/v1/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to delete notification: ${response.statusText}`);
    }
}
