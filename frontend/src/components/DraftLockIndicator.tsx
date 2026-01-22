import { useState, useEffect } from 'react';
import { Lock, Unlock, Clock, CheckCircle, User, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { usersApi } from '@/lib/api';

// ... (previous DraftLockIndicator code remains same, only imports changed at top)

interface DraftLockIndicatorProps {
  isLocked: boolean;
  lockedBy?: string;
  lockedAt?: string;
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'changes_requested';
  onUnlock?: () => void;
  canUnlock?: boolean;
}

export function DraftLockIndicator({
  isLocked,
  lockedBy,
  lockedAt,
  status,
  onUnlock,
  canUnlock = false,
}: DraftLockIndicatorProps) {
  if (!isLocked) return null;

  const getStatusConfig = () => {
    switch (status) {
      case 'pending':
        return {
          icon: Clock,
          label: 'Pending Review',
          className: 'bg-warning/10 text-warning border-warning/20',
        };
      case 'approved':
        return {
          icon: CheckCircle,
          label: 'Approved',
          className: 'bg-success/10 text-success border-success/20',
        };
      case 'rejected':
        return {
          icon: Lock,
          label: 'Rejected',
          className: 'bg-destructive/10 text-destructive border-destructive/20',
        };
      case 'changes_requested':
        return {
          icon: Clock,
          label: 'Changes Requested',
          className: 'bg-warning/10 text-warning border-warning/20',
        };
      default:
        return {
          icon: Lock,
          label: 'Locked',
          className: 'bg-muted text-muted-foreground border-border',
        };
    }
  };

  const config = getStatusConfig();
  const StatusIcon = config.icon;

  return (
    <div className="flex items-center gap-3">
      <Badge
        variant="outline"
        className={cn('gap-1.5 font-medium', config.className)}
      >
        <StatusIcon className="h-3 w-3" />
        {config.label}
      </Badge>

      {lockedBy && lockedAt && (
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-help">
              <Lock className="h-3 w-3" />
              <span>Submitted {lockedAt}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5" />
                <span>Submitted by {lockedBy}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                This draft is locked for editing
              </p>
            </div>
          </TooltipContent>
        </Tooltip>
      )}

      {canUnlock && onUnlock && status !== 'approved' && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onUnlock}
          className="gap-1.5 text-xs h-7"
        >
          <Unlock className="h-3 w-3" />
          Unlock for Editing
        </Button>
      )}
    </div>
  );
}

interface SubmitLockDialogContentProps {
  onConfirm: (reviewerId: string) => void;
  onCancel: () => void;
}

export function SubmitLockConfirmation({
  onConfirm,
  onCancel,
}: SubmitLockDialogContentProps) {
  const [managers, setManagers] = useState<{ id: string; name: string }[]>([]);
  const [selectedManager, setSelectedManager] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchManagers = async () => {
      try {
        const { data } = await usersApi.list('manager');
        if (data) {
          setManagers(data);
          // Auto-select if there's only one manager
          if (data.length === 1) {
            setSelectedManager(data[0].id);
          }
        }
      } catch (error) {
        console.error('Failed to fetch managers:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchManagers();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <div className="p-3 rounded-xl bg-warning/10">
          <Lock className="h-6 w-6 text-warning" />
        </div>
        <div className="space-y-1">
          <h3 className="font-semibold text-foreground">
            Submit for Review?
          </h3>
          <p className="text-sm text-muted-foreground">
            Once submitted, this draft will be locked for editing until a
            manager reviews it.
          </p>
        </div>
      </div>

      <div className="space-y-3 p-4 rounded-lg bg-muted/50 border border-border">
        <Label className="text-sm font-medium">Select Reviewer</Label>
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground h-9 px-3 border rounded-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading managers...
          </div>
        ) : (
          <Select value={selectedManager} onValueChange={setSelectedManager}>
            <SelectTrigger className="w-full bg-background">
              <SelectValue placeholder="Choose a manager to review..." />
            </SelectTrigger>
            <SelectContent>
              {managers.length > 0 ? (
                managers.map((manager) => (
                  <SelectItem key={manager.id} value={manager.id}>
                    {manager.name}
                  </SelectItem>
                ))
              ) : (
                <div className="p-2 text-sm text-muted-foreground text-center">
                  No managers found
                </div>
              )}
            </SelectContent>
          </Select>
        )}
        <p className="text-xs text-muted-foreground">
          The selected manager will be notified to review this proposal.
        </p>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="gradient"
          onClick={() => onConfirm(selectedManager)}
          className="gap-2"
          disabled={!selectedManager || isLoading}
        >
          <Lock className="h-4 w-4" />
          Submit & Lock
        </Button>
      </div>
    </div>
  );
}
