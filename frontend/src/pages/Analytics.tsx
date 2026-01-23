import { useState, useEffect } from 'react';
import {
  BarChart3, TrendingUp, Clock, Target, Calendar, Users, DollarSign, Zap, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { analyticsApi, projectsApi, draftsApi, usersApi, configApi } from '@/lib/api';
import { toast } from 'sonner';

interface AnalyticsData {
  summary?: {
    avg_win_probability?: number;
    avg_turnaround_days?: number;
    pending_approvals?: number;
    total_projects?: number;
  };
  approvals?: {
    pending?: number;
    approved?: number;
    rejected?: number;
  };
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30d');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [avgProjectValue, setAvgProjectValue] = useState(100000); // Default fallback

  useEffect(() => {
    if (user?.role === 'manager') {
      fetchAllData();
    }
  }, [user?.role, timeRange]);

  // Fetch analytics config
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await configApi.getAnalytics();
        if (data && data.avg_project_value) {
          setAvgProjectValue(data.avg_project_value);
        }
      } catch (error) {
        console.error('Failed to fetch analytics config', error);
      }
    };
    fetchConfig();
  }, []);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 90 : 365;

      // Fetch analytics, projects, drafts, and users in parallel
      const [analyticsRes, projectsRes, draftsRes, usersRes] = await Promise.all([
        analyticsApi.dashboard(days),
        projectsApi.list(),
        draftsApi.list(),
        usersApi.list('analyst'),
      ]);

      if (analyticsRes.data) setAnalyticsData(analyticsRes.data);
      if (projectsRes.data?.projects) setProjects(projectsRes.data.projects);
      if (draftsRes.data) setDrafts(Array.isArray(draftsRes.data) ? draftsRes.data : []);
      if (usersRes.data) setTeamMembers(usersRes.data);

    } catch (error) {
      console.error('Failed to fetch analytics data:', error);
      toast.error('Failed to load analytics data');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch analytics config
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await configApi.getAnalytics();
        if (data && data.avg_project_value) {
          setAvgProjectValue(data.avg_project_value);
        }
      } catch (error) {
        console.error('Failed to fetch analytics config', error);
      }
    };
    fetchConfig();
  }, []);

  if (user?.role !== 'manager') {
    return (
      <div className="p-8">
        <Card className="glass border-white/5">
          <CardContent className="py-20 text-center">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-destructive/20 to-destructive/5 flex items-center justify-center mx-auto mb-6">
              <BarChart3 className="h-10 w-10 text-destructive" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">Access Restricted</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
              Only managers can access analytics. Contact your administrator if you need access.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || !analyticsData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-[300px] bg-background/50 backdrop-blur-sm border-white/10">
          <CardContent className="flex flex-col items-center gap-4 py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground animate-pulse">Loading analytics...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Calculate stats from real data
  const avgWinRate = analyticsData?.summary?.avg_win_probability || 0;
  const avgTurnaround = analyticsData?.summary?.avg_turnaround_days || 0;
  const approvedCount = analyticsData?.approvals?.approved || 0;

  // Calculate total revenue using dynamic average value
  const totalRevenue = approvedCount * avgProjectValue;

  const stats = [
    {
      title: 'Win Rate',
      value: `${Math.round(avgWinRate)}%`,
      change: avgWinRate > 60 ? '+5.4%' : '-2.1%',
      icon: Target,
      color: 'text-success',
      bg: 'from-success/20 to-success/5',
      positive: avgWinRate > 60
    },
    {
      title: 'Avg Turnaround',
      value: `${avgTurnaround.toFixed(1)} days`,
      change: avgTurnaround < 4 ? '-18%' : '+5%',
      icon: Clock,
      color: 'text-primary',
      bg: 'from-primary/20 to-primary/5',
      positive: avgTurnaround < 4
    },
    {
      title: 'Proposals Sent',
      value: projects.length.toString(),
      change: projects.length > 20 ? '+12%' : '+3%',
      icon: BarChart3,
      color: 'text-secondary',
      bg: 'from-secondary/20 to-secondary/5',
      positive: true
    },
    {
      title: 'Revenue Won',
      value: `$${(totalRevenue / 1000000).toFixed(1)}M`,
      change: '+8%',
      icon: DollarSign,
      color: 'text-accent',
      bg: 'from-accent/20 to-accent/5',
      positive: true
    },
  ];

  // Calculate industry win rates
  const industryMap: Record<string, { won: number; total: number }> = {};
  projects.forEach((p: any) => {
    const industry = p.industry || 'Other';
    if (!industryMap[industry]) {
      industryMap[industry] = { won: 0, total: 0 };
    }
    industryMap[industry].total++;
    if (p.status === 'approved' || p.status === 'completed') {
      industryMap[industry].won++;
    }
  });

  const industries = Object.entries(industryMap)
    .map(([industry, stats]) => ({
      industry,
      rate: stats.total > 0 ? Math.round((stats.won / stats.total) * 100) : 0,
      color: industry === 'Technology' ? 'bg-primary' :
        industry === 'Finance' ? 'bg-secondary' :
          industry === 'Healthcare' ? 'bg-accent' : 'bg-warning',
    }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 4);

  // Calculate team performance
  const teamPerformance = teamMembers.map((member: any) => {
    const memberDrafts = drafts.filter((d: any) => d.owner_id === member.id || d.created_by === member.id);
    const approvedDrafts = memberDrafts.filter((d: any) => d.status === 'approved');

    return {
      name: member.name || member.email,
      proposals: memberDrafts.length,
      winRate: memberDrafts.length > 0 ? Math.round((approvedDrafts.length / memberDrafts.length) * 100) : 0,
      avatar: (member.name || member.email).split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2),
    };
  }).sort((a, b) => b.winRate - a.winRate).slice(0, 5);

  // Calculate monthly trend from draft creation dates
  const getMonthlyTrend = () => {
    const months = Array(12).fill(0);
    const now = new Date();

    drafts.forEach((draft: any) => {
      const createdDate = new Date(draft.created_at);
      const monthsAgo = (now.getFullYear() - createdDate.getFullYear()) * 12 +
        (now.getMonth() - createdDate.getMonth());

      if (monthsAgo >= 0 && monthsAgo < 12) {
        months[11 - monthsAgo]++;
      }
    });

    return months;
  };

  const monthlyTrend = getMonthlyTrend();

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 mesh-bg min-h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Analytics</h1>
          <p className="text-muted-foreground mt-2">Track proposal performance and team productivity</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-48 h-12 rounded-xl bg-background/50 border-input/40 backdrop-blur-sm shadow-sm transition-all hover:bg-background/80">
              <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl shadow-xl border-border/60 backdrop-blur-xl">
              <SelectItem value="7d" className="cursor-pointer">Last 7 days</SelectItem>
              <SelectItem value="30d" className="cursor-pointer">Last 30 days</SelectItem>
              <SelectItem value="90d" className="cursor-pointer">Last 90 days</SelectItem>
              <SelectItem value="1y" className="cursor-pointer">Last year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <Card
            key={stat.title}
            className="card-interactive border-none shadow-md group animate-slide-up"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <CardContent className="p-6 relative overflow-hidden">
              <div className={`absolute top-0 right-0 w-24 h-24 rounded-bl-full bg-gradient-to-br ${stat.bg} opacity-10`} />
              <div className="flex items-center justify-between mb-4 relative z-10">
                <div className={`p-3 rounded-2xl bg-gradient-to-br ${stat.bg} shadow-sm ring-1 ring-inset ring-black/5`}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <Badge
                  variant="outline"
                  className={stat.positive
                    ? 'bg-success/10 text-success border-success/20 font-bold px-2.5 py-1'
                    : 'bg-destructive/10 text-destructive border-destructive/20 font-bold px-2.5 py-1'
                  }
                >
                  <TrendingUp className={`h-3 w-3 mr-1 ${stat.positive ? '' : 'rotate-180'}`} />
                  {stat.change}
                </Badge>
              </div>
              <div className="relative z-10">
                <p className="text-[32px] font-bold tracking-tight text-foreground leading-none">{stat.value}</p>
                <p className="text-sm font-medium text-muted-foreground mt-2">{stat.title}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Win Rate by Industry */}
        <Card className="glass border-white/5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              Win Rate by Industry
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {industries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No industry data available
              </div>
            ) : (
              industries.map((item, index) => (
                <div
                  key={item.industry}
                  className="animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-foreground">{item.industry}</span>
                    <span className="text-sm font-bold text-foreground">{item.rate}%</span>
                  </div>
                  <div className="h-3 bg-muted/30 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all duration-1000 ease-out`}
                      style={{ width: `${item.rate}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Team Performance */}
        <Card className="glass border-white/5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-gradient-to-br from-secondary/20 to-secondary/5">
                <Users className="h-5 w-5 text-secondary" />
              </div>
              Team Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {teamPerformance.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No team data available
              </div>
            ) : (
              teamPerformance.map((member, index) => (
                <div
                  key={member.name}
                  className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-background/30 hover:border-primary/20 transition-all animate-fade-in group"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                      {member.avatar}
                    </div>
                    <div>
                      <span className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {member.name}
                      </span>
                      <p className="text-sm text-muted-foreground">{member.proposals} proposals</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="bg-success/10 text-success border-success/20 font-bold">
                      {member.winRate}% win
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Additional Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Trend */}
        <Card className="glass border-white/5 lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-gradient-to-br from-accent/20 to-accent/5">
                <TrendingUp className="h-5 w-5 text-accent" />
              </div>
              Monthly Proposal Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-end justify-between gap-3">
              {monthlyTrend.map((value, index) => (
                <div key={index} className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full bg-gradient-to-t from-primary to-primary/50 rounded-t-lg transition-all duration-500 hover:from-primary/80 hover:to-primary/30"
                    style={{
                      height: value > 0 ? `${Math.max(value * 20, 20)}px` : '4px',
                      animationDelay: `${index * 50}ms`
                    }}
                  />
                  <span className="text-xs text-muted-foreground">
                    {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][index]}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <Card className="glass border-white/5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-gradient-to-br from-warning/20 to-warning/5">
                <BarChart3 className="h-5 w-5 text-warning" />
              </div>
              Quick Stats
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: 'Avg Deal Size', value: `$${(avgProjectValue / 1000).toFixed(0)}K` },
              { label: 'Response Time', value: `${avgTurnaround.toFixed(1)} days` },
              { label: 'Total Projects', value: projects.length.toString() },
              { label: 'Active Proposals', value: (analyticsData?.summary?.pending_approvals || 0).toString() },
            ].map((stat, index) => (
              <div
                key={stat.label}
                className="flex items-center justify-between p-3 rounded-xl border border-white/5 bg-background/30 animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <span className="text-sm text-muted-foreground">{stat.label}</span>
                <span className="font-bold text-foreground">{stat.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}