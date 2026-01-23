import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Calendar,
  Building2,
  User,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  TrendingUp,
  Loader2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { projectsApi, configApi, aiApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

type ProjectStatus = 'all' | 'draft' | 'in-progress' | 'review' | 'approved' | 'rejected';

interface Project {
  id: string;
  name: string;
  client: string;
  industry: string;
  status: Exclude<ProjectStatus, 'all'>;
  deadline: string;
  ownerId?: string;
  owner: string;
  createdAt: string;
  winProbability: number;
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus>('all');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalProjects, setTotalProjects] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [projectIdToDelete, setProjectIdToDelete] = useState<string | null>(null);
  const [regeneratingProjectId, setRegeneratingProjectId] = useState<string | null>(null);
  const [isSingleDeleteOpen, setIsSingleDeleteOpen] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [industries, setIndustries] = useState<string[]>(['all']);
  const perPage = 10;

  // Fetch industries from config API
  useEffect(() => {
    const fetchIndustries = async () => {
      const { data, error } = await configApi.getIndustries();
      if (data && !error) {
        setIndustries(['all', ...data]);
      }
    };
    fetchIndustries();
  }, []);

  useEffect(() => {
    const fetchProjects = async () => {
      setIsLoading(true);
      const status = statusFilter === 'all' ? undefined : statusFilter;
      const { data, error } = await projectsApi.list(currentPage, perPage, status, searchQuery || undefined);

      if (data && !error) {
        const mapped = data.projects.map((p: any) => ({
          id: p.id,
          name: p.name,
          client: p.client,
          industry: p.industry || 'Other',
          status: p.status || 'draft',
          deadline: p.deadline,
          ownerId: p.owner?.id,
          owner: p.owner?.name || 'Unknown',
          createdAt: p.created_at,
          winProbability: p.win_probability || 0,
        }));
        setProjects(mapped);
        setTotalProjects(data.total || mapped.length);
      } else {
        setProjects([]);
        setTotalProjects(0);
      }
      setIsLoading(false);
    };

    const debounce = setTimeout(fetchProjects, 300);
    return () => clearTimeout(debounce);
  }, [currentPage, statusFilter, searchQuery]);

  const filteredProjects = industryFilter === 'all'
    ? projects
    : projects.filter(p => p.industry === industryFilter);

  const canDeleteProject = (project: Project) => user?.role === 'manager' || project.ownerId === user?.id;

  const deletableProjectIds = filteredProjects.filter(canDeleteProject).map((p) => p.id);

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
      return new Set(deletableProjectIds);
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
      const { error } = await projectsApi.delete(projectIdToDelete);
      if (error) throw new Error(error);
      setProjects((prev) => prev.filter((p) => p.id !== projectIdToDelete));
      setSelectedProjectIds((prev) => {
        const next = new Set(prev);
        next.delete(projectIdToDelete);
        return next;
      });
      toast.success('Project deleted');
      setIsSingleDeleteOpen(false);
      setProjectIdToDelete(null);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete project');
    } finally {
      setIsDeleting(false);
    }
  };

  const deleteSelectedProjects = async () => {
    const ids = Array.from(selectedProjectIds);
    if (ids.length === 0) return;
    setIsDeleting(true);
    try {
      const results = await Promise.all(ids.map((id) => projectsApi.delete(id)));
      const firstError = results.find((r) => r.error)?.error;
      if (firstError) throw new Error(firstError);
      setProjects((prev) => prev.filter((p) => !selectedProjectIds.has(p.id)));
      setSelectedProjectIds(new Set());
      toast.success(`Deleted ${ids.length} project(s)`);
      setIsBulkDeleteOpen(false);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete selected projects');
    } finally {
      setIsDeleting(false);
    }
  };

  const getStatusBadge = (status: Project['status']) => {
    const styles = {
      draft: 'bg-muted text-muted-foreground',
      'in-progress': 'bg-primary/15 text-primary',
      review: 'bg-warning/15 text-warning',
      approved: 'bg-success/15 text-success',
      rejected: 'bg-destructive/15 text-destructive',
    };
    const labels = {
      draft: 'Draft',
      'in-progress': 'In Progress',
      review: 'In Review',
      approved: 'Approved',
      rejected: 'Rejected',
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

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-6">
        <FolderOpen className="h-10 w-10 text-primary" />
      </div>
      <h3 className="text-xl font-bold text-foreground mb-2">No projects found</h3>
      <p className="text-muted-foreground max-w-sm mb-8">
        {searchQuery || statusFilter !== 'all' || industryFilter !== 'all'
          ? 'Try adjusting your filters or search query'
          : 'Get started by creating your first project and uploading an RFP'}
      </p>
      <Button variant="gradient" className="gap-2" onClick={() => navigate('/projects/new')}>
        <Plus className="h-4 w-4" />
        Create First Project
      </Button>
    </div>
  );

  return (
    <div className="p-8 space-y-6 mesh-bg min-h-full">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Projects</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-slide-up">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Projects</h1>
          <p className="text-muted-foreground mt-2">
            Manage your RFP pipeline and track proposal progress
          </p>
        </div>
        <Button variant="gradient" className="gap-2" onClick={() => navigate('/projects/new')}>
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      {/* Filters */}
      <Card className="glass border-border/40 animate-slide-up" style={{ animationDelay: '100ms' }}>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search projects or clients..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-11 h-11 rounded-xl bg-background/50 border-input/40 focus:bg-background transition-colors"
              />
            </div>
            <div className="flex gap-3">
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ProjectStatus)}>
                <SelectTrigger className="w-44 h-11 rounded-xl bg-background/50 border-input/40">
                  <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all" className="rounded-lg">All Status</SelectItem>
                  <SelectItem value="draft" className="rounded-lg">Draft</SelectItem>
                  <SelectItem value="in-progress" className="rounded-lg">In Progress</SelectItem>
                  <SelectItem value="review" className="rounded-lg">In Review</SelectItem>
                  <SelectItem value="approved" className="rounded-lg">Approved</SelectItem>
                  <SelectItem value="rejected" className="rounded-lg">Rejected</SelectItem>
                </SelectContent>
              </Select>

              <Select value={industryFilter} onValueChange={setIndustryFilter}>
                <SelectTrigger className="w-44 h-11 rounded-xl bg-background/50 border-input/40">
                  <Building2 className="h-4 w-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Industry" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {industries.map((industry) => (
                    <SelectItem key={industry} value={industry} className="rounded-lg">
                      {industry === 'all' ? 'All Industries' : industry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card className="glass border-border/40 animate-slide-up overflow-hidden" style={{ animationDelay: '200ms' }}>
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredProjects.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/40 bg-white/5">
              <div className="text-sm text-muted-foreground">
                {selectedProjectIds.size > 0 ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="gap-2 shadow-sm"
                    onClick={() => setIsBulkDeleteOpen(true)}
                    disabled={isDeleting}
                  >
                    {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    Delete selected ({selectedProjectIds.size})
                  </Button>
                ) : (
                  <span className="text-xs font-medium uppercase tracking-wide opacity-70">
                    {filteredProjects.length} Projects Found
                  </span>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/40 bg-muted/20">
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4 w-[48px]">
                      <div onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={deletableProjectIds.length > 0 && selectedProjectIds.size === deletableProjectIds.length}
                          onCheckedChange={(checked) => toggleSelectAll(checked === true)}
                          aria-label="Select all deletable projects"
                        />
                      </div>
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      <button className="flex items-center gap-2 hover:text-foreground transition-colors group">
                        Project
                        <ArrowUpDown className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Client
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Industry
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Status
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      <button className="flex items-center gap-2 hover:text-foreground transition-colors group">
                        Deadline
                        <ArrowUpDown className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Win Prob.
                    </th>
                    <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Owner
                    </th>
                    <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wider px-6 py-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((project, index) => (
                    <tr
                      key={project.id}
                      className="border-b border-border/40 last:border-0 hover:bg-muted/30 transition-all duration-200 cursor-pointer group"
                      onClick={() => navigate(`/projects/${project.id}`)}
                      style={{ animationDelay: `${(index + 3) * 50}ms` }}
                    >
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedProjectIds.has(project.id)}
                          disabled={!canDeleteProject(project)}
                          onCheckedChange={(checked) => toggleProjectSelection(project.id, checked === true)}
                          aria-label={`Select project ${project.name}`}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{project.name}</p>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground font-medium">{project.client}</td>
                      <td className="px-6 py-4">
                        <Badge variant="outline" className="font-medium rounded-lg bg-background/50">
                          {project.industry}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">{getStatusBadge(project.status)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span className="font-medium">
                            {new Date(project.deadline).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <TrendingUp className={cn('h-4 w-4', getWinProbabilityColor(project.winProbability))} />
                          <span className={cn('font-bold', getWinProbabilityColor(project.winProbability))}>
                            {project.winProbability}%
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-sm">
                            <User className="h-3.5 w-3.5 text-white" />
                          </div>
                          <span className="text-muted-foreground font-medium text-sm">{project.owner}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon-sm" className="rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl shadow-xl border-border/60 backdrop-blur-xl">
                            <DropdownMenuItem onClick={() => navigate(`/projects/${project.id}`)} className="rounded-lg cursor-pointer">
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem className="rounded-lg cursor-pointer">Edit Project</DropdownMenuItem>
                            <DropdownMenuItem className="rounded-lg cursor-pointer">Generate Proposal</DropdownMenuItem>
                            <DropdownMenuItem
                              className="rounded-lg cursor-pointer"
                              disabled={regeneratingProjectId === project.id}
                              onClick={async (e) => {
                                e.stopPropagation();
                                setRegeneratingProjectId(project.id);
                                try {
                                  const { data, error } = await aiApi.recalculateWinProbability(project.id);
                                  if (error) {
                                    toast.error(error);
                                  } else {
                                    const winProb = data?.data?.win_probability ?? data?.win_probability ?? 'N/A';
                                    toast.success(`Win probability updated: ${winProb}%`);
                                    // Trigger refetch by toggling search state
                                    setSearchQuery(q => q + ' ');
                                    setTimeout(() => setSearchQuery(q => q.trim()), 100);
                                  }
                                } catch (err) {
                                  toast.error('Failed to recalculate win probability');
                                } finally {
                                  setRegeneratingProjectId(null);
                                }
                              }}
                            >
                              {regeneratingProjectId === project.id ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Calculating...</>
                              ) : (
                                'Regenerate Win Probability'
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {canDeleteProject(project) && (
                              <DropdownMenuItem
                                className="text-destructive rounded-lg cursor-pointer focus:text-destructive focus:bg-destructive/10"
                                onClick={() => openSingleDelete(project.id)}
                              >
                                Delete Project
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

            <AlertDialog open={isSingleDeleteOpen} onOpenChange={setIsSingleDeleteOpen}>
              <AlertDialogContent className="rounded-2xl">
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete project?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the project.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting} className="rounded-xl">Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.preventDefault();
                      void deleteSingleProject();
                    }}
                    disabled={isDeleting}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-xl"
                  >
                    {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={isBulkDeleteOpen} onOpenChange={setIsBulkDeleteOpen}>
              <AlertDialogContent className="rounded-2xl">
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete selected projects?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the selected projects.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting} className="rounded-xl">Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.preventDefault();
                      void deleteSelectedProjects();
                    }}
                    disabled={isDeleting || selectedProjectIds.size === 0}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-xl"
                  >
                    {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : `Delete (${selectedProjectIds.size})`}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            {/* Pagination */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-border/40">
              <p className="text-sm text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{filteredProjects.length}</span> of{' '}
                <span className="font-semibold text-foreground">{totalProjects}</span> projects
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg h-8 w-8 p-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {Array.from({ length: Math.ceil(totalProjects / perPage) }, (_, i) => i + 1).map((page) => (
                  <Button
                    key={page}
                    variant={currentPage === page ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setCurrentPage(page)}
                    className={cn(
                      "rounded-lg h-8 w-8 p-0",
                      currentPage === page && "bg-primary text-primary-foreground shadow-md"
                    )}
                  >
                    {page}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= Math.ceil(totalProjects / perPage)}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className="rounded-lg h-8 w-8 p-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}