import { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  MessageSquare,
  AlertTriangle,
  FileText,
  User,
  Calendar,
  ChevronRight,
  Sparkles,
  Shield,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { draftsApi } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

interface ApprovalItem {
  id: string;
  title: string;
  project: string;
  client: string;
  submittedBy: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  riskLevel: 'low' | 'medium' | 'high';
  wordCount: number;
  version: number;
}

export default function ApprovalsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null);
  const [feedback, setFeedback] = useState('');
  const [approvalItems, setApprovalItems] = useState<ApprovalItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchApprovals = async () => {
    setIsLoading(true);
    const { data, error } = await draftsApi.listPending();
    if (data && !error) {
      const mapped = (Array.isArray(data) ? data : []).map((d: any) => ({
        id: d.id,
        title: d.title || 'Untitled Draft',
        project: d.project?.name || 'Unknown Project',
        client: d.project?.client || 'Unknown Client',
        submittedBy: d.submitted_by || 'Unknown',
        submittedAt: d.submitted_at ? new Date(d.submitted_at).toLocaleDateString() : 'Recently',
        status: d.status || 'pending',
        riskLevel: d.risk_level || 'low',
        wordCount: d.word_count || 0,
        version: d.version || 1,
      }));
      setApprovalItems(mapped);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (user?.role === 'manager') {
      fetchApprovals();
    }
  }, [user?.role]);

  const handleApprove = async (id: string) => {
    const { error } = await draftsApi.approve(id, feedback);
    if (error) {
      toast({ title: 'Error', description: error, variant: 'destructive' });
    } else {
      toast({ title: 'Approved', description: 'Draft has been approved.' });
      setSelectedItem(null);
      setFeedback('');
      fetchApprovals();
    }
  };

  const handleReject = async (id: string) => {
    if (!feedback.trim()) {
      toast({ title: 'Feedback required', description: 'Please provide feedback for rejection.', variant: 'destructive' });
      return;
    }
    const { error } = await draftsApi.reject(id, feedback);
    if (error) {
      toast({ title: 'Error', description: error, variant: 'destructive' });
    } else {
      toast({ title: 'Rejected', description: 'Draft has been rejected.' });
      setSelectedItem(null);
      setFeedback('');
      fetchApprovals();
    }
  };

  const getRiskBadge = (risk: ApprovalItem['riskLevel']) => {
    const styles = {
      low: 'bg-success/10 text-success border-success/20',
      medium: 'bg-warning/10 text-warning border-warning/20',
      high: 'bg-destructive/10 text-destructive border-destructive/20',
    };
    const icons = {
      low: <Shield className="h-3 w-3" />,
      medium: <AlertTriangle className="h-3 w-3" />,
      high: <AlertTriangle className="h-3 w-3" />,
    };
    return (
      <Badge variant="outline" className={cn('gap-1.5 font-medium capitalize', styles[risk])}>
        {icons[risk]}
        {risk} Risk
      </Badge>
    );
  };

  const getStatusIcon = (status: ApprovalItem['status']) => {
    const icons = {
      pending: <Clock className="h-6 w-6 text-warning" />,
      approved: <CheckCircle className="h-6 w-6 text-success" />,
      rejected: <XCircle className="h-6 w-6 text-destructive" />,
    };
    return icons[status];
  };

  const filteredItems = approvalItems.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.project.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.client.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab =
      activeTab === 'all' ||
      (activeTab === 'pending' && item.status === 'pending') ||
      (activeTab === 'approved' && item.status === 'approved') ||
      (activeTab === 'rejected' && item.status === 'rejected');
    return matchesSearch && matchesTab;
  });

  const pendingCount = approvalItems.filter((i) => i.status === 'pending').length;
  const approvedCount = approvalItems.filter((i) => i.status === 'approved').length;
  const rejectedCount = approvalItems.filter((i) => i.status === 'rejected').length;

  if (user?.role !== 'manager') {
    return (
      <div className="p-8">
        <Card className="glass border-white/5">
          <CardContent className="py-20 text-center">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-destructive/20 to-destructive/5 flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="h-10 w-10 text-destructive" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">Access Restricted</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
              Only managers can access the approvals section. Contact your administrator if you need access.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Approvals</h1>
          <p className="text-muted-foreground mt-2">
            Review and approve proposal submissions from your team
          </p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <Badge variant="outline" className="text-sm py-2 px-4 bg-warning/10 text-warning border-warning/20 gap-2">
              <Clock className="h-4 w-4" />
              {pendingCount} pending review
            </Badge>
          )}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Pending', value: pendingCount.toString(), icon: Clock, color: 'text-warning', bg: 'from-warning/20 to-warning/5' },
          { label: 'Approved', value: approvedCount.toString(), icon: CheckCircle, color: 'text-success', bg: 'from-success/20 to-success/5' },
          { label: 'Rejected', value: rejectedCount.toString(), icon: XCircle, color: 'text-destructive', bg: 'from-destructive/20 to-destructive/5' },
        ].map((stat) => (
          <Card key={stat.label} className="glass border-white/5 hover:border-white/10 transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`p-3 rounded-2xl bg-gradient-to-br ${stat.bg}`}>
                <stat.icon className={`h-6 w-6 ${stat.color}`} />
              </div>
              <div>
                <p className="text-3xl font-bold text-foreground">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search */}
      <Card className="glass border-white/5">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder="Search submissions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 h-12 bg-background/50 border-white/10 focus:border-primary/50"
              />
            </div>
            <Button variant="outline" className="gap-2 h-12 border-white/10">
              <Filter className="h-4 w-4" />
              Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full justify-start border-b border-white/5 bg-transparent p-0 h-auto">
          <TabsTrigger
            value="pending"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary px-6 py-4 gap-2 text-muted-foreground"
          >
            <Clock className="h-4 w-4" />
            Pending
            <Badge variant="outline" className="ml-1 bg-warning/10 text-warning border-warning/20">
              {pendingCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="approved"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary px-6 py-4 gap-2 text-muted-foreground"
          >
            <CheckCircle className="h-4 w-4" />
            Approved
            <Badge variant="outline" className="ml-1 border-white/10 bg-white/5">
              {approvedCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="rejected"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary px-6 py-4 gap-2 text-muted-foreground"
          >
            <XCircle className="h-4 w-4" />
            Rejected
            <Badge variant="outline" className="ml-1 border-white/10 bg-white/5">
              {rejectedCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="all"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary px-6 py-4 text-muted-foreground"
          >
            All
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-8">
          <div className="space-y-4">
            {filteredItems.map((item, index) => (
              <Card
                key={item.id}
                className="group glass border-white/5 hover:border-primary/30 transition-all duration-300 cursor-pointer animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
                onClick={() => setSelectedItem(item)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-5">
                    <div className="p-3 rounded-2xl bg-gradient-to-br from-muted to-muted/50 flex-shrink-0">
                      {getStatusIcon(item.status)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div>
                          <h3 className="font-semibold text-lg text-foreground group-hover:text-primary transition-colors">
                            {item.title}
                          </h3>
                          <p className="text-sm text-muted-foreground">{item.project} • {item.client}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {getRiskBadge(item.riskLevel)}
                          <Badge variant="outline" className="border-white/10 bg-white/5">
                            v{item.version}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-5 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          {item.submittedBy}
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          {item.submittedAt}
                        </div>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          {item.wordCount.toLocaleString()} words
                        </div>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" className="gap-1 text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                      Review
                      <ChevronRight className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}

            {filteredItems.length === 0 && (
              <Card className="glass border-white/5">
                <CardContent className="py-16 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center mx-auto mb-4">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">No submissions found</h3>
                  <p className="text-muted-foreground">
                    {activeTab === 'pending' ? 'No pending approvals at the moment' : 'No submissions match your search'}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col glass border-white/10">
          <DialogHeader>
            <DialogTitle className="text-xl">{selectedItem?.title}</DialogTitle>
            <DialogDescription>
              {selectedItem?.project} • {selectedItem?.client}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Proposal Preview */}
              <div className="space-y-4">
                <h3 className="font-medium text-foreground">Proposal Preview</h3>
                <div className="p-5 rounded-2xl border border-white/5 bg-background/50 h-96 overflow-y-auto">
                  <div className="prose prose-sm max-w-none prose-invert">
                    <h4 className="text-foreground">Executive Summary</h4>
                    <p className="text-muted-foreground">
                      This proposal outlines our comprehensive approach to delivering the cloud migration project for GlobalBank Corp. Our solution leverages industry-leading AWS services combined with our proven migration methodology...
                    </p>
                    <h4 className="text-foreground">Technical Approach</h4>
                    <p className="text-muted-foreground">
                      We propose a phased migration strategy that minimizes risk while ensuring business continuity. Phase 1 will focus on assessment and planning, followed by pilot migrations in Phase 2...
                    </p>
                    <h4 className="text-foreground">Timeline & Milestones</h4>
                    <p className="text-muted-foreground">
                      The project will span 6 months with clearly defined milestones and deliverables. Key checkpoints include infrastructure assessment completion (Month 1), pilot migration (Month 2-3)...
                    </p>
                  </div>
                </div>
              </div>

              {/* AI Audit Panel */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
                    <Sparkles className="h-4 w-4 text-primary" />
                  </div>
                  <h3 className="font-medium text-foreground">AI Audit Report</h3>
                </div>
                <div className="space-y-3">
                  {selectedItem?.riskLevel === 'high' && (
                    <div className="p-4 rounded-xl border border-destructive/20 bg-destructive/5">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="h-5 w-5 text-destructive mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-destructive">High Risk Identified</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Pricing appears below market rate. Recommend reviewing cost estimates in Section 6.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="p-4 rounded-xl border border-warning/20 bg-warning/5">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="h-5 w-5 text-warning mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-warning">Missing Information</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Security compliance section lacks GDPR specific requirements mentioned in RFP.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border border-success/20 bg-success/5">
                    <div className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-success mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-success">Strong Match</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Technical requirements coverage: 94%. All mandatory items addressed.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border border-success/20 bg-success/5">
                    <div className="flex items-start gap-3">
                      <TrendingUp className="h-5 w-5 text-success mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-success">Case Study Relevance</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Included case studies have 89% average relevance score.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Feedback */}
                <div className="space-y-3 pt-4">
                  <h3 className="font-medium text-foreground flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Feedback
                  </h3>
                  <Textarea
                    placeholder="Add comments or feedback for the analyst..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={4}
                    className="bg-background/50 border-white/10 focus:border-primary/50"
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-4 border-t border-white/5">
            <Button variant="ghost" onClick={() => setSelectedItem(null)}>
              Close
            </Button>
            <div className="flex items-center gap-3">
              <Button variant="outline" className="gap-2 text-destructive border-destructive/20 hover:bg-destructive/10">
                <XCircle className="h-4 w-4" />
                Reject
              </Button>
              <Button variant="success" className="gap-2 shadow-glow">
                <CheckCircle className="h-4 w-4" />
                Approve
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}