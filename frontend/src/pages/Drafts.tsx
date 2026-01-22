import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  FileEdit,
  MoreHorizontal,
  Eye,
  Edit,
  Send,
  Trash2,
  Clock,
  AlertCircle,
  Sparkles,
  FolderOpen,
  Zap,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { draftsApi, projectsApi } from '@/lib/api';

interface Draft {
  id: string;
  title: string;
  project: string;
  projectId: string;
  client: string;
  status: 'draft' | 'pending_approval' | 'changes_requested' | 'approved' | 'rejected';
  completion: number;
  lastEdited: string;
  version: number;
  wordCount: number;
}

// Helper function to format relative time
const formatRelativeTime = (isoDate: string): string => {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// Helper function to calculate completion percentage
const calculateCompletion = (draft: any): number => {
  const sections = draft.sections || [];
  if (sections.length === 0) return 0;

  const completedSections = sections.filter((s: any) =>
    s.content && s.content.trim().length > 50
  ).length;

  return Math.round((completedSections / sections.length) * 100);
};

export default function DraftsPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [draftsData, setDraftsData] = useState<Draft[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch drafts on component mount
  useEffect(() => {
    const fetchDrafts = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { data: draftsResponse, error: draftsError } = await draftsApi.list();

        if (draftsError || !draftsResponse) {
          throw new Error(draftsError || 'Failed to fetch drafts');
        }

        // Fetch project details for each draft
        const draftsWithProjects = await Promise.all(
          draftsResponse.map(async (draft: any) => {
            try {
              const { data: project } = await projectsApi.get(draft.project_id);

              // Map backend status to frontend status
              let mappedStatus: Draft['status'] = 'draft';
              if (draft.status === 'pending_approval') mappedStatus = 'pending_approval';
              else if (draft.status === 'changes_requested') mappedStatus = 'changes_requested';
              else if (draft.status === 'approved') mappedStatus = 'approved';
              else if (draft.status === 'rejected') mappedStatus = 'rejected';

              return {
                id: draft.id,
                title: draft.title,
                projectId: draft.project_id,
                project: project?.name || 'Unknown Project',
                client: project?.client || 'Unknown Client',
                status: mappedStatus,
                completion: calculateCompletion(draft),
                lastEdited: formatRelativeTime(draft.updated_at),
                version: draft.version,
                wordCount: draft.word_count,
              };
            } catch (err) {
              // If project fetch fails, use fallback values
              return {
                id: draft.id,
                title: draft.title,
                projectId: draft.project_id,
                project: 'Unknown Project',
                client: 'Unknown Client',
                status: 'draft' as const,
                completion: calculateCompletion(draft),
                lastEdited: formatRelativeTime(draft.updated_at),
                version: draft.version,
                wordCount: draft.word_count,
              };
            }
          })
        );

        setDraftsData(draftsWithProjects);
      } catch (err: any) {
        setError(err.message || 'Failed to load drafts');
        toast.error('Failed to load drafts');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDrafts();
  }, []);

  const handleContinueEditing = useCallback((draft: Draft) => {
    navigate(`/projects/${draft.projectId}/compose`);
  }, [navigate]);

  const handlePreview = useCallback((draft: Draft) => {
    toast.info(`Opening preview for "${draft.title}"`);
  }, []);

  const handleSubmitForReview = useCallback(async (draft: Draft) => {
    try {
      const { error } = await draftsApi.submit(draft.id);

      if (error) {
        toast.error(error);
        return;
      }

      // Optimistically update UI
      setDraftsData(prev => prev.map(d =>
        d.id === draft.id ? { ...d, status: 'pending_approval' as const } : d
      ));
      toast.success(`"${draft.title}" submitted for review`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit draft');
    }
  }, []);

  const handleDelete = useCallback(async (draftId: string) => {
    try {
      const { error } = await draftsApi.delete(draftId);

      if (error) {
        toast.error(error);
        return;
      }

      setDraftsData(prev => prev.filter(d => d.id !== draftId));
      toast.success('Draft deleted successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete draft');
    }
  }, []);

  const getStatusBadge = (status: Draft['status']) => {
    const styles = {
      draft: 'bg-muted text-muted-foreground',
      'pending_approval': 'bg-warning/15 text-warning',
      'changes_requested': 'bg-destructive/15 text-destructive',
      'approved': 'bg-success/15 text-success',
      'rejected': 'bg-destructive/15 text-destructive',
    };
    const icons = {
      draft: <Clock className="h-3 w-3 mr-1.5" />,
      'pending_approval': <AlertCircle className="h-3 w-3 mr-1.5" />,
      'changes_requested': <AlertCircle className="h-3 w-3 mr-1.5" />,
      'approved': <AlertCircle className="h-3 w-3 mr-1.5" />,
      'rejected': <AlertCircle className="h-3 w-3 mr-1.5" />,
    };
    const labels = {
      draft: 'Draft',
      'pending_approval': 'In Review',
      'changes_requested': 'Changes Requested',
      'approved': 'Approved',
      'rejected': 'Rejected',
    };
    return (
      <Badge variant="secondary" className={cn('font-semibold text-xs', styles[status])}>
        {icons[status]}
        {labels[status]}
      </Badge>
    );
  };

  const getCompletionColor = (completion: number) => {
    if (completion >= 80) return 'bg-success';
    if (completion >= 50) return 'bg-warning';
    return 'bg-primary';
  };

  const filteredDrafts = draftsData.filter((draft) => {
    const matchesSearch =
      draft.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      draft.project.toLowerCase().includes(searchQuery.toLowerCase()) ||
      draft.client.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || draft.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-secondary/20 to-secondary/5 flex items-center justify-center mb-6">
        <FolderOpen className="h-10 w-10 text-secondary" />
      </div>
      <h3 className="text-xl font-bold text-foreground mb-2">No drafts found</h3>
      <p className="text-muted-foreground max-w-sm mb-8">
        {searchQuery || statusFilter !== 'all'
          ? 'Try adjusting your filters or search query'
          : 'Start creating proposal drafts from your projects'}
      </p>
      <Button variant="gradient" className="gap-2" onClick={() => navigate('/projects')}>
        <Sparkles className="h-4 w-4" />
        Go to Projects
      </Button>
    </div>
  );

  return (
    <div className="p-8 space-y-6 mesh-bg min-h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Drafts</h1>
          <p className="text-muted-foreground mt-2">
            Manage your proposal drafts and track their progress
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card className="animate-slide-up" style={{ animationDelay: '100ms' }}>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search drafts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-11 h-11 rounded-xl"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48 h-11 rounded-xl">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all" className="rounded-lg">All Status</SelectItem>
                <SelectItem value="draft" className="rounded-lg">Draft</SelectItem>
                <SelectItem value="pending_approval" className="rounded-lg">In Review</SelectItem>
                <SelectItem value="changes_requested" className="rounded-lg">Changes Requested</SelectItem>
                <SelectItem value="approved" className="rounded-lg">Approved</SelectItem>
                <SelectItem value="rejected" className="rounded-lg">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Drafts Grid */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
          <p className="text-muted-foreground">Loading drafts...</p>
        </div>
      ) : filteredDrafts.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredDrafts.map((draft, index) => (
            <Card
              key={draft.id}
              className="card-interactive animate-slide-up"
              style={{ animationDelay: `${(index + 2) * 100}ms` }}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2">
                    {getStatusBadge(draft.status)}
                    <Badge variant="outline" className="font-semibold text-xs rounded-lg">
                      v{draft.version}
                    </Badge>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" className="rounded-lg">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-xl">
                      <DropdownMenuItem className="rounded-lg" onClick={() => handleContinueEditing(draft)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Continue Editing
                      </DropdownMenuItem>
                      <DropdownMenuItem className="rounded-lg" onClick={() => handlePreview(draft)}>
                        <Eye className="h-4 w-4 mr-2" />
                        Preview
                      </DropdownMenuItem>
                      <DropdownMenuItem className="rounded-lg" onClick={() => handleSubmitForReview(draft)}>
                        <Send className="h-4 w-4 mr-2" />
                        Submit for Review
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive rounded-lg" onClick={() => handleDelete(draft.id)}>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-start gap-4 mb-5">
                  <div className="p-3 rounded-xl bg-gradient-to-br from-secondary/20 to-secondary/5 flex-shrink-0">
                    <FileEdit className="h-5 w-5 text-secondary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-foreground mb-1 truncate">{draft.title}</h3>
                    <p className="text-sm text-muted-foreground truncate font-medium">{draft.project}</p>
                    <p className="text-sm text-muted-foreground">{draft.client}</p>
                  </div>
                </div>

                <div className="space-y-3 mb-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium">Completion</span>
                    <span className="font-bold text-foreground">{draft.completion}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all duration-500", getCompletionColor(draft.completion))}
                      style={{ width: `${draft.completion}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="font-medium">{draft.wordCount.toLocaleString()} words</span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground" />
                    <span>Edited {draft.lastEdited}</span>
                  </div>
                  <Button variant="ghost" size="sm" className="gap-1.5 font-semibold text-primary" onClick={() => handleContinueEditing(draft)}>
                    <Zap className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}