import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, HelpCircle, ChevronDown, LogOut, User, Settings, Command, Sun, Moon, Monitor, Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';
import { NotificationsPanel } from '@/components/NotificationsPanel';
import { CommandPalette } from '@/components/CommandPalette';

export function TopNav() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [searchFocused, setSearchFocused] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Handle keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  return (
    <>
      <header className="h-[72px] border-b border-border/60 bg-background/80 backdrop-blur-xl px-8 flex items-center justify-between sticky top-0 z-50 transition-all duration-300">
        {/* Logo */}
        <div className="flex items-center gap-3 group cursor-pointer">
          <div className="relative">
            {/* Glow effect */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary via-secondary to-accent opacity-60 blur-lg group-hover:opacity-80 transition-opacity duration-500" />
            {/* Main logo container */}
            <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-primary via-primary/90 to-secondary flex items-center justify-center shadow-lg overflow-hidden">
              {/* Animated shine effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
              {/* Rocket icon */}
              <Rocket className="h-5 w-5 text-primary-foreground rotate-45 group-hover:scale-110 transition-transform duration-300" />
            </div>
          </div>
          <div className="hidden sm:flex flex-col">
            <div className="flex items-center gap-1">
              <span className="font-bold text-lg bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text text-transparent">
                Presale
              </span>
              <span className="font-bold text-lg bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Pilot
              </span>
            </div>
            <span className="text-[10px] font-semibold text-muted-foreground tracking-widest uppercase">
              by Indus Net Technologies
            </span>
          </div>
        </div>

        {/* Global Search - Opens Command Palette */}
        <div className="flex-1 max-w-xl mx-8">
          <div
            className={cn(
              'relative transition-all duration-300 cursor-pointer',
              searchFocused && 'scale-[1.02]'
            )}
            onClick={() => setCommandOpen(true)}
          >
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search projects, RFPs, case studies..."
              className="pl-11 pr-20 bg-muted/50 border-2 border-transparent focus:border-primary/30 focus:bg-background h-11 rounded-xl cursor-pointer"
              onFocus={() => {
                setSearchFocused(true);
                setCommandOpen(true);
              }}
              onBlur={() => setSearchFocused(false)}
              readOnly
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none hidden sm:inline-flex h-6 select-none items-center gap-1 rounded-lg border border-border bg-muted px-2 font-mono text-[10px] font-medium text-muted-foreground">
              <Command className="h-3 w-3" />K
            </kbd>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-xl relative overflow-hidden">
                <Sun className={cn(
                  "h-5 w-5 transition-all duration-300",
                  resolvedTheme === 'dark' ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
                )} />
                <Moon className={cn(
                  "absolute h-5 w-5 transition-all duration-300",
                  resolvedTheme === 'dark' ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"
                )} />
                <span className="sr-only">Toggle theme</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem onClick={() => setTheme('light')} className="rounded-lg gap-2">
                <Sun className="h-4 w-4" />
                <span className={cn(theme === 'light' && 'font-semibold text-primary')}>Light</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('dark')} className="rounded-lg gap-2">
                <Moon className="h-4 w-4" />
                <span className={cn(theme === 'dark' && 'font-semibold text-primary')}>Dark</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('system')} className="rounded-lg gap-2">
                <Monitor className="h-4 w-4" />
                <span className={cn(theme === 'system' && 'font-semibold text-primary')}>System</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Notifications */}
          <NotificationsPanel />

          {/* Help */}
          <Button variant="ghost" size="icon" className="rounded-xl">
            <HelpCircle className="h-5 w-5" />
          </Button>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 pl-2 pr-3 rounded-xl">
                <Avatar className="h-9 w-9 ring-2 ring-primary/20">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback className="bg-gradient-to-br from-primary to-secondary text-primary-foreground text-xs font-bold">
                    {user ? getInitials(user.name) : 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden md:flex flex-col items-start">
                  <span className="text-sm font-semibold">{user?.name}</span>
                  <Badge variant="secondary" className="text-[10px] px-2 py-0 h-4 capitalize bg-primary/10 text-primary font-semibold">
                    {user?.role}
                  </Badge>
                </div>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="font-bold">{user?.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">{user?.email}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="rounded-lg" onClick={() => navigate('/profile')}>
                <User className="mr-2 h-4 w-4" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg" onClick={() => navigate('/settings')}>
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive rounded-lg">
                <LogOut className="mr-2 h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Command Palette */}
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </>
  );
}