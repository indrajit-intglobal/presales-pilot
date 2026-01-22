import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle,
  TrendingUp,
  AlertCircle,
  MoreHorizontal,
  Calendar,
  BarChart3,
  Users,
  FileText,
  Eye,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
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
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { analyticsApi, draftsApi, projectsApi } from '@/lib/api';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { ReviewModal } from '@/components/ReviewModal';

interface KPIData {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
}

interface PendingApproval {
  id: string;
  name: string;
  analyst: string;
  client: string;
  projectId: string;
  submittedAt: string;
  priority: 'high' | 'medium' | 'low';
  riskScore: number;
}

interface AnalystPerformance {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  active_projects: number;
  drafts_created: number;
  approved_this_month: number;
  win_rate: number;
  avg_turnaround_days: number;
}

export default function ManagerDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [kpis, setKpis] = useState<KPIData[]>([]);
  const [quickStats, setQuickStats] = useState({
    totalProposals: 0,
    approvedSent: 0,
    pipelineValue: 0,
  });
  const [reviewDraft, setReviewDraft] = useState<PendingApproval | null>(null);
  const [teamPerformance, setTeamPerformance] = useState<AnalystPerformance[]>([]);
  const [timeRange, setTimeRange] = useState<number>(30);

  useEffect(() => {
    fetchDashboardData(timeRange);
  }, [timeRange]);

  const fetchDashboardData = async (days: number) => {
    setIsLoading(true);
    try {
      // Fetch analytics data
      const { data: analyticsData, error: analyticsError } = await analyticsApi.dashboard(days);

      // Fetch pending approvals
      const { data: pendingData, error: pendingError } = await draftsApi.listPending();

      // Fetch all projects for additional stats
      const { data: projectsData } = await projectsApi.list();

      // Fetch team performance
      const { data: teamData, error: teamError } = await analyticsApi.teamPerformance(days);

      if (analyticsError) {
        console.error('Analytics error:', analyticsError);
      }

      if (pendingError) {
        console.error('Pending approvals error:', pendingError);
      }

      if (teamError) {
        console.error('Team performance error:', teamError);
      }

      console.log('Pending data received:', pendingData);

      // Build KPIs from analytics data
      const summary = analyticsData?.summary || {};
      const approvals = analyticsData?.approvals || {};

      const pendingCount = summary.pending_approvals || approvals.pending || 0;
      const approvedCount = approvals.approved || 0;
      const avgWinRate = summary.avg_win_probability || 0;

      // Count high risk projects (win probability < 50)
      const projectsList = projectsData?.projects || [];
      const highRiskCount = projectsList.filter(
        (p: any) => p.status !== 'completed' && (p.win_probability || p.winProbability || 50) < 50
      ).length;

      setKpis([
        {
          title: 'Pending Approvals',
          value: pendingCount.toString(),
          change: 0,
          changeLabel: 'awaiting review',
          icon: Clock,
          gradient: 'from-warning/20 to-warning/5',
        },
        {
          title: 'Approved This Month',
          value: approvedCount.toString(),
          change: approvedCount > 0 ? 15.3 : 0,
          changeLabel: 'vs last month',
          icon: CheckCircle,
          gradient: 'from-success/20 to-success/5',
        },
        {
          title: 'Team Win Rate',
          value: `${Math.round(avgWinRate)}%`,
          change: avgWinRate > 60 ? 5.4 : -2.1,
          changeLabel: 'average probability',
          icon: TrendingUp,
          gradient: 'from-primary/20 to-primary/5',
        },
        {
          title: 'High Risk Proposals',
          value: highRiskCount.toString(),
          change: highRiskCount > 0 ? -25 : 0,
          changeLabel: 'need attention',
          icon: AlertCircle,
          gradient: 'from-destructive/20 to-destructive/5',
        },
      ]);

      // Process pending approvals
      if (pendingData && !pendingError) {
        const formattedApprovals: PendingApproval[] = await Promise.all(
          pendingData.slice(0, 10).map(async (draft: any) => {
            // Get project info for client name
            let clientName = 'Unknown Client';
            let projectName = draft.title || 'Untitled Draft';
            try {
              if (draft.project_id) {
                const { data: project } = await projectsApi.get(draft.project_id);
                if (project) {
                  clientName = project.client || 'Unknown Client';
                  projectName = project.name || draft.title;
                }
              }
            } catch (e) {
              // Ignore errors
            }

            // Determine priority based on risk or word count
            const wordCount = draft.word_count || 0;
            let priority: 'high' | 'medium' | 'low' = 'low';
            if (draft.confidence_score && draft.confidence_score < 60) priority = 'high';
            else if (draft.confidence_score && draft.confidence_score < 75) priority = 'medium';
            else if (wordCount > 2000) priority = 'medium';

            return {
              id: draft.id || draft._id,
              name: projectName,
              analyst: draft.created_by_name || 'Team Member',
              client: clientName,
              projectId: draft.project_id,
              submittedAt: draft.submitted_at
                ? formatDistanceToNow(new Date(draft.submitted_at), { addSuffix: true })
                : 'Recently',
              priority,
              riskScore: 100 - (draft.confidence_score || 75),
            };
          })
        );
        setPendingApprovals(formattedApprovals);
      }

      // Set quick stats
      const totalProjects = projectsList.length;
      const completedProjects = projectsList.filter((p: any) => p.status === 'completed').length;

      setQuickStats({
        totalProposals: totalProjects,
        approvedSent: approvedCount,
        pipelineValue: totalProjects * 50000, // Estimate
      });

      // Set team performance data
      if (teamData && teamData.team_members) {
        setTeamPerformance(teamData.team_members);
      }

    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
      toast.error('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  const getPriorityBadge = (priority: PendingApproval['priority']) => {
    const styles = {
      high: 'bg-destructive/15 text-destructive',
      medium: 'bg-warning/15 text-warning',
      low: 'bg-muted text-muted-foreground',
    };
    return (
      <Badge variant="secondary" className={cn('font-semibold text-xs capitalize', styles[priority])}>
        {priority}
      </Badge>
    );
  };

  const getRiskColor = (score: number) => {
    if (score >= 40) return 'text-destructive';
    if (score >= 25) return 'text-warning';
    return 'text-success';
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading dashboard...</p>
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
            Manager Dashboard
          </h1>
          <p className="text-muted-foreground mt-2">
            Oversee team performance, approvals, and proposal quality.
          </p>
        </div>
        <div className="flex items-center gap-3 animate-slide-up" style={{ animationDelay: '100ms' }}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Calendar className="h-4 w-4" />
                Last {timeRange} days
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setTimeRange(7)}>Last 7 days</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTimeRange(30)}>Last 30 days</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTimeRange(90)}>Last 90 days</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="gradient" className="gap-2" onClick={() => navigate('/analytics')}>
            <BarChart3 className="h-4 w-4" />
            View Analytics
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
              className="card-interactive relative overflow-hidden animate-slide-up"
              style={{ animationDelay: `${(index + 1) * 100}ms` }}
            >
              <div className={cn('absolute inset-0 bg-gradient-to-br opacity-50', kpi.gradient)} />
              <CardContent className="p-6 relative">
                <div className="flex items-start justify-between">
                  <div className="p-3 rounded-xl bg-card shadow-md">
                    <Icon className="h-5 w-5 text-foreground" />
                  </div>
                  {kpi.change !== 0 && (
                    <div
                      className={cn(
                        'flex items-center gap-1 text-sm font-bold px-2 py-1 rounded-full',
                        kpi.change > 0 ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'
                      )}
                    >
                      {kpi.change > 0 ? (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      )}
                      {Math.abs(kpi.change)}%
                    </div>
                  )}
                </div>
                <div className="mt-4">
                  <p className="text-3xl font-bold text-foreground">{kpi.value}</p>
                  <p className="text-sm text-muted-foreground mt-1 font-medium">{kpi.title}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Approvals Table */}
        <Card className="lg:col-span-2 animate-slide-up" style={{ animationDelay: '500ms' }}>
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <CardTitle className="text-xl font-bold">Pending Approvals</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/approvals')} className="font-semibold text-primary">
              View all
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {pendingApprovals.length === 0 ? (
              <div className="text-center py-12 px-6">
                <CheckCircle className="h-12 w-12 text-success mx-auto mb-4" />
                <p className="text-lg font-semibold text-foreground">All caught up!</p>
                <p className="text-sm text-muted-foreground mt-1">No pending approvals at the moment.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                        Proposal
                      </th>
                      <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                        Priority
                      </th>
                      <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                        Risk Score
                      </th>
                      <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                        Submitted
                      </th>
                      <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingApprovals.map((approval) => (
                      <tr
                        key={approval.id}
                        className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer group"
                        onClick={() => navigate(`/projects/${approval.projectId}/compose`)}
                      >
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{approval.name}</p>
                            <p className="text-sm text-muted-foreground">by {approval.analyst} • {approval.client}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">{getPriorityBadge(approval.priority)}</td>
                        <td className="px-6 py-4">
                          <span className={cn('font-bold text-lg', getRiskColor(approval.riskScore))}>
                            {approval.riskScore}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-muted-foreground font-medium">
                          {approval.submittedAt}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="icon-sm" className="rounded-lg">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl">
                              <DropdownMenuItem
                                className="rounded-lg"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/projects/${approval.projectId}/compose`);
                                }}
                              >
                                <Eye className="h-4 w-4 mr-2" />
                                View Proposal
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="rounded-lg text-primary font-semibold"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewDraft(approval);
                                }}
                              >
                                <FileText className="h-4 w-4 mr-2" />
                                Review & Decide
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Team Performance - Real data from API */}
        <Card className="animate-slide-up" style={{ animationDelay: '600ms' }}>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-xl font-bold">Team Performance</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/settings')} className="font-semibold text-primary">
              <Users className="h-4 w-4 mr-1" />
              Manage
            </Button>
          </CardHeader>
          <CardContent>
            {teamPerformance.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                <p className="text-muted-foreground">No team members found</p>
                <p className="text-xs text-muted-foreground mt-1">Add analysts in Settings</p>
              </div>
            ) : (
              <div className="space-y-3">
                {teamPerformance.slice(0, 5).map((analyst) => (
                  <div
                    key={analyst.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/20 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center text-sm font-bold text-primary">
                        {analyst.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{analyst.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {analyst.active_projects} active • {analyst.drafts_created} drafts
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn(
                        'font-bold text-sm',
                        analyst.win_rate >= 70 ? 'text-success' :
                          analyst.win_rate >= 50 ? 'text-warning' : 'text-muted-foreground'
                      )}>
                        {analyst.win_rate}% win
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {analyst.approved_this_month} approved
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-slide-up" style={{ animationDelay: '700ms' }}>
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{quickStats.totalProposals}</p>
              <p className="text-sm text-muted-foreground">Total Projects</p>
            </div>
          </div>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-gradient-to-br from-success/20 to-success/5">
              <CheckCircle className="h-6 w-6 text-success" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{quickStats.approvedSent}</p>
              <p className="text-sm text-muted-foreground">Approved This Month</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Review Modal */}
      {reviewDraft && (
        <ReviewModal
          isOpen={!!reviewDraft}
          onClose={() => setReviewDraft(null)}
          draft={{
            id: reviewDraft.id,
            title: reviewDraft.name,
            projectName: reviewDraft.client,
            analystName: reviewDraft.analyst,
            status: 'pending_approval',
          }}
          onActionComplete={() => {
            fetchDashboardData(timeRange);
          }}
        />
      )}
    </div>
  );
}
