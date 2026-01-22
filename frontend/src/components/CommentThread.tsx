import { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import {
    MessageCircle,
    Send,
    CheckCircle,
    MoreHorizontal,
    Reply,
    Trash2,
    Check,
    X,
    Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { commentsApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface Comment {
    id: string;
    author_id: string;
    author_name: string;
    content: string;
    mentions: string[];
    resolved: boolean;
    resolved_by_name?: string;
    created_at: string;
    replies: Comment[];
}

interface CommentThreadProps {
    projectId: string;
    draftId?: string;
    sectionId?: string;
    sectionTitle?: string;
    onClose?: () => void;
    isOpen?: boolean;
}

export function CommentThread({
    projectId,
    draftId,
    sectionId,
    sectionTitle,
    onClose,
    isOpen = true,
}: CommentThreadProps) {
    const { user } = useAuth();
    const [comments, setComments] = useState<Comment[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [newComment, setNewComment] = useState('');
    const [replyingTo, setReplyingTo] = useState<string | null>(null);
    const [replyContent, setReplyContent] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen) {
            fetchComments();
        }
    }, [isOpen, projectId, draftId, sectionId]);

    const fetchComments = async () => {
        setIsLoading(true);
        try {
            let result;
            if (draftId && sectionId) {
                result = await commentsApi.listBySection(draftId, sectionId);
            } else {
                result = await commentsApi.listByProject(projectId);
            }

            if (result.data) {
                setComments(result.data);
            }
        } catch (err) {
            console.error('Failed to fetch comments:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmitComment = async () => {
        if (!newComment.trim()) return;

        setIsSubmitting(true);
        try {
            const { data, error } = await commentsApi.create({
                project_id: projectId,
                draft_id: draftId,
                section_id: sectionId,
                content: newComment,
            });

            if (error) {
                toast.error(error);
                return;
            }

            setComments([data, ...comments]);
            setNewComment('');
            toast.success('Comment added');
        } catch (err) {
            toast.error('Failed to add comment');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmitReply = async (parentId: string) => {
        if (!replyContent.trim()) return;

        setIsSubmitting(true);
        try {
            const { data, error } = await commentsApi.reply(parentId, {
                content: replyContent,
            });

            if (error) {
                toast.error(error);
                return;
            }

            // Update the parent comment's replies
            setComments(
                comments.map((c) =>
                    c.id === parentId
                        ? { ...c, replies: [...c.replies, data] }
                        : c
                )
            );
            setReplyContent('');
            setReplyingTo(null);
            toast.success('Reply added');
        } catch (err) {
            toast.error('Failed to add reply');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResolve = async (commentId: string) => {
        try {
            const { data, error } = await commentsApi.resolve(commentId);
            if (error) {
                toast.error(error);
                return;
            }

            setComments(
                comments.map((c) =>
                    c.id === commentId
                        ? { ...c, resolved: data.resolved, resolved_by_name: data.resolved_by_name }
                        : c
                )
            );
            toast.success(data.resolved ? 'Comment resolved' : 'Comment reopened');
        } catch (err) {
            toast.error('Failed to update comment');
        }
    };

    const handleDelete = async (commentId: string) => {
        try {
            const { error } = await commentsApi.delete(commentId);
            if (error) {
                toast.error(error);
                return;
            }

            setComments(comments.filter((c) => c.id !== commentId));
            toast.success('Comment deleted');
        } catch (err) {
            toast.error('Failed to delete comment');
        }
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const renderComment = (comment: Comment, isReply = false) => (
        <div
            key={comment.id}
            className={cn(
                'p-4 rounded-xl border transition-all',
                comment.resolved
                    ? 'bg-muted/30 border-border opacity-60'
                    : 'bg-card border-border hover:border-primary/20',
                isReply && 'ml-8 mt-2'
            )}
        >
            <div className="flex items-start gap-3">
                <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        {getInitials(comment.author_name)}
                    </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-foreground">
                                {comment.author_name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                            </span>
                            {comment.resolved && (
                                <Badge variant="secondary" className="text-xs bg-success/15 text-success">
                                    <Check className="h-3 w-3 mr-1" />
                                    Resolved
                                </Badge>
                            )}
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon-sm" className="h-6 w-6">
                                    <MoreHorizontal className="h-3.5 w-3.5" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl">
                                {!isReply && (
                                    <DropdownMenuItem onClick={() => handleResolve(comment.id)} className="rounded-lg">
                                        {comment.resolved ? (
                                            <>
                                                <X className="h-4 w-4 mr-2" />
                                                Reopen
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle className="h-4 w-4 mr-2" />
                                                Resolve
                                            </>
                                        )}
                                    </DropdownMenuItem>
                                )}
                                {(comment.author_id === user?.id || user?.role === 'manager') && (
                                    <DropdownMenuItem
                                        onClick={() => handleDelete(comment.id)}
                                        className="rounded-lg text-destructive"
                                    >
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Delete
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">{comment.content}</p>

                    {!isReply && !comment.resolved && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="mt-2 text-xs text-muted-foreground hover:text-primary"
                            onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                        >
                            <Reply className="h-3.5 w-3.5 mr-1" />
                            Reply
                        </Button>
                    )}

                    {/* Reply input */}
                    {replyingTo === comment.id && (
                        <div className="mt-3 flex gap-2">
                            <Textarea
                                placeholder="Write a reply..."
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                className="min-h-[60px] text-sm"
                            />
                            <div className="flex flex-col gap-1">
                                <Button
                                    size="icon-sm"
                                    variant="gradient"
                                    onClick={() => handleSubmitReply(comment.id)}
                                    disabled={isSubmitting || !replyContent.trim()}
                                >
                                    {isSubmitting ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Send className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                                <Button
                                    size="icon-sm"
                                    variant="ghost"
                                    onClick={() => {
                                        setReplyingTo(null);
                                        setReplyContent('');
                                    }}
                                >
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Replies */}
            {comment.replies?.length > 0 && (
                <div className="mt-3 space-y-2">
                    {comment.replies.map((reply) => renderComment(reply, true))}
                </div>
            )}
        </div>
    );

    if (!isOpen) return null;

    return (
        <div className="flex flex-col h-full bg-card border-l border-border">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border">
                <div className="flex items-center gap-2">
                    <MessageCircle className="h-5 w-5 text-primary" />
                    <div>
                        <h3 className="font-semibold text-foreground">Comments</h3>
                        {sectionTitle && (
                            <p className="text-xs text-muted-foreground">{sectionTitle}</p>
                        )}
                    </div>
                </div>
                {onClose && (
                    <Button variant="ghost" size="icon-sm" onClick={onClose}>
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>

            {/* New Comment Input */}
            <div className="p-4 border-b border-border">
                <Textarea
                    placeholder="Add a comment... (use @name to mention)"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="min-h-[80px] mb-2"
                />
                <Button
                    variant="gradient"
                    size="sm"
                    className="w-full gap-2"
                    onClick={handleSubmitComment}
                    disabled={isSubmitting || !newComment.trim()}
                >
                    {isSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Send className="h-4 w-4" />
                    )}
                    Add Comment
                </Button>
            </div>

            {/* Comments List */}
            <ScrollArea className="flex-1">
                <div className="p-4 space-y-3">
                    {isLoading ? (
                        <div className="text-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto mb-2" />
                            <p className="text-sm text-muted-foreground">Loading comments...</p>
                        </div>
                    ) : comments.length === 0 ? (
                        <div className="text-center py-8">
                            <MessageCircle className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                            <p className="text-sm text-muted-foreground">No comments yet</p>
                            <p className="text-xs text-muted-foreground mt-1">
                                Start a conversation about this section
                            </p>
                        </div>
                    ) : (
                        comments.map((comment) => renderComment(comment))
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}
