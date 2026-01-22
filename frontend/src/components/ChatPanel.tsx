import { useState, useEffect, useRef } from 'react';
import { Send, Loader2, MessageCircle, X, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { chatApi, type Message, type Conversation } from '@/lib/chat';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

interface ChatPanelProps {
    isOpen: boolean;
    onClose: () => void;
    recipientId?: string; // Optional: Auto-open chat with specific user
}

export function ChatPanel({ isOpen, onClose, recipientId }: ChatPanelProps) {
    const { user } = useAuth();
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [messageInput, setMessageInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Fetch conversations on open
    useEffect(() => {
        if (isOpen) {
            fetchConversations();
        }
    }, [isOpen]);

    // Auto-select conversation if recipientId provided
    useEffect(() => {
        if (recipientId && conversations.length > 0) {
            const conv = conversations.find(c => c.participant.id === recipientId);
            if (conv) {
                selectConversation(conv);
            }
        }
    }, [recipientId, conversations]);

    // Fetch messages when conversation changes
    useEffect(() => {
        if (activeConversation) {
            fetchMessages(activeConversation.id);
        }
    }, [activeConversation?.id]);

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    // Listen for new messages via WebSocket (handled in parent context)
    useEffect(() => {
        const handleChatMessage = (event: CustomEvent) => {
            const newMessage = event.detail;

            // If message is for active conversation, add it
            if (activeConversation && newMessage.conversation_id === activeConversation.id) {
                setMessages(prev => [...prev, newMessage]);
                // Mark as read
                chatApi.markAsRead(newMessage.id);
            }

            // Update conversation list
            fetchConversations();
        };

        window.addEventListener('chat_message' as any, handleChatMessage);
        return () => window.removeEventListener('chat_message' as any, handleChatMessage);
    }, [activeConversation]);

    const fetchConversations = async () => {
        try {
            const { data, error } = await chatApi.getConversations();
            if (data && !error) {
                setConversations(data);
            }
        } catch (err) {
            console.error('Failed to fetch conversations:', err);
        }
    };

    const fetchMessages = async (conversationId: string) => {
        setIsLoading(true);
        try {
            const { data, error } = await chatApi.getMessages(conversationId);
            if (data && !error) {
                setMessages(data);

                // Mark unread messages as read
                const unreadMessages = data.filter(m => !m.is_own_message && !m.read_by.includes(user?.sub || ''));
                unreadMessages.forEach(m => chatApi.markAsRead(m.id));
            }
        } catch (err) {
            console.error('Failed to fetch messages:', err);
            toast.error('Failed to load messages');
        } finally {
            setIsLoading(false);
        }
    };

    const selectConversation = (conversation: Conversation) => {
        setActiveConversation(conversation);
        setMessages([]);
    };

    const sendMessage = async () => {
        if (!messageInput.trim()) return;

        setIsSending(true);
        try {
            const { data, error } = await chatApi.sendMessage({
                conversation_id: activeConversation?.id,
                recipient_id: activeConversation?.participant.id,
                content: messageInput.trim(),
            });

            if (data && !error) {
                setMessages(prev => [...prev, data]);
                setMessageInput('');
                fetchConversations(); // Update last message
            } else {
                toast.error(error || 'Failed to send message');
            }
        } catch (err) {
            console.error('Failed to send message:', err);
            toast.error('Failed to send message');
        } finally {
            setIsSending(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0);

    return (
        <Sheet open={isOpen} onOpenChange={onClose}>
            <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
                <SheetHeader className="p-6 border-b">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <MessageCircle className="h5 w-5 text-primary" />
                            <SheetTitle>Messages</SheetTitle>
                            {totalUnread > 0 && (
                                <Badge variant="destructive" className="rounded-full">
                                    {totalUnread}
                                </Badge>
                            )}
                        </div>
                        <Button variant="ghost" size="icon" onClick={onClose}>
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </SheetHeader>

                <div className="flex-1 flex min-h-0">
                    {/* Conversations List */}
                    <div className="w-1/3 border-r flex flex-col">
                        <div className="p-3 border-b">
                            <h3 className="font-semibold text-sm text-muted-foreground">Conversations</h3>
                        </div>
                        <ScrollArea className="flex-1">
                            {conversations.length === 0 ? (
                                <div className="p-8 text-center text-muted-foreground text-sm">
                                    <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-20" />
                                    <p>No conversations yet</p>
                                </div>
                            ) : (
                                conversations.map(conv => (
                                    <button
                                        key={conv.id}
                                        onClick={() => selectConversation(conv)}
                                        className={cn(
                                            'w-full p-4 flex items-start gap-3 hover:bg-muted/50 transition-colors text-left border-b',
                                            activeConversation?.id === conv.id && 'bg-muted'
                                        )}
                                    >
                                        <Avatar className="h-10 w-10 flex-shrink-0">
                                            <AvatarFallback className="bg-primary/10 text-primary">
                                                {getInitials(conv.participant.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between mb-1">
                                                <p className="font-medium text-sm truncate">{conv.participant.name}</p>
                                                {conv.unread_count > 0 && (
                                                    <Badge variant="destructive" className="h-5 w-5 p-0 flex items-center justify-center text-xs rounded-full">
                                                        {conv.unread_count}
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="text-xs text-muted-foreground truncate">{conv.last_message || 'No messages'}</p>
                                            {conv.last_message_at && (
                                                <p className="text-xs text-muted-foreground mt-1">
                                                    {formatDistanceToNow(new Date(conv.last_message_at), { addSuffix: true })}
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                ))
                            )}
                        </ScrollArea>
                    </div>

                    {/* Messages Area */}
                    <div className="flex-1 flex flex-col">
                        {activeConversation ? (
                            <>
                                {/* Conversation Header */}
                                <div className="p-4 border-b flex items-center gap-3">
                                    <Avatar>
                                        <AvatarFallback className="bg-primary/10 text-primary">
                                            {getInitials(activeConversation.participant.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <p className="font-semibold">{activeConversation.participant.name}</p>
                                        <p className="text-xs text-muted-foreground capitalize">{activeConversation.participant.role}</p>
                                    </div>
                                </div>

                                {/* Messages */}
                                <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                                    {isLoading ? (
                                        <div className="flex items-center justify-center py-12">
                                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="text-center py-12 text-muted-foreground text-sm">
                                            <p>No messages yet. Start the conversation!</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {messages.map(message => (
                                                <div
                                                    key={message.id}
                                                    className={cn(
                                                        'flex',
                                                        message.is_own_message ? 'justify-end' : 'justify-start'
                                                    )}
                                                >
                                                    <div
                                                        className={cn(
                                                            'max-w-[70%] rounded-2xl px-4 py-2',
                                                            message.is_own_message
                                                                ? 'bg-primary text-primary-foreground'
                                                                : 'bg-muted'
                                                        )}
                                                    >
                                                        <p className="text-sm break-words">{message.content}</p>
                                                        <p className={cn(
                                                            'text-xs mt-1',
                                                            message.is_own_message ? 'text-primary-foreground/70' : 'text-muted-foreground'
                                                        )}>
                                                            {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </ScrollArea>

                                {/* Message Input */}
                                <div className="p-4 border-t flex items-center gap-2">
                                    <Input
                                        placeholder="Type a message..."
                                        value={messageInput}
                                        onChange={(e) => setMessageInput(e.target.value)}
                                        onKeyPress={handleKeyPress}
                                        disabled={isSending}
                                        className="flex-1"
                                    />
                                    <Button
                                        onClick={sendMessage}
                                        disabled={!messageInput.trim() || isSending}
                                        size="icon"
                                        className="flex-shrink-0"
                                    >
                                        {isSending ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Send className="h-4 w-4" />
                                        )}
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                                <div className="text-center">
                                    <MessageCircle className="h-16 w-16 mx-auto mb-4 opacity-20" />
                                    <p>Select a conversation to start chatting</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
