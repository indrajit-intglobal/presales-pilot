import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';

interface MarkdownRendererProps {
    content: string;
    className?: string;
}

export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
    return (
        <div className={cn('prose prose-sm max-w-none dark:prose-invert', className)}>
            <ReactMarkdown
                components={{
                    // Style headings
                    h1: ({ children }) => (
                        <h1 className="text-xl font-bold text-foreground mb-4 mt-6">{children}</h1>
                    ),
                    h2: ({ children }) => (
                        <h2 className="text-lg font-semibold text-foreground mb-3 mt-5">{children}</h2>
                    ),
                    h3: ({ children }) => (
                        <h3 className="text-base font-medium text-foreground mb-2 mt-4">{children}</h3>
                    ),
                    // Style paragraphs
                    p: ({ children }) => (
                        <p className="text-sm text-foreground/90 mb-3 leading-relaxed">{children}</p>
                    ),
                    // Style lists
                    ul: ({ children }) => (
                        <ul className="list-disc list-inside space-y-1.5 mb-4 ml-2">{children}</ul>
                    ),
                    ol: ({ children }) => (
                        <ol className="list-decimal list-inside space-y-1.5 mb-4 ml-2">{children}</ol>
                    ),
                    li: ({ children }) => (
                        <li className="text-sm text-foreground/90">{children}</li>
                    ),
                    // Style bold and italic
                    strong: ({ children }) => (
                        <strong className="font-semibold text-foreground">{children}</strong>
                    ),
                    em: ({ children }) => (
                        <em className="italic text-foreground/80">{children}</em>
                    ),
                    // Style code
                    code: ({ children }) => (
                        <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>
                    ),
                    // Style blockquotes
                    blockquote: ({ children }) => (
                        <blockquote className="border-l-4 border-primary/30 pl-4 italic text-muted-foreground my-4">
                            {children}
                        </blockquote>
                    ),
                    // Style horizontal rules
                    hr: () => <hr className="border-border my-6" />,
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}

// Simple plain text display for editing mode
export function PlainTextDisplay({ content, className }: MarkdownRendererProps) {
    return (
        <div className={cn('whitespace-pre-wrap text-sm text-foreground/90 leading-relaxed', className)}>
            {content}
        </div>
    );
}
