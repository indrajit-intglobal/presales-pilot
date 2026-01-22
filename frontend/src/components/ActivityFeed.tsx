import { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import {
    FileText,
    MessageCircle,
    Upload,
    CheckCircle,
    XCircle,
    Send,
    Edit3,
    Sparkles,
    Clock,
    Users,
    AlertCircle,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { analyticsApi } from '@/lib/api';
import { Loader2 } from 'lucide-react';

interface Activity {
    id: string;
    action: string;
    description: string;
    target_type: string;
    target_id: string;
    user: {
        id: string;
        name: string;
        email: string;
    };
    timestamp: string;
}

interface ActivityFeedProps {
    projectId?: string;
    limit?: number;
    className?: string;
}

const actionIcons: Record<string, typeof FileText> = {
    document_upload: Upload,
    document_delete: FileText,
    requirement_create: Sparkles,
    ai_extract_requirements: Sparkles,
    ai_generate_questionnaire: MessageCircle,
    ai_generate_proposal: FileText,
    ai_generate_value_prop: Sparkles,
    draft_create: Edit3,
    draft_submit: Send,
    draft_approve: CheckCircle,
    draft_reject: XCircle,
    project_create: FileText,
    project_update: Edit3,
    project_delete: AlertCircle,
    comment_create: MessageCircle,
    comment_resolve: CheckCircle,
    comment_delete: MessageCircle,
};

const actionColors: Record<string, string> = {
    document_upload: 'bg-primary/15 text-primary',
    ai_extract_requirements: 'bg-secondary/15 text-secondary',
    ai_generate_questionnaire: 'bg-accent/15 text-accent',
    ai_generate_proposal: 'bg-primary/15 text-primary',
    ai_generate_value_prop: 'bg-secondary/15 text-secondary',
    draft_submit: 'bg-warning/15 text-warning',
    draft_approve: 'bg-success/15 text-success',
    draft_reject: 'bg-destructive/15 text-destructive',
    comment_create: 'bg-primary/15 text-primary',
    comment_resolve: 'bg-success/15 text-success',
};

export function ActivityFeed({ projectId, limit = 20, className }: ActivityFeedProps) {
    const [activities, setActivities] = useState<Activity[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        fetchActivities();
    }, [projectId, limit]);

    const fetchActivities = async () => {
        setIsLoading(true);
        try {
            const { data, error } = await analyticsApi.activity(limit);

            if (data?.activities) {
                let filtered = data.activities;

                // Filter by project if specified
                if (projectId) {
                    filtered = data.activities.filter(
                        (a: Activity) => a.target_id === projectId || a.target_type === 'project'
                    );
                }

                setActivities(filtered);
            }
        } catch (err) {
            console.error('Failed to fetch activities:', err);
        } finally {
            setIsLoading(false);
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

    const getActionLabel = (action: string): string => {
        const labels: Record<string, string> = {
            document_upload: 'uploaded a document',
            document_delete: 'deleted a document',
            requirement_create: 'added a requirement',
            ai_extract_requirements: 'extracted requirements',
            ai_generate_questionnaire: 'generated questionnaire',
            ai_generate_proposal: 'generated proposal',
            ai_generate_value_prop: 'generated value proposition',
            draft_create: 'created a draft',
            draft_submit: 'submitted for review',
            draft_approve: 'approved draft',
            draft_reject: 'rejected draft',
            project_create: 'created project',
            project_update: 'updated project',
            project_delete: 'deleted project',
            comment_create: 'added a comment',
            comment_resolve: 'resolved a comment',
            comment_delete: 'deleted a comment',
        };
        return labels[action] || action.replace(/_/g, ' ');
    };

    if (isLoading) {
        return (
            <div className={cn('flex items-center justify-center py-8', className)}>
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    if (activities.length === 0) {
        return (
            <div className={cn('text-center py-8', className)}>
                <Clock className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No activity yet</p>
            </div>
        );
    }

    return (
        <ScrollArea className={cn('h-[400px]', className)}>
            <div className="space-y-1 pr-4">
                {activities.map((activity, index) => {
                    const Icon = actionIcons[activity.action] || FileText;
                    const colorClass = actionColors[activity.action] || 'bg-muted text-muted-foreground';

                    return (
                        <div
                            key={activity.id || index}
                            className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                        >
                            <div className={cn('p-2 rounded-lg', colorClass)}>
                                <Icon className="h-4 w-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm text-foreground">
                                    <span className="font-semibold">{activity.user?.name || 'System'}</span>
                                    {' '}
                                    <span className="text-muted-foreground">{getActionLabel(activity.action)}</span>
                                </p>
                                {activity.description && (
                                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                        {activity.description}
                                    </p>
                                )}
                                <p className="text-xs text-muted-foreground/70 mt-1">
                                    {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </ScrollArea>
    );
}
