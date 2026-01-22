import { useState, useEffect } from 'react';
import {
  History,
  User,
  FileText,
  CheckCircle,
  XCircle,
  Edit,
  Eye,
  Upload,
  Download,
  MessageSquare,
  Sparkles,
  Filter,
  Calendar,
  ChevronDown,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { analyticsApi } from '@/lib/api';
import { Loader2 } from 'lucide-react';

type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'approve'
  | 'reject'
  | 'comment'
  | 'view'
  | 'upload'
  | 'download'
  | 'ai_generate';

interface AuditLogEntry {
  id: string;
  action: AuditAction;
  description: string;
  user: {
    name: string;
    role: 'analyst' | 'manager';
    avatar?: string;
  };
  timestamp: string;
  details?: string;
  metadata?: Record<string, string>;
}

interface AuditLogPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  logs?: AuditLogEntry[];
}

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  return date.toLocaleDateString();
}

export function AuditLogPanel({
  open,
  onOpenChange,
  projectName,
  logs: propLogs,
}: AuditLogPanelProps) {
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [logs, setLogs] = useState<AuditLogEntry[]>(propLogs || []);
  const [isLoading, setIsLoading] = useState(!propLogs);

  useEffect(() => {
    if (propLogs) {
      setLogs(propLogs);
      return;
    }
    
    if (!open) return;

    const fetchLogs = async () => {
      setIsLoading(true);
      const { data, error } = await analyticsApi.activity(100);
      if (data?.activities && !error) {
        const mapped = data.activities.map((a: any) => ({
          id: a.id,
          action: a.action || 'update',
          description: a.description || `${a.action} on ${a.target_type}`,
          user: {
            name: a.user?.name || 'Unknown',
            role: 'analyst' as const,
          },
          timestamp: formatTimestamp(a.timestamp),
          details: a.target_type ? `Target: ${a.target_type}` : undefined,
        }));
        setLogs(mapped);
      }
      setIsLoading(false);
    };
    fetchLogs();
  }, [open, propLogs]);

  const getActionConfig = (action: AuditAction) => {
    const configs: Record<AuditAction, { icon: typeof History; color: string; label: string }> = {
      create: { icon: FileText, color: 'text-success', label: 'Created' },
      update: { icon: Edit, color: 'text-warning', label: 'Updated' },
      delete: { icon: XCircle, color: 'text-destructive', label: 'Deleted' },
      approve: { icon: CheckCircle, color: 'text-success', label: 'Approved' },
      reject: { icon: XCircle, color: 'text-destructive', label: 'Rejected' },
      comment: { icon: MessageSquare, color: 'text-primary', label: 'Commented' },
      view: { icon: Eye, color: 'text-muted-foreground', label: 'Viewed' },
      upload: { icon: Upload, color: 'text-secondary', label: 'Uploaded' },
      download: { icon: Download, color: 'text-primary', label: 'Downloaded' },
      ai_generate: { icon: Sparkles, color: 'text-secondary', label: 'AI Generated' },
    };
    return configs[action];
  };

  const uniqueUsers = [...new Set(logs.map((log) => log.user.name))];

  const filteredLogs = logs.filter((log) => {
    if (actionFilter !== 'all' && log.action !== actionFilter) return false;
    if (userFilter !== 'all' && log.user.name !== userFilter) return false;
    return true;
  });

  const groupedLogs = filteredLogs.reduce((acc, log) => {
    const today = new Date();
    const logDate = log.timestamp.includes('ago') ? 'Today' : log.timestamp;
    const group = logDate.includes('day') ? 'Earlier' : 'Today';
    
    if (!acc[group]) {
      acc[group] = [];
    }
    acc[group].push(log);
    return acc;
  }, {} as Record<string, AuditLogEntry[]>);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Activity Log
          </DialogTitle>
          <DialogDescription>
            Complete activity history for{' '}
            <span className="font-medium text-foreground">{projectName}</span>
          </DialogDescription>
        </DialogHeader>

        {/* Filters */}
        <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/30 border border-border">
          <div className="flex items-center gap-2 flex-1">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="h-9 w-40">
                <SelectValue placeholder="All Actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="create">Created</SelectItem>
                <SelectItem value="update">Updated</SelectItem>
                <SelectItem value="approve">Approved</SelectItem>
                <SelectItem value="reject">Rejected</SelectItem>
                <SelectItem value="comment">Commented</SelectItem>
                <SelectItem value="ai_generate">AI Generated</SelectItem>
                <SelectItem value="upload">Uploaded</SelectItem>
                <SelectItem value="download">Downloaded</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <Select value={userFilter} onValueChange={setUserFilter}>
              <SelectTrigger className="h-9 w-40">
                <SelectValue placeholder="All Users" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users</SelectItem>
                {uniqueUsers.map((user) => (
                  <SelectItem key={user} value={user}>
                    {user}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Log Entries */}
        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="space-y-6 py-2">
            {Object.entries(groupedLogs).map(([group, groupLogs]) => (
              <div key={group}>
                <div className="flex items-center gap-2 mb-4">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {group}
                  </span>
                  <div className="flex-1 h-px bg-border" />
                </div>

                <div className="space-y-3">
                  {groupLogs.map((log) => {
                    const config = getActionConfig(log.action);
                    const Icon = config.icon;

                    return (
                      <div
                        key={log.id}
                        className="flex items-start gap-4 p-4 rounded-xl border border-border hover:border-primary/20 transition-all bg-card"
                      >
                        <div
                          className={cn(
                            'p-2 rounded-xl bg-muted',
                            log.action === 'ai_generate' && 'bg-secondary/10',
                            log.action === 'approve' && 'bg-success/10',
                            log.action === 'reject' && 'bg-destructive/10'
                          )}
                        >
                          <Icon className={cn('h-4 w-4', config.color)} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-1">
                            <p className="text-sm font-medium text-foreground">
                              {log.description}
                            </p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                              <Clock className="h-3 w-3" />
                              {log.timestamp}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                            <div className="flex items-center gap-1.5">
                              {log.user.name === 'AI Assistant' ? (
                                <Sparkles className="h-3 w-3 text-secondary" />
                              ) : (
                                <User className="h-3 w-3" />
                              )}
                              <span>{log.user.name}</span>
                            </div>
                            <Badge
                              variant="outline"
                              className={cn(
                                'text-[10px] h-4 px-1.5',
                                log.user.role === 'manager'
                                  ? 'border-primary/20 text-primary'
                                  : 'border-secondary/20 text-secondary'
                              )}
                            >
                              {log.user.role}
                            </Badge>
                          </div>

                          {log.details && (
                            <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
                              {log.details}
                            </p>
                          )}

                          {log.metadata && (
                            <div className="flex items-center gap-2 mt-2">
                              {Object.entries(log.metadata).map(([key, value]) => (
                                <Badge
                                  key={key}
                                  variant="secondary"
                                  className="text-[10px] h-5"
                                >
                                  {value}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {filteredLogs.length === 0 && (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <History className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground">
                  No activity logs found. Adjust your filters to see more.
                </p>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="flex justify-between items-center pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Showing {filteredLogs.length} of {logs.length} entries
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AuditLogButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn('gap-2', className)}
    >
      <History className="h-4 w-4" />
      Activity Log
    </Button>
  );
}
