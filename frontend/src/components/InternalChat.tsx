import { useState, useRef, useEffect, useCallback } from 'react';
import {
  MessageCircle,
  Send,
  X,
  Minimize2,
  Maximize2,
  Users,
  Search,
  Plus,
  Check,
  CheckCheck,
  Paperclip,
  Smile,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { chatApi, Conversation, Message, ChatUser } from '@/lib/chat';
import { useChatWebSocket, ChatMessage, TypingEvent } from '@/hooks/useChatWebSocket';

export function InternalChat() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Data states
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<ChatUser[]>([]);

  // Loading states
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  // UI states
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});
  const [userSearchQuery, setUserSearchQuery] = useState('');

  // Typing indicator debounce
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Calculate total unread
  const totalUnread = conversations.reduce((acc, c) => acc + c.unread_count, 0);

  // Handle incoming WebSocket messages
  const handleNewMessage = useCallback((wsMessage: ChatMessage) => {
    // Add to messages if viewing that conversation
    if (activeConversation && wsMessage.conversation_id === activeConversation.id) {
      setMessages(prev => {
        // Avoid duplicates
        if (prev.some(m => m.id === wsMessage.id)) return prev;
        return [...prev, {
          ...wsMessage,
          is_own_message: wsMessage.sender_id === user?.id,
        }];
      });

      // Mark as read immediately
      chatApi.markAsRead(wsMessage.id).catch(console.error);
    }

    // Update conversation list
    setConversations(prev => {
      const updated = prev.map(c => {
        if (c.id === wsMessage.conversation_id) {
          return {
            ...c,
            last_message: wsMessage.content,
            last_message_at: wsMessage.created_at,
            unread_count: activeConversation?.id === wsMessage.conversation_id
              ? c.unread_count
              : c.unread_count + 1,
          };
        }
        return c;
      });
      // Sort by last message time
      return updated.sort((a, b) => {
        const aTime = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
        const bTime = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
        return bTime - aTime;
      });
    });
  }, [activeConversation, user?.id]);

  // Handle typing indicators
  const handleTyping = useCallback((event: TypingEvent) => {
    if (activeConversation && event.conversation_id === activeConversation.id) {
      setTypingUsers(prev => ({
        ...prev,
        [event.user_id]: event.is_typing,
      }));

      // Auto-clear typing after 3 seconds
      if (event.is_typing) {
        setTimeout(() => {
          setTypingUsers(prev => ({
            ...prev,
            [event.user_id]: false,
          }));
        }, 3000);
      }
    }
  }, [activeConversation]);

  // Initialize WebSocket
  useChatWebSocket({
    onNewMessage: handleNewMessage,
    onTyping: handleTyping,
    onReadReceipt: (event) => {
      // Update message read status
      setMessages(prev => prev.map(m => {
        if (m.id === event.message_id && !m.read_by.includes(event.user_id)) {
          return { ...m, read_by: [...m.read_by, event.user_id] };
        }
        return m;
      }));
    },
  });

  // Fetch conversations on open
  useEffect(() => {
    if (isOpen && user) {
      fetchConversations();
    }
  }, [isOpen, user]);

  // Fetch messages when selecting conversation
  useEffect(() => {
    if (activeConversation && activeConversation.id) {
      fetchMessages(activeConversation.id);
      setTypingUsers({});

      // Reset unread count for this conversation
      setConversations(prev => prev.map(c =>
        c.id === activeConversation.id ? { ...c, unread_count: 0 } : c
      ));
    }
  }, [activeConversation?.id]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (activeConversation) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeConversation]);

  const fetchConversations = async () => {
    setLoadingConversations(true);
    try {
      const { data, error } = await chatApi.getConversations();
      if (data && !error) {
        setConversations(data);
      }
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
    } finally {
      setLoadingConversations(false);
    }
  };

  const fetchMessages = async (conversationId: string) => {
    if (!conversationId) return;

    setLoadingMessages(true);
    try {
      const { data, error } = await chatApi.getMessages(conversationId);
      if (data && !error) {
        setMessages(data);
        // Mark all unread messages as read
        const unreadMessages = data.filter(m =>
          !m.is_own_message && !m.read_by.includes(user?.id || '')
        );
        // Mark each unread message as read
        for (const msg of unreadMessages) {
          chatApi.markAsRead(msg.id).catch(console.error);
        }
      }
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await chatApi.getUsers();
      if (data && !error) {
        // Filter out current user
        setUsers(data.filter(u => u.id !== user?.id));
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleSend = async () => {
    if (!message.trim() || sendingMessage) return;

    const content = message.trim();
    setMessage('');
    setSendingMessage(true);

    try {
      const params: { conversation_id?: string; recipient_id?: string; content: string } = {
        content,
      };

      if (activeConversation) {
        // If conversation has an id, use it; otherwise use recipient_id for new conversations
        if (activeConversation.id) {
          params.conversation_id = activeConversation.id;
        } else {
          params.recipient_id = activeConversation.participant.id;
        }
      }

      const { data, error } = await chatApi.sendMessage(params);

      if (data && !error) {
        // Add message to list (optimistic update already happened via WebSocket for recipients)
        setMessages(prev => {
          if (prev.some(m => m.id === data.id)) return prev;
          return [...prev, data];
        });

        // If this was a new conversation, update the activeConversation with the real id
        if (activeConversation && !activeConversation.id) {
          setActiveConversation(prev => prev ? { ...prev, id: data.conversation_id } : null);

          // Add to conversations list
          setConversations(prev => [{
            id: data.conversation_id,
            participant: activeConversation.participant,
            last_message: content,
            last_message_at: data.created_at,
            unread_count: 0,
            created_at: data.created_at,
          }, ...prev]);
        } else {
          // Update conversation last message
          setConversations(prev => prev.map(c => {
            if (c.id === data.conversation_id) {
              return {
                ...c,
                last_message: content,
                last_message_at: data.created_at,
              };
            }
            return c;
          }));
        }
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      // Restore message on error
      setMessage(content);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleStartConversation = async (recipientUser: ChatUser) => {
    // Check if conversation already exists
    const existing = conversations.find(c => c.participant.id === recipientUser.id);
    if (existing) {
      setActiveConversation(existing);
      setShowNewConversation(false);
      return;
    }

    // Create new conversation by sending first message
    setActiveConversation({
      id: '',
      participant: {
        id: recipientUser.id,
        name: recipientUser.name,
        email: recipientUser.email,
        role: recipientUser.role,
        avatar: recipientUser.avatar,
      },
      unread_count: 0,
      created_at: new Date().toISOString(),
    });
    setShowNewConversation(false);
    setMessages([]);
  };

  const handleTypingInput = (value: string) => {
    setMessage(value);

    // Send typing indicator
    if (activeConversation?.id) {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      chatApi.sendTyping(activeConversation.id, true).catch(console.error);

      typingTimeoutRef.current = setTimeout(() => {
        if (activeConversation?.id) {
          chatApi.sendTyping(activeConversation.id, false).catch(console.error);
        }
      }, 2000);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'now';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    return `${diffDays}d`;
  };

  const filteredConversations = conversations.filter((c) =>
    c.participant.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get IDs of users who already have conversations
  const existingConversationUserIds = new Set(conversations.map(c => c.participant.id));

  // Filter users: match search query AND exclude users with existing conversations
  const filteredUsers = users.filter((u) =>
    !existingConversationUserIds.has(u.id) && (
      u.name.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearchQuery.toLowerCase())
    )
  );

  // Check if anyone is typing
  const isTyping = Object.values(typingUsers).some(Boolean);

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-2xl shadow-glow bg-gradient-to-r from-primary to-secondary hover:opacity-90 z-50"
        size="icon"
      >
        <MessageCircle className="h-6 w-6" />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-destructive text-[11px] font-bold text-destructive-foreground flex items-center justify-center">
            {totalUnread}
          </span>
        )}
      </Button>
    );
  }

  return (
    <div
      className={cn(
        'fixed bottom-6 right-6 z-50 glass border border-white/10 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300',
        isMinimized ? 'w-80 h-14' : 'w-96 h-[560px]'
      )}
    >
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between bg-gradient-to-r from-primary/10 to-secondary/10 border-b border-white/5">
        <div className="flex items-center gap-3">
          {(activeConversation || showNewConversation) && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => {
                setActiveConversation(null);
                setShowNewConversation(false);
              }}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
            <MessageCircle className="h-4 w-4 text-primary" />
          </div>
          <div>
            <span className="font-semibold text-sm">
              {showNewConversation
                ? 'New Conversation'
                : activeConversation
                  ? activeConversation.participant.name
                  : 'Team Chat'}
            </span>
            {activeConversation && isTyping && (
              <span className="ml-2 text-xs text-muted-foreground animate-pulse">
                typing...
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setIsMinimized(!isMinimized)}
          >
            {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setIsOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {showNewConversation ? (
            /* New Conversation - User Selection */
            <div className="flex flex-col h-[calc(100%-56px)]">
              {/* Search */}
              <div className="p-3 border-b border-white/5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search users..."
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    className="pl-9 h-9 bg-background/50 border-white/10 text-sm"
                    autoFocus
                  />
                </div>
              </div>

              {/* Users List */}
              <ScrollArea className="flex-1">
                <div className="p-2 space-y-1">
                  {loadingUsers ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      No users found
                    </div>
                  ) : (
                    filteredUsers.map((u) => (
                      <div
                        key={u.id}
                        onClick={() => handleStartConversation(u)}
                        className="p-3 rounded-xl cursor-pointer transition-all group hover:bg-white/5 border border-transparent hover:border-white/10"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={u.avatar} />
                            <AvatarFallback className="bg-gradient-to-br from-primary/30 to-primary/10 text-primary text-xs font-bold">
                              {getInitials(u.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <span className="font-medium text-sm">{u.name}</span>
                            <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                          </div>
                          <Badge variant="secondary" className="text-[10px] capitalize">
                            {u.role}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          ) : !activeConversation ? (
            /* Conversation List */
            <div className="flex flex-col h-[calc(100%-56px)]">
              {/* Search */}
              <div className="p-3 border-b border-white/5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search conversations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 bg-background/50 border-white/10 text-sm"
                  />
                </div>
              </div>

              {/* Conversations */}
              <ScrollArea className="flex-1">
                <div className="p-2 space-y-1">
                  {loadingConversations ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : filteredConversations.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      No conversations yet
                    </div>
                  ) : (
                    filteredConversations.map((conv) => (
                      <div
                        key={conv.id}
                        onClick={() => setActiveConversation(conv)}
                        className={cn(
                          'p-3 rounded-xl cursor-pointer transition-all group',
                          'hover:bg-white/5 border border-transparent hover:border-white/10',
                          conv.unread_count > 0 && 'bg-primary/5'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={conv.participant.avatar} />
                              <AvatarFallback className="bg-gradient-to-br from-primary/30 to-primary/10 text-primary text-xs font-bold">
                                {getInitials(conv.participant.name)}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className={cn('font-medium text-sm', conv.unread_count > 0 && 'text-foreground')}>
                                {conv.participant.name}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {conv.last_message_at ? formatTime(conv.last_message_at) : ''}
                              </span>
                            </div>
                            <div className="flex items-center justify-between mt-0.5">
                              <p className={cn(
                                'text-xs truncate max-w-[180px]',
                                conv.unread_count > 0 ? 'text-foreground font-medium' : 'text-muted-foreground'
                              )}>
                                {conv.last_message || 'No messages yet'}
                              </p>
                              {conv.unread_count > 0 && (
                                <Badge className="h-5 w-5 p-0 flex items-center justify-center bg-primary text-[10px]">
                                  {conv.unread_count}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>

              {/* New Chat Button */}
              <div className="p-3 border-t border-white/5">
                <Button
                  variant="outline"
                  className="w-full gap-2 border-white/10"
                  onClick={() => {
                    setShowNewConversation(true);
                    fetchUsers();
                  }}
                >
                  <Plus className="h-4 w-4" />
                  New Conversation
                </Button>
              </div>
            </div>
          ) : (
            /* Chat View */
            <div className="flex flex-col h-[calc(100%-56px)]">
              {/* Messages */}
              <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                  {loadingMessages ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      No messages yet. Say hello!
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn('flex gap-3', msg.is_own_message && 'flex-row-reverse')}
                      >
                        {!msg.is_own_message && (
                          <Avatar className="h-8 w-8 flex-shrink-0">
                            <AvatarImage src={activeConversation.participant.avatar} />
                            <AvatarFallback className="bg-gradient-to-br from-primary/30 to-primary/10 text-primary text-xs font-bold">
                              {getInitials(msg.sender_name)}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        <div
                          className={cn(
                            'max-w-[75%] p-3 rounded-2xl',
                            msg.is_own_message
                              ? 'bg-gradient-to-r from-primary to-secondary text-primary-foreground rounded-br-md'
                              : 'bg-muted/50 rounded-bl-md'
                          )}
                        >
                          <p className="text-sm">{msg.content}</p>
                          <div className={cn(
                            'flex items-center gap-1 mt-1',
                            msg.is_own_message ? 'justify-end' : 'justify-start'
                          )}>
                            <span className={cn(
                              'text-[10px]',
                              msg.is_own_message ? 'text-primary-foreground/70' : 'text-muted-foreground'
                            )}>
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {msg.is_own_message && (
                              msg.read_by.length > 1 ? (
                                <CheckCheck className="h-3 w-3 text-primary-foreground/70" />
                              ) : (
                                <Check className="h-3 w-3 text-primary-foreground/70" />
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  {isTyping && (
                    <div className="flex gap-3">
                      <Avatar className="h-8 w-8 flex-shrink-0">
                        <AvatarImage src={activeConversation.participant.avatar} />
                        <AvatarFallback className="bg-gradient-to-br from-primary/30 to-primary/10 text-primary text-xs font-bold">
                          {getInitials(activeConversation.participant.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="bg-muted/50 rounded-2xl rounded-bl-md p-3">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>

              {/* Input */}
              <div className="p-3 border-t border-white/5">
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" className="h-9 w-9 flex-shrink-0">
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <Input
                    placeholder="Type a message..."
                    value={message}
                    onChange={(e) => handleTypingInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                    className="flex-1 h-9 bg-background/50 border-white/10 text-sm"
                  />
                  <Button variant="ghost" size="icon" className="h-9 w-9 flex-shrink-0">
                    <Smile className="h-4 w-4" />
                  </Button>
                  <Button
                    onClick={handleSend}
                    disabled={!message.trim() || sendingMessage}
                    size="icon"
                    className="h-9 w-9 bg-gradient-to-r from-primary to-secondary flex-shrink-0"
                  >
                    {sendingMessage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}