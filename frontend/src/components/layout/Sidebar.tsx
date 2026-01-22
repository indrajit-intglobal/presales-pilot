import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  BookOpen,
  FileText,
  FileEdit,
  CheckCircle,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Lightbulb,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  roles?: ('analyst' | 'manager')[];
  badge?: number;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
  { label: 'Projects', icon: FolderKanban, href: '/projects' },
  { label: 'Knowledge Base', icon: BookOpen, href: '/knowledge-base' },
  { label: 'Case Studies', icon: Lightbulb, href: '/case-studies', roles: ['analyst'] },
  { label: 'Templates', icon: FileText, href: '/templates' },
  { label: 'Drafts', icon: FileEdit, href: '/drafts', roles: ['analyst'] },
  { label: 'Approvals', icon: CheckCircle, href: '/approvals', roles: ['manager'], badge: 3 },
  { label: 'Analytics', icon: BarChart3, href: '/analytics', roles: ['manager'] },
  { label: 'Settings', icon: Settings, href: '/settings', roles: ['manager'] },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  const filteredNavItems = navItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <aside
      className={cn(
        'h-[calc(100vh-72px)] bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-300 ease-out flex-shrink-0',
        collapsed ? 'w-[72px]' : 'w-[260px]'
      )}
    >
      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto custom-scrollbar">
        {filteredNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.href ||
            (item.href !== '/dashboard' && location.pathname.startsWith(item.href));

          return (
            <NavLink
              key={item.href}
              to={item.href}
              preventScrollReset
              className={cn(
                'flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group relative',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-md'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground'
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-full bg-gradient-to-b from-primary to-secondary" />
              )}
              <Icon
                className={cn(
                  'h-5 w-5 flex-shrink-0 transition-all duration-200',
                  isActive ? 'text-primary' : 'text-sidebar-foreground group-hover:text-primary'
                )}
              />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate font-medium">{item.label}</span>
                  {item.badge && (
                    <span className="h-5 min-w-5 px-1.5 rounded-full bg-gradient-to-r from-primary to-secondary text-primary-foreground text-xs font-bold flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
              {collapsed && item.badge && (
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-gradient-to-r from-primary to-secondary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* AI Assistant Promo */}
      {!collapsed && (
        <div className="p-3">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-primary/20 via-secondary/15 to-accent/10 border border-primary/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-radial from-primary/20 to-transparent rounded-full blur-2xl" />
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary to-secondary">
                  <Zap className="h-3.5 w-3.5 text-white" />
                </div>
                <span className="text-sm font-bold text-sidebar-accent-foreground">AI Assistant</span>
              </div>
              <p className="text-xs text-sidebar-foreground mb-3">
                Get intelligent suggestions for your proposals
              </p>
              <Button size="sm" variant="gradient" className="w-full text-xs font-bold">
                <Sparkles className="h-3.5 w-3.5" />
                Try AI Features
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Collapse Toggle */}
      <div className="p-3 border-t border-sidebar-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className="w-full justify-center text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent/50"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4 mr-2" />
              <span>Collapse</span>
            </>
          )}
        </Button>
      </div>
    </aside>
  );
}