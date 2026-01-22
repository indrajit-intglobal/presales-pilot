import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle,
  Clock,
  FileCheck,
  FileX,
  FilePenLine,
  X,
  Check,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useNotifications } from '@/contexts/NotificationContext';
import { formatDistanceToNow } from 'date-fns';

export function NotificationsPanel() {
  const { notifications, unreadCount, markAsRead, deleteNotif } = useNotifications();
  const navigate = useNavigate();

  const getTypeIcon = (type: string) => {
    const icons: Record<string, any> = {
      proposal_submitted: FileCheck,
      proposal_approved: CheckCircle,
      proposal_rejected: FileX,
      changes_requested: FilePenLine,
    };
    return icons[type] || Bell;
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      proposal_submitted: 'text-blue-500 bg-blue-500/10',
      proposal_approved: 'text-green-500 bg-green-500/10',
      proposal_rejected: 'text-red-500 bg-red-500/10',
      changes_requested: 'text-orange-500 bg-orange-500/10',
    };
    return colors[type] || 'text-primary bg-primary/10';
  };

  const handleNotificationClick = (notification: any) => {
    // Mark as read
    if (!notification.read) {
      markAsRead(notification.id);
    }

    // Navigate to the draft/project if metadata exists
    if (notification.metadata?.draft_id) {
      navigate(`/drafts/${notification.metadata.draft_id}`);
    } else if (notification.metadata?.project_id) {
      navigate(`/projects/${notification.metadata.project_id}`);
    }
  };

  const formatTime = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true });
    } catch {
      return dateString;
    }
  };

  const unreadNotifications = notifications.filter((n) => !n.read);
  const allNotifications = notifications;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-xl">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-5 w-5 rounded-full bg-gradient-to-r from-primary to-secondary text-[10px] font-bold text-primary-foreground flex items-center justify-center animate-pulse-subtle">
              {unreadCount}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md glass border-white/10 p-0">
        <SheetHeader className="p-6 pb-4 border-b border-white/5">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="text-xl">Notifications</SheetTitle>
              <SheetDescription>
                {unreadCount > 0 ? `${unreadCount} unread notifications` : 'All caught up!'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <Tabs defaultValue="unread" className="flex flex-col h-[calc(100%-120px)]">
          <TabsList className="w-full justify-start border-b border-white/5 bg-transparent p-0 h-auto rounded-none px-6">
            <TabsTrigger
              value="unread"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-3 gap-2 text-sm"
            >
              Unread
              {unreadCount > 0 && (
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs">
                  {unreadCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="all"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-3 text-sm"
            >
              All
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1">
            <TabsContent value="unread" className="mt-0 p-4 space-y-2">
              {unreadNotifications.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-success/20 to-success/5 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="h-8 w-8 text-success" />
                  </div>
                  <p className="font-medium text-foreground">All caught up!</p>
                  <p className="text-sm text-muted-foreground">No unread notifications</p>
                </div>
              ) : (
                unreadNotifications.map((notification) => {
                  const Icon = getTypeIcon(notification.type);
                  return (
                    <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className="group p-4 rounded-xl border border-white/5 bg-background/50 hover:border-primary/20 transition-all cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn('p-2.5 rounded-xl', getTypeColor(notification.type))}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-foreground text-sm">{notification.title}</p>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsRead(notification.id);
                                }}
                              >
                                <Check className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-destructive hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteNotif(notification.id);
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {notification.message}
                          </p>
                          <p className="text-xs text-muted-foreground mt-2">{formatTime(notification.created_at)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </TabsContent>

            <TabsContent value="all" className="mt-0 p-4 space-y-2">
              {allNotifications.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-muted/20 to-muted/5 flex items-center justify-center mx-auto mb-4">
                    <Bell className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="font-medium text-foreground">No notifications yet</p>
                  <p className="text-sm text-muted-foreground">You'll see notifications here when they arrive</p>
                </div>
              ) : (
                allNotifications.map((notification) => {
                  const Icon = getTypeIcon(notification.type);
                  return (
                    <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={cn(
                        'group p-4 rounded-xl border transition-all cursor-pointer',
                        notification.read
                          ? 'border-white/5 bg-background/30 opacity-60 hover:opacity-100'
                          : 'border-white/5 bg-background/50 hover:border-primary/20'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn('p-2.5 rounded-xl', getTypeColor(notification.type))}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-foreground text-sm">{notification.title}</p>
                            {!notification.read && (
                              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {notification.message}
                          </p>
                          <p className="text-xs text-muted-foreground mt-2">{formatTime(notification.created_at)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}