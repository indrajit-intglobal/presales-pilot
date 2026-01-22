import { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  X,
  Send,
  FileText,
  Minimize2,
  Maximize2,
  Sparkles,
  Loader2,
  BookOpen,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: { page: string; section: string }[];
  timestamp: Date;
}

interface ContextAwareChatProps {
  documentName?: string;
  projectName?: string;
  projectId?: string;
  isOpen: boolean;
  onToggle: () => void;
  onSendMessage?: (message: string) => Promise<{ answer: string; sources?: { page: string; section: string }[] }>;
}

const suggestedQuestions = [
  'What is the deadline for this RFP?',
  'What are the main technical requirements?',
  'What is the budget mentioned?',
  'Are there any penalty clauses?',
  'What compliance requirements exist?',
];

export function ContextAwareChat({
  documentName = 'Document',
  projectName = 'Project',
  projectId,
  isOpen,
  onToggle,
  onSendMessage,
}: ContextAwareChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'assistant',
      content: `I'm ready to answer questions about "${documentName}". What would you like to know?`,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamedText]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setStreamedText('');

    // Use provided callback or fallback to local handling
    let response: { answer: string; sources?: { page: string; section: string }[] };
    
    if (onSendMessage) {
      try {
        response = await onSendMessage(input);
      } catch (error) {
        response = {
          answer: 'Sorry, I encountered an error processing your request. Please try again.',
          sources: [],
        };
      }
    } else {
      // Fallback response when no handler is provided
      response = {
        answer: `I can help you analyze the document "${documentName}". To get AI-powered answers, please ensure the document has been processed and requirements have been extracted.`,
        sources: [],
      };
    }

    // Simulate streaming
    let index = 0;
    const fullResponse = response.answer;
    const streamInterval = setInterval(() => {
      if (index < fullResponse.length) {
        const chunkSize = Math.floor(Math.random() * 4) + 2;
        setStreamedText(fullResponse.slice(0, index + chunkSize));
        index += chunkSize;
      } else {
        clearInterval(streamInterval);
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: fullResponse,
            sources: response.sources,
            timestamp: new Date(),
          },
        ]);
        setStreamedText('');
        setIsLoading(false);
      }
    }, 15);
  };

  const handleSuggestedQuestion = (question: string) => {
    setInput(question);
  };

  if (!isOpen) {
    return (
      <Button
        onClick={onToggle}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg bg-gradient-to-br from-primary to-secondary hover:shadow-xl transition-all z-50"
        size="icon"
      >
        <MessageSquare className="h-6 w-6 text-white" />
      </Button>
    );
  }

  return (
    <div
      className={cn(
        'fixed bottom-6 right-6 z-50 flex flex-col bg-card border border-border rounded-2xl shadow-2xl transition-all duration-300',
        isMinimized ? 'w-80 h-14' : 'w-96 h-[600px]'
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-gradient-to-r from-primary/5 to-secondary/5 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary to-secondary">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">RFP Q&A Assistant</span>
            {!isMinimized && (
              <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                {documentName}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsMinimized(!isMinimized)}
          >
            {isMinimized ? (
              <Maximize2 className="h-4 w-4" />
            ) : (
              <Minimize2 className="h-4 w-4" />
            )}
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onToggle}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Context Indicator */}
          <div className="px-4 py-2 bg-muted/30 border-b flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <span className="text-xs text-muted-foreground">
              Querying: <span className="text-foreground font-medium">{documentName}</span>
            </span>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            <div className="space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex',
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-4 py-2.5',
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-md'
                        : 'bg-muted rounded-bl-md'
                    )}
                  >
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-border/30">
                        <p className="text-xs text-muted-foreground mb-1">Sources:</p>
                        <div className="flex flex-wrap gap-1">
                          {msg.sources.map((source, i) => (
                            <Badge
                              key={i}
                              variant="outline"
                              className="text-xs bg-background/50"
                            >
                              <BookOpen className="h-3 w-3 mr-1" />
                              {source.page}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Streaming Response */}
              {isLoading && streamedText && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl px-4 py-2.5 bg-muted rounded-bl-md">
                    <p className="text-sm whitespace-pre-wrap">
                      {streamedText}
                      <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
                    </p>
                  </div>
                </div>
              )}

              {/* Loading Indicator */}
              {isLoading && !streamedText && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-muted rounded-2xl rounded-bl-md">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Analyzing document...</span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Suggested Questions */}
          {messages.length <= 2 && !isLoading && (
            <div className="px-4 py-2 border-t">
              <p className="text-xs text-muted-foreground mb-2">Suggested questions:</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestedQuestions.slice(0, 3).map((q, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-xs"
                    onClick={() => handleSuggestedQuestion(q)}
                  >
                    {q}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="p-3 border-t">
            <div className="flex items-center gap-2">
              <Input
                placeholder="Ask about the RFP..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                className="flex-1"
                disabled={isLoading}
              />
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="bg-gradient-to-br from-primary to-secondary hover:opacity-90"
              >
                <Send className="h-4 w-4 text-white" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
