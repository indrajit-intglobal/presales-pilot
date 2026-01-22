import { useState } from 'react';
import {
  GitCompare,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  Plus,
  Minus,
  ArrowRight,
  User,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

export interface DiffChange {
  id: string;
  section: string;
  type: 'addition' | 'deletion' | 'modification';
  originalText?: string;
  newText: string;
  author: 'ai' | 'analyst';
  timestamp: string;
}

export interface DiffViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposalTitle: string;
  version: number;
  changes?: DiffChange[];
}

export function DiffViewer({
  open,
  onOpenChange,
  proposalTitle,
  version,
  changes = [],
}: DiffViewerProps) {
  const [showAiChanges, setShowAiChanges] = useState(true);
  const [showAnalystChanges, setShowAnalystChanges] = useState(true);
  const [expandedSections, setExpandedSections] = useState<string[]>(
    [...new Set(changes.map(c => c.section))]
  );

  const toggleSection = (section: string) => {
    setExpandedSections((prev) =>
      prev.includes(section)
        ? prev.filter((s) => s !== section)
        : [...prev, section]
    );
  };

  const filteredChanges = changes.filter((change) => {
    if (change.author === 'ai' && !showAiChanges) return false;
    if (change.author === 'analyst' && !showAnalystChanges) return false;
    return true;
  });

  const groupedChanges = filteredChanges.reduce((acc, change) => {
    if (!acc[change.section]) {
      acc[change.section] = [];
    }
    acc[change.section].push(change);
    return acc;
  }, {} as Record<string, DiffChange[]>);

  const getChangeIcon = (type: DiffChange['type']) => {
    switch (type) {
      case 'addition':
        return <Plus className="h-3.5 w-3.5 text-success" />;
      case 'deletion':
        return <Minus className="h-3.5 w-3.5 text-destructive" />;
      case 'modification':
        return <ArrowRight className="h-3.5 w-3.5 text-warning" />;
    }
  };

  const getChangeLabel = (type: DiffChange['type']) => {
    switch (type) {
      case 'addition':
        return 'Added';
      case 'deletion':
        return 'Removed';
      case 'modification':
        return 'Modified';
    }
  };

  const stats = {
    additions: changes.filter((c) => c.type === 'addition').length,
    deletions: changes.filter((c) => c.type === 'deletion').length,
    modifications: changes.filter((c) => c.type === 'modification').length,
    aiChanges: changes.filter((c) => c.author === 'ai').length,
    analystChanges: changes.filter((c) => c.author === 'analyst').length,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-primary" />
            Change Review
          </DialogTitle>
          <DialogDescription>
            Review changes between AI suggestions and analyst edits for{' '}
            <span className="font-medium text-foreground">{proposalTitle}</span>{' '}
            (v{version})
          </DialogDescription>
        </DialogHeader>

        {/* Stats Bar */}
        <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/30 border border-border">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-success/10 text-success border-success/20 gap-1"
            >
              <Plus className="h-3 w-3" />
              {stats.additions} added
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-destructive/10 text-destructive border-destructive/20 gap-1"
            >
              <Minus className="h-3 w-3" />
              {stats.deletions} removed
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-warning/10 text-warning border-warning/20 gap-1"
            >
              <ArrowRight className="h-3 w-3" />
              {stats.modifications} modified
            </Badge>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-6 py-2">
          <div className="flex items-center gap-2">
            <Switch
              id="showAi"
              checked={showAiChanges}
              onCheckedChange={setShowAiChanges}
            />
            <Label htmlFor="showAi" className="flex items-center gap-1.5 cursor-pointer">
              <Sparkles className="h-3.5 w-3.5 text-secondary" />
              AI Changes ({stats.aiChanges})
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="showAnalyst"
              checked={showAnalystChanges}
              onCheckedChange={setShowAnalystChanges}
            />
            <Label htmlFor="showAnalyst" className="flex items-center gap-1.5 cursor-pointer">
              <User className="h-3.5 w-3.5 text-primary" />
              Analyst Changes ({stats.analystChanges})
            </Label>
          </div>
        </div>

        {/* Changes List */}
        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="space-y-4 py-2">
            {Object.entries(groupedChanges).map(([section, sectionChanges]) => (
              <Collapsible
                key={section}
                open={expandedSections.includes(section)}
                onOpenChange={() => toggleSection(section)}
              >
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-between h-auto py-3 px-4 rounded-xl border border-border hover:border-primary/20"
                  >
                    <div className="flex items-center gap-3">
                      {expandedSections.includes(section) ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      <span className="font-medium">{section}</span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {sectionChanges.length} changes
                    </Badge>
                  </Button>
                </CollapsibleTrigger>

                <CollapsibleContent className="pt-3 space-y-3">
                  {sectionChanges.map((change) => (
                    <div
                      key={change.id}
                      className={cn(
                        'p-4 rounded-xl border ml-6',
                        change.type === 'addition' &&
                        'border-success/20 bg-success/5',
                        change.type === 'deletion' &&
                        'border-destructive/20 bg-destructive/5',
                        change.type === 'modification' &&
                        'border-warning/20 bg-warning/5'
                      )}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {getChangeIcon(change.type)}
                          <Badge
                            variant="secondary"
                            className={cn(
                              'text-xs',
                              change.type === 'addition' &&
                              'bg-success/10 text-success',
                              change.type === 'deletion' &&
                              'bg-destructive/10 text-destructive',
                              change.type === 'modification' &&
                              'bg-warning/10 text-warning'
                            )}
                          >
                            {getChangeLabel(change.type)}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-xs gap-1',
                              change.author === 'ai'
                                ? 'border-secondary/20 text-secondary'
                                : 'border-primary/20 text-primary'
                            )}
                          >
                            {change.author === 'ai' ? (
                              <Sparkles className="h-3 w-3" />
                            ) : (
                              <User className="h-3 w-3" />
                            )}
                            {change.author === 'ai' ? 'AI' : 'Analyst'}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {change.timestamp}
                        </div>
                      </div>

                      {change.type === 'modification' && change.originalText && (
                        <div className="space-y-2">
                          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                            <p className="text-sm text-muted-foreground line-through">
                              {change.originalText}
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-success/10 border border-success/20">
                            <p className="text-sm text-foreground">
                              {change.newText}
                            </p>
                          </div>
                        </div>
                      )}

                      {change.type === 'addition' && (
                        <div className="p-3 rounded-lg bg-success/10 border border-success/20">
                          <p className="text-sm text-foreground">
                            {change.newText}
                          </p>
                        </div>
                      )}

                      {change.type === 'deletion' && change.originalText && (
                        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                          <p className="text-sm text-muted-foreground line-through">
                            {change.originalText}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>
            ))}

            {filteredChanges.length === 0 && (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <EyeOff className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground">
                  No changes to display. Adjust your filters to see more.
                </p>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button variant="gradient" className="gap-2">
            <Eye className="h-4 w-4" />
            View Full Proposal
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DiffViewerButton({
  onClick,
  changeCount = 0,
  className,
}: {
  onClick: () => void;
  changeCount?: number;
  className?: string;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className={cn('gap-2', className)}
    >
      <GitCompare className="h-4 w-4" />
      View Changes
      {changeCount > 0 && (
        <Badge variant="secondary" className="ml-1 text-xs h-5 px-1.5">
          {changeCount}
        </Badge>
      )}
    </Button>
  );
}
