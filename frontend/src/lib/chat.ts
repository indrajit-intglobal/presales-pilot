import { api } from './api';

export interface Message {
    id: string;
    conversation_id: string;
    sender_id: string;
    sender_name: string;
    sender_role: string;
    content: string;
    message_type: string;
    read_by: string[];
    created_at: string;
    is_own_message: boolean;
}

export interface Conversation {
    id: string;
    participant: {
        id: string;
        name: string;
        email: string;
        role: string;
        avatar?: string;
    };
    last_message?: string;
    last_message_at?: string;
    unread_count: number;
    created_at: string;
}

export interface ChatUser {
    id: string;
    name: string;
    email: string;
    role: string;
    avatar?: string;
}

export const chatApi = {
    /**
     * Send a new message
     */
    sendMessage: (params: { conversation_id?: string; recipient_id?: string; content: string }) =>
        api.post<Message>('/chat/messages', params),

    /**
     * Get messages for a conversation
     */
    getMessages: (conversationId: string, limit = 50, before?: string) => {
        let url = `/chat/messages?conversation_id=${conversationId}&limit=${limit}`;
        if (before) url += `&before=${before}`;
        return api.get<Message[]>(url);
    },

    /**
     * Get all conversations for current user
     */
    getConversations: () =>
        api.get<Conversation[]>('/chat/conversations'),

    /**
     * Mark a message as read
     */
    markAsRead: (messageId: string) =>
        api.patch(`/chat/messages/${messageId}/read`),

    /**
     * Send typing indicator
     */
    sendTyping: (conversationId: string, isTyping: boolean) =>
        api.post('/chat/typing', { conversation_id: conversationId, is_typing: isTyping }),

    /**
     * Get all users for starting new conversations
     */
    getUsers: () =>
        api.get<ChatUser[]>('/users'),
};
