import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  Clock,
  CheckCircle,
  TrendingUp,
  Plus,
  Upload,
  FileQuestion,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  MoreHorizontal,
  Calendar,
  Sparkles,
  Zap,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { analyticsApi, projectsApi, draftsApi } from '@/lib/api';

interface KPIData {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
}

interface RecentProject {
  id: string;
  name: string;
  client: string;
  status: 'draft' | 'in-progress' | 'review' | 'approved';
  deadline: string;
  winProbability: number;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [timeRange, setTimeRange] = useState('30d');
  const [isLoading, setIsLoading] = useState(true);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([]);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [projectIdToDelete, setProjectIdToDelete] = useState<string | null>(null);
  const [isSingleDeleteOpen, setIsSingleDeleteOpen] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [aiInsights, setAiInsights] = useState<any[]>([]);

  const canDeleteProjects = user?.role === 'manager' || user?.role === 'analyst';

  useEffect(() => {
    const fetchDashboardData = async () => {
      setIsLoading(true);

      // Fetch projects
      const { data: projectsData } = await projectsApi.list(1, 5);
      if (projectsData?.projects) {
        const mapped = projectsData.projects.map((p: any) => ({
          id: p.id,
          name: p.name,
          client: p.client,
          status: p.status || 'draft',
          deadline: p.deadline,
          winProbability: p.win_probability || 0,
        }));
        setRecentProjects(mapped);
      }

      // Fetch analytics dashboard data
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 90 : 365;
      const { data: analytics } = await analyticsApi.dashboard(days);
      if (analytics) {
        setDashboardData(analytics);
      }

      // Fetch pending approvals for managers
      if (user?.role === 'manager') {
        const { data: pending } = await draftsApi.listPending();
        if (pending) {
          setPendingApprovals(Array.isArray(pending) ? pending.slice(0, 3) : []);
        }
      }

      // Fetch AI insights
      const { data: insights } = await analyticsApi.getInsights();
      if (insights?.insights) {
        setAiInsights(insights.insights);
      }

      setIsLoading(false);
    };

    fetchDashboardData();
  }, [user?.role, timeRange]);

  const kpis: KPIData[] = [
    {
      title: 'Active Projects',
      value: dashboardData?.active_projects?.toString() || recentProjects.length.toString(),
      change: dashboardData?.projects_change || 0,
      changeLabel: 'vs last month',
      icon: FolderKanban,
      gradient: 'from-primary/20 to-primary/5',
    },
    {
      title: 'Pending Approvals',
      value: dashboardData?.pending_approvals?.toString() || pendingApprovals.length.toString(),
      change: dashboardData?.approvals_change || 0,
      changeLabel: 'vs last week',
      icon: Clock,
      gradient: 'from-warning/20 to-warning/5',
    },
    {
      title: 'Avg Turnaround',
      value: dashboardData?.avg_turnaround || '-- days',
      change: dashboardData?.turnaround_change || 0,
      changeLabel: 'improvement',
      icon: CheckCircle,
      gradient: 'from-success/20 to-success/5',
    },
    {
      title: 'Win Rate',
      value: dashboardData?.win_rate ? `${dashboardData.win_rate}%` : '--%',
      change: dashboardData?.win_rate_change || 0,
      changeLabel: 'vs last quarter',
      icon: TrendingUp,
      gradient: 'from-secondary/20 to-secondary/5',
    },
  ];

  const getStatusBadge = (status: RecentProject['status']) => {
    const styles = {
      draft: 'bg-muted text-muted-foreground',
      'in-progress': 'bg-primary/15 text-primary',
      review: 'bg-warning/15 text-warning',
      approved: 'bg-success/15 text-success',
    };
    const labels = {
      draft: 'Draft',
      'in-progress': 'In Progress',
      review: 'In Review',
      approved: 'Approved',
    };
    return (
      <Badge variant="secondary" className={cn('font-semibold text-xs', styles[status])}>
        {labels[status]}
      </Badge>
    );
  };

  const getWinProbabilityColor = (probability: number) => {
    if (probability >= 80) return 'text-success';
    if (probability >= 60) return 'text-warning';
    return 'text-destructive';
  };

  const toggleProjectSelection = (projectId: string, nextChecked: boolean) => {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);
      if (nextChecked) next.add(projectId);
      else next.delete(projectId);
      return next;
    });
  };

  const toggleSelectAll = (nextChecked: boolean) => {
    setSelectedProjectIds(() => {
      if (!nextChecked) return new Set();
      return new Set(recentProjects.map((p) => p.id));
    });
  };

  const openSingleDelete = (projectId: string) => {
    setProjectIdToDelete(projectId);
    setIsSingleDeleteOpen(true);
  };

  const deleteSingleProject = async () => {
    if (!projectIdToDelete) return;
    setIsDeleting(true);
    try {
      await projectsApi.delete(projectIdToDelete);
      setRecentProjects((prev) => prev.filter((p) => p.id !== projectIdToDelete));
      setSelectedProjectIds((prev) => {
        const next = new Set(prev);
        next.delete(projectIdToDelete);
        return next;
      });
      setIsSingleDeleteOpen(false);
      setProjectIdToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const deleteSelectedProjects = async () => {
    const ids = Array.from(selectedProjectIds);
    if (ids.length === 0) return;
    setIsDeleting(true);
    try {
      await Promise.all(ids.map((id) => projectsApi.delete(id)));
      setRecentProjects((prev) => prev.filter((p) => !selectedProjectIds.has(p.id)));
      setSelectedProjectIds(new Set());
      setIsBulkDeleteOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-8">
        <div className="h-10 w-72 skeleton" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 skeleton" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-[400px] skeleton" />
          <div className="h-[400px] skeleton" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 mesh-bg min-h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="animate-slide-up">
          <h1 className="text-3xl font-bold text-foreground">
            Welcome back, {user?.name.split(' ')[0]} 👋
          </h1>
          <p className="text-muted-foreground mt-2">
            Here's what's happening with your proposals today.
          </p>
        </div>
        <div className="flex items-center gap-3 animate-slide-up" style={{ animationDelay: '100ms' }}>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[180px] bg-background/50 border-white/10">
              <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="gradient" className="gap-2" onClick={() => navigate('/projects/new')}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi, index) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.title}
              className="card-interactive relative overflow-hidden animate-slide-up border-none shadow-md group"
              style={{ animationDelay: `${(index + 1) * 100}ms` }}
            >
              <div className={cn('absolute inset-0 bg-gradient-to-br opacity-5 transition-opacity duration-300 group-hover:opacity-10', kpi.gradient)} />
              <CardContent className="p-6 relative z-10">
                <div className="flex items-start justify-between mb-4">
                  <div className={cn("p-3 rounded-2xl shadow-sm bg-background/50 backdrop-blur-sm ring-1 ring-inset ring-white/10")}>
                    <Icon className="h-5 w-5 text-foreground" />
                  </div>
                  <div
                    className={cn(
                      'flex items-center gap-1 text-[13px] font-bold px-2.5 py-1 rounded-full backdrop-blur-sm border',
                      kpi.change > 0
                        ? 'bg-success/10 text-success border-success/20'
                        : 'bg-destructive/10 text-destructive border-destructive/20'
                    )}
                  >
                    {kpi.change > 0 ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                    {Math.abs(kpi.change)}%
                  </div>
                </div>
                <div>
                  <p className="text-[32px] font-bold tracking-tight text-foreground leading-none mb-1">{kpi.value}</p>
                  <p className="text-sm text-muted-foreground font-medium flex items-center gap-2">
                    {kpi.title}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Projects Table */}
        <Card className="lg:col-span-2 animate-slide-up" style={{ animationDelay: '500ms' }}>
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div className="flex items-center gap-3">
              <CardTitle className="text-xl font-bold">Recent Projects</CardTitle>
              {canDeleteProjects && selectedProjectIds.size > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  className="gap-2"
                  onClick={() => setIsBulkDeleteOpen(true)}
                  disabled={isDeleting}
                >
                  {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Delete selected ({selectedProjectIds.size})
                </Button>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')} className="font-semibold text-primary">
              View all
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {canDeleteProjects && (
                      <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4 w-[48px]">
                        <div onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={
                              recentProjects.length > 0 && selectedProjectIds.size === recentProjects.length
                            }
                            onCheckedChange={(checked) => toggleSelectAll(checked === true)}
                            aria-label="Select all projects"
                          />
                        </div>
                      </th>
                    )}
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Project
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Status
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Deadline
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Win Prob.
                    </th>
                    <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentProjects.map((project) => (
                    <tr
                      key={project.id}
                      className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer group"
                      onClick={() => navigate(`/projects/${project.id}`)}
                    >
                      {canDeleteProjects && (
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedProjectIds.has(project.id)}
                            onCheckedChange={(checked) => toggleProjectSelection(project.id, checked === true)}
                            aria-label={`Select project ${project.name}`}
                          />
                        </td>
                      )}
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{project.name}</p>
                          <p className="text-sm text-muted-foreground">{project.client}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">{getStatusBadge(project.status)}</td>
                      <td className="px-6 py-4 text-sm text-muted-foreground font-medium">
                        {new Date(project.deadline).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            'font-bold text-lg',
                            getWinProbabilityColor(project.winProbability)
                          )}
                        >
                          {project.winProbability}%
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon-sm" className="rounded-lg">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl">
                            <DropdownMenuItem className="rounded-lg" onClick={() => navigate(`/projects/${project.id}`)}>
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem className="rounded-lg" onClick={() => navigate(`/projects/${project.id}/edit`)}>
                              Edit Project
                            </DropdownMenuItem>
                            <DropdownMenuItem className="rounded-lg" onClick={() => navigate(`/projects/${project.id}/generate`)}>
                              Generate Proposal
                            </DropdownMenuItem>
                            {canDeleteProjects && (
                              <DropdownMenuItem
                                className="rounded-lg text-destructive focus:text-destructive"
                                onClick={() => openSingleDelete(project.id)}
                              >
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <AlertDialog open={isSingleDeleteOpen} onOpenChange={setIsSingleDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete project?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the project.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  void deleteSingleProject();
                }}
                disabled={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={isBulkDeleteOpen} onOpenChange={setIsBulkDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete selected projects?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the selected projects.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  void deleteSelectedProjects();
                }}
                disabled={isDeleting || selectedProjectIds.size === 0}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : `Delete (${selectedProjectIds.size})`}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Quick Actions */}
        <Card className="animate-slide-up" style={{ animationDelay: '600ms' }}>
          <CardHeader>
            <CardTitle className="text-xl font-bold">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start gap-4 h-14 hover:border-primary/30"
              onClick={() => navigate('/projects/new')}
            >
              <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
                <Upload className="h-4 w-4 text-primary" />
              </div>
              <div className="text-left">
                <p className="font-semibold">Upload New RFP</p>
                <p className="text-xs text-muted-foreground">Start a new project</p>
              </div>
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start gap-4 h-14 hover:border-secondary/30"
              onClick={() => navigate('/projects')}
            >
              <div className="p-2 rounded-xl bg-gradient-to-br from-secondary/20 to-secondary/5">
                <FileQuestion className="h-4 w-4 text-secondary" />
              </div>
              <div className="text-left">
                <p className="font-semibold">Generate Questionnaire</p>
                <p className="text-xs text-muted-foreground">Create discovery questions</p>
              </div>
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start gap-4 h-14 hover:border-accent/30"
              onClick={() => navigate('/drafts')}
            >
              <div className="p-2 rounded-xl bg-gradient-to-br from-accent/20 to-accent/5">
                <FileText className="h-4 w-4 text-accent" />
              </div>
              <div className="text-left">
                <p className="font-semibold">Start Proposal Draft</p>
                <p className="text-xs text-muted-foreground">Begin writing</p>
              </div>
            </Button>

            <div className="pt-4 mt-4 border-t border-border">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/5 border border-primary/20 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-radial from-primary/20 to-transparent rounded-full blur-2xl" />
                <div className="relative">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary to-secondary">
                      <Zap className="h-3.5 w-3.5 text-white" />
                    </div>
                    <span className="text-sm font-bold">AI Insights</span>
                  </div>
                  {aiInsights.length > 0 ? (
                    <>
                      <p className="text-sm text-muted-foreground">
                        {aiInsights[0].message}
                      </p>
                      <Button
                        variant="link"
                        className="p-0 h-auto mt-3 text-primary font-semibold"
                        onClick={() => navigate(aiInsights[0].link)}
                      >
                        <Sparkles className="h-3.5 w-3.5 mr-1" />
                        {aiInsights[0].action} →
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Loading insights...
                    </p>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Manager-specific Approvals Summary */}
      {user?.role === 'manager' && (
        <Card className="animate-slide-up" style={{ animationDelay: '700ms' }}>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-xl font-bold">Pending Approvals</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/approvals')} className="font-semibold text-primary">
              View all
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {pendingApprovals.length > 0 ? pendingApprovals.map((item: any, index: number) => (
                <div
                  key={item.id || index}
                  className="p-5 rounded-2xl border border-border hover:border-primary/30 hover:shadow-lg transition-all cursor-pointer group"
                  onClick={() => navigate('/approvals')}
                >
                  <p className="font-semibold text-foreground mb-1 group-hover:text-primary transition-colors">{item.title || 'Untitled Draft'}</p>
                  <p className="text-sm text-muted-foreground">by {item.submitted_by || 'Unknown'}</p>
                  <p className="text-xs text-muted-foreground mt-2 font-medium">
                    {item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : 'Recently'}
                  </p>
                </div>
              )) : (
                <p className="text-muted-foreground col-span-3 text-center py-4">No pending approvals</p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}