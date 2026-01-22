import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  LayoutDashboard,
  FolderKanban,
  FileEdit,
  FileText,
  BookOpen,
  CheckCircle,
  BarChart3,
  Settings,
  Plus,
  Search,
  Sparkles,
  Users,
  Clock,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();

  const runCommand = useCallback((command: () => void) => {
    onOpenChange(false);
    command();
  }, [onOpenChange]);

  const navigationItems = [
    { icon: LayoutDashboard, label: 'Dashboard', shortcut: 'D', path: '/dashboard' },
    { icon: FolderKanban, label: 'Projects', shortcut: 'P', path: '/projects' },
    { icon: FileEdit, label: 'Drafts', shortcut: 'R', path: '/drafts' },
    { icon: FileText, label: 'Templates', shortcut: 'T', path: '/templates' },
    { icon: BookOpen, label: 'Knowledge Base', shortcut: 'K', path: '/knowledge-base' },
    { icon: CheckCircle, label: 'Approvals', shortcut: 'A', path: '/approvals' },
    { icon: BarChart3, label: 'Analytics', shortcut: 'N', path: '/analytics' },
    { icon: Settings, label: 'Settings', shortcut: 'S', path: '/settings' },
  ];

  const quickActions = [
    { icon: Plus, label: 'New Project', description: 'Create a new proposal project', action: () => navigate('/projects') },
    { icon: FileEdit, label: 'New Draft', description: 'Start a new proposal draft', action: () => navigate('/drafts') },
    { icon: Sparkles, label: 'AI Composer', description: 'Generate proposal with AI', action: () => navigate('/proposal-composer') },
    { icon: Search, label: 'Search Documents', description: 'Search knowledge base', action: () => navigate('/knowledge-base') },
  ];

  const recentItems = [
    { icon: FolderKanban, label: 'Cloud Migration Project', type: 'Project', path: '/projects/1' },
    { icon: FileEdit, label: 'Digital Transformation Proposal', type: 'Draft', path: '/drafts' },
    { icon: BookOpen, label: 'Enterprise Cloud Migration Case Study', type: 'Case Study', path: '/knowledge-base' },
  ];

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Type a command or search..." className="h-14 text-base" />
      <CommandList className="max-h-[400px]">
        <CommandEmpty>
          <div className="py-8 text-center">
            <Zap className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No results found.</p>
          </div>
        </CommandEmpty>
        
        <CommandGroup heading="Quick Actions">
          {quickActions.map((action) => (
            <CommandItem
              key={action.label}
              onSelect={() => runCommand(action.action)}
              className="flex items-center gap-3 py-3 cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
                <action.icon className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-medium">{action.label}</p>
                <p className="text-xs text-muted-foreground">{action.description}</p>
              </div>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Recent">
          {recentItems.map((item) => (
            <CommandItem
              key={item.label}
              onSelect={() => runCommand(() => navigate(item.path))}
              className="flex items-center gap-3 py-3 cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-muted">
                <item.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <p className="font-medium">{item.label}</p>
              </div>
              <Badge variant="outline" className="text-xs border-white/10 bg-white/5">
                {item.type}
              </Badge>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Navigation">
          {navigationItems.map((item) => (
            <CommandItem
              key={item.label}
              onSelect={() => runCommand(() => navigate(item.path))}
              className="flex items-center gap-3 py-2.5 cursor-pointer"
            >
              <item.icon className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1">{item.label}</span>
              <kbd className="pointer-events-none h-6 select-none items-center gap-1 rounded-lg border border-border bg-muted px-2 font-mono text-[10px] font-medium text-muted-foreground hidden sm:inline-flex">
                {item.shortcut}
              </kbd>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}