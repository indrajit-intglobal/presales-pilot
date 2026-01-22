import { useState } from 'react';
import {
    CheckCircle,
    XCircle,
    MessageSquare,
    Loader2,
    FileText,
    AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { draftsApi } from '@/lib/api';
import { toast } from 'sonner';

interface ReviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    draft: {
        id: string;
        title: string;
        projectName?: string;
        analystName?: string;
        status: string;
    };
    onActionComplete: () => void;
}

type ReviewAction = 'approve' | 'request_changes' | 'reject';

export function ReviewModal({ isOpen, onClose, draft, onActionComplete }: ReviewModalProps) {
    const [selectedAction, setSelectedAction] = useState<ReviewAction | null>(null);
    const [feedback, setFeedback] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async () => {
        if (!selectedAction) return;

        // Require feedback for request_changes and reject
        if ((selectedAction === 'request_changes' || selectedAction === 'reject') && !feedback.trim()) {
            toast.error('Please provide feedback');
            return;
        }

        setIsSubmitting(true);
        try {
            let result;
            switch (selectedAction) {
                case 'approve':
                    result = await draftsApi.approve(draft.id, feedback || undefined);
                    break;
                case 'request_changes':
                    result = await draftsApi.requestChanges(draft.id, feedback);
                    break;
                case 'reject':
                    result = await draftsApi.reject(draft.id, feedback);
                    break;
            }

            if (result.error) {
                toast.error(result.error);
                return;
            }

            const messages = {
                approve: 'Draft approved! Ready to send to client.',
                request_changes: 'Changes requested. Draft sent back to analyst.',
                reject: 'Draft rejected.',
            };
            toast.success(messages[selectedAction]);

            onActionComplete();
            handleClose();
        } catch (err) {
            toast.error('Failed to process action');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleClose = () => {
        setSelectedAction(null);
        setFeedback('');
        onClose();
    };

    const actions: { id: ReviewAction; label: string; description: string; icon: typeof CheckCircle; color: string }[] = [
        {
            id: 'approve',
            label: 'Approve',
            description: 'Ready to send to client',
            icon: CheckCircle,
            color: 'bg-success/10 text-success border-success/30 hover:bg-success/20',
        },
        {
            id: 'request_changes',
            label: 'Request Changes',
            description: 'Minor revisions needed',
            icon: MessageSquare,
            color: 'bg-warning/10 text-warning border-warning/30 hover:bg-warning/20',
        },
        {
            id: 'reject',
            label: 'Reject',
            description: 'Major issues, needs significant rework',
            icon: XCircle,
            color: 'bg-destructive/10 text-destructive border-destructive/30 hover:bg-destructive/20',
        },
    ];

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        Review Proposal
                    </DialogTitle>
                    <DialogDescription>
                        Review "{draft.title}" and take action
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* Draft Info */}
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                        <div className="flex-1">
                            <p className="font-semibold text-foreground">{draft.title}</p>
                            {draft.projectName && (
                                <p className="text-sm text-muted-foreground">{draft.projectName}</p>
                            )}
                            {draft.analystName && (
                                <p className="text-xs text-muted-foreground mt-1">by {draft.analystName}</p>
                            )}
                        </div>
                        <Badge variant="secondary" className="bg-warning/15 text-warning">
                            Pending Review
                        </Badge>
                    </div>

                    {/* Action Selection */}
                    <div className="space-y-3">
                        <p className="text-sm font-medium text-foreground">Select Action:</p>
                        <div className="grid gap-2">
                            {actions.map((action) => {
                                const Icon = action.icon;
                                const isSelected = selectedAction === action.id;
                                return (
                                    <button
                                        key={action.id}
                                        onClick={() => setSelectedAction(action.id)}
                                        className={cn(
                                            'flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left',
                                            isSelected
                                                ? action.color
                                                : 'border-border hover:border-muted-foreground/30'
                                        )}
                                    >
                                        <Icon className={cn('h-5 w-5', isSelected ? '' : 'text-muted-foreground')} />
                                        <div>
                                            <p className={cn('font-semibold text-sm', !isSelected && 'text-foreground')}>
                                                {action.label}
                                            </p>
                                            <p className={cn('text-xs', isSelected ? 'opacity-80' : 'text-muted-foreground')}>
                                                {action.description}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Feedback Input */}
                    {selectedAction && (
                        <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-foreground">
                                    Feedback {selectedAction !== 'approve' && <span className="text-destructive">*</span>}
                                </p>
                                {selectedAction === 'approve' && (
                                    <span className="text-xs text-muted-foreground">Optional</span>
                                )}
                            </div>
                            <Textarea
                                placeholder={
                                    selectedAction === 'approve'
                                        ? 'Optional: Add a note for the analyst...'
                                        : selectedAction === 'request_changes'
                                            ? 'Describe what needs to be revised...'
                                            : 'Explain why this draft is being rejected...'
                                }
                                value={feedback}
                                onChange={(e) => setFeedback(e.target.value)}
                                className="min-h-[100px]"
                            />
                            {selectedAction === 'reject' && (
                                <div className="flex items-start gap-2 p-2 rounded-lg bg-destructive/10 text-destructive text-xs">
                                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                                    <span>Rejecting will require analyst to start over. Consider "Request Changes" for minor issues.</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex justify-end gap-3 pt-2">
                        <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
                            Cancel
                        </Button>
                        <Button
                            variant={selectedAction === 'approve' ? 'default' : selectedAction === 'reject' ? 'destructive' : 'secondary'}
                            onClick={handleSubmit}
                            disabled={!selectedAction || isSubmitting}
                            className="gap-2"
                        >
                            {isSubmitting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : selectedAction === 'approve' ? (
                                <CheckCircle className="h-4 w-4" />
                            ) : selectedAction === 'request_changes' ? (
                                <MessageSquare className="h-4 w-4" />
                            ) : (
                                <XCircle className="h-4 w-4" />
                            )}
                            {selectedAction ? actions.find(a => a.id === selectedAction)?.label : 'Select Action'}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
