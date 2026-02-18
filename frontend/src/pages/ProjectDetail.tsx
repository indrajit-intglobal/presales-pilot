import { useState, useCallback, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  FileText,
  CheckCircle,
  Clock,
  AlertCircle,
  Sparkles,
  FileQuestion,
  Target,
  BookOpen,
  Edit3,
  Eye,
  MoreHorizontal,
  Calendar,
  Building2,
  User,
  TrendingUp,
  ChevronRight,
  X,
  Send,
  Trash2,
  Plus,
  Loader2,
  GitBranch,
  Users,
  Database,
  Brain,
  Wand2,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { projectsApi, documentsApi, requirementsApi, questionnairesApi, draftsApi, aiApi, templatesApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { DocumentViewer } from '@/components/DocumentViewer';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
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
import { ValuePropositionGenerator } from '@/components/ValuePropositionGenerator';
import { ContextAwareChat } from '@/components/ContextAwareChat';
import { ArchitectureDiagrammer } from '@/components/ArchitectureDiagrammer';
import { WinProbabilityCalculator } from '@/components/WinProbabilityCalculator';
import { CompetitorGhosting } from '@/components/CompetitorGhosting';
import { CaseStudiesSidebar } from '@/components/CaseStudiesSidebar';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { ActivityFeed } from '@/components/ActivityFeed';
import { CommentThread } from '@/components/CommentThread';

interface Requirement {
  id: string;
  title: string;
  description: string;
  category: 'functional' | 'technical' | 'business' | 'compliance';
  priority: 'high' | 'medium' | 'low';
  confidence: number;
  source: string;
}

interface TimelineStep {
  id: string;
  label: string;
  status: 'completed' | 'current' | 'pending';
  date?: string;
}

interface QuestionnaireQuestion {
  id: string;
  question: string;
  category: string;
  required: boolean;
  answer?: string;
}

interface Draft {
  id: string;
  title: string;
  version: string;
  lastEdited: string;
  completion: number;
  wordCount: number;
}

interface Document {
  id: string;
  name: string;
  type: string;
  uploadedAt: string;
  size: string;
  status: 'processed' | 'processing' | 'error';
}

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'manager';
  const [activeTab, setActiveTab] = useState('overview');
  const [showDocumentViewer, setShowDocumentViewer] = useState(false);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [selectedDocumentName, setSelectedDocumentName] = useState<string | null>(null);
  const [documentViewerContent, setDocumentViewerContent] = useState<string>('');
  const [isGeneratingQuestionnaire, setIsGeneratingQuestionnaire] = useState(false);
  const [questionnaire, setQuestionnaire] = useState<QuestionnaireQuestion[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [showValueProp, setShowValueProp] = useState(false);
  const [showArchDiagram, setShowArchDiagram] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [isGeneratingProposal, setIsGeneratingProposal] = useState(false);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [generationStep, setGenerationStep] = useState(0);
  const [showGenerationProgress, setShowGenerationProgress] = useState(false);
  const [generatedDraftId, setGeneratedDraftId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [project, setProject] = useState<any>(null);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleteProjectOpen, setIsDeleteProjectOpen] = useState(false);
  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [overviewSummary, setOverviewSummary] = useState<string>('');
  const [isLoadingOverview, setIsLoadingOverview] = useState(false);
  const [showCaseStudiesSidebar, setShowCaseStudiesSidebar] = useState(false);
  // Project name editing states
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);

  const canDeleteProject = user?.role === 'manager' || project?.ownerId === user?.id;

  // Fetch project data
  useEffect(() => {
    const fetchProjectData = async () => {
      if (!id) return;
      setIsLoading(true);

      // Fetch project details
      const { data: projectData } = await projectsApi.get(id);
      if (projectData) {
        setProject({
          id: projectData.id,
          name: projectData.name,
          client: projectData.client,
          industry: projectData.industry || 'Other',
          status: projectData.status || 'draft',
          deadline: projectData.deadline,
          ownerId: projectData.owner?.id,
          owner: projectData.owner?.name || 'Unknown',
          createdAt: projectData.created_at,
          winProbability: projectData.win_probability || 0,
          description: projectData.description || '',
          valueProposition: projectData.value_proposition,
        });
      }

      // Fetch documents
      const { data: docsData } = await documentsApi.listByProject(id);
      if (docsData && Array.isArray(docsData)) {
        setDocuments(docsData.map((d: any) => ({
          id: d.id,
          name: d.name,
          type: d.type || 'rfp',
          uploadedAt: d.uploaded_at ? new Date(d.uploaded_at).toLocaleDateString() : 'Unknown',
          size: d.size || 'Unknown',
          status: (d.status === 'processed' || d.status === 'processing' || d.status === 'error')
            ? d.status
            : 'processing',
        })));
      }

      // Fetch requirements
      const { data: reqsData } = await requirementsApi.listByProject(id);
      if (reqsData && Array.isArray(reqsData)) {
        setRequirements(reqsData.map((r: any) => ({
          id: r.id,
          title: r.title,
          description: r.description || '',
          category: r.category || 'technical',
          priority: r.priority || 'medium',
          confidence: r.confidence || 0,
          source: r.source || '',
        })));
      }

      // Fetch overview summary
      try {
        setIsLoadingOverview(true);
        const { data: overviewData } = await projectsApi.getOverview(id);
        if (overviewData?.overview) {
          setOverviewSummary(overviewData.overview);
        }
      } catch (error) {
        console.error('Error fetching overview:', error);
      } finally {
        setIsLoadingOverview(false);
      }

      // Fetch drafts
      const { data: draftsData } = await draftsApi.listByProject(id);
      if (draftsData && Array.isArray(draftsData)) {
        setDrafts(draftsData.map((d: any) => ({
          id: d.id,
          title: d.title,
          version: `v${d.version || 1}.0`,
          lastEdited: d.updated_at ? new Date(d.updated_at).toLocaleDateString() : 'Unknown',
          completion: d.completion || 0,
          wordCount: d.word_count || 0,
        })));
      }

      // Fetch questionnaires
      const { data: questData } = await questionnairesApi.listByProject(id);
      if (questData && Array.isArray(questData) && questData.length > 0) {
        const q = questData[0];
        if (q.questions && Array.isArray(q.questions)) {
          setQuestionnaire(q.questions.map((qq: any, idx: number) => ({
            id: qq.id || String(idx),
            question: qq.question || qq.text,
            category: qq.category || 'General',
            required: qq.required !== false,
            answer: qq.answer,
          })));
        }
      }

      setIsLoading(false);
    };

    fetchProjectData();
  }, [id]);

  const [proposalTemplates, setProposalTemplates] = useState<any[]>([]);

  // Fetch templates
  useEffect(() => {
    const fetchTemplates = async () => {
      const { data, error } = await templatesApi.list();
      if (data && !error) {
        setProposalTemplates(data.map((t: any) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          icon: FileText, // Default icon
          sections: t.sections?.length || 0
        })));
        if (data.length > 0 && !selectedTemplate) {
          setSelectedTemplate(data[0].id);
        }
      }
    };
    fetchTemplates();
  }, []);

  const generationSteps = [
    { id: 1, label: 'Analyzing RFP requirements', icon: Database },
    { id: 2, label: 'Processing knowledge base', icon: Brain },
    { id: 3, label: 'Generating proposal sections', icon: Wand2 },
    { id: 4, label: 'Finalizing structure', icon: FileText },
  ];

  const timeline: TimelineStep[] = [
    { id: '1', label: 'RFP Ingested', status: 'completed', date: project?.createdAt ? new Date(project.createdAt).toLocaleDateString() : '' },
    { id: '2', label: 'Discovery', status: requirements.length > 0 ? 'completed' : 'current' },
    { id: '3', label: 'Draft Creation', status: drafts.length > 0 ? 'completed' : (requirements.length > 0 ? 'current' : 'pending') },
    {
      id: '4',
      label: 'Review',
      status: project?.status === 'approved' ? 'completed' : (project?.status === 'review' || drafts.length > 0 ? 'current' : 'pending')
    },
    { id: '5', label: 'Approved', status: project?.status === 'approved' ? 'completed' : 'pending' },
  ];

  const handleDocumentClick = async (doc: Document) => {
    try {
      setSelectedDocumentId(doc.id);
      setSelectedDocumentName(doc.name);
      setDocumentViewerContent('');
      setShowDocumentViewer(true);
      console.log('[PROJECT_DETAIL] open document viewer', { projectId: id, documentId: doc.id, name: doc.name, status: doc.status });

      const { data, error } = await documentsApi.getContent(doc.id);
      console.log('[PROJECT_DETAIL] document content response', { documentId: doc.id, error, data });
      if (error) {
        toast.error(error);
        return;
      }
      setDocumentViewerContent(String(data?.content || ''));

      // If requirements are not generated yet, trigger extraction for this document.
      if (id && (!requirements || requirements.length === 0)) {
        console.log('[PROJECT_DETAIL] triggering requirement extraction', { projectId: id, documentId: doc.id });
        const { data: extractData, error: extractError } = await aiApi.extractRequirements(id, [doc.id]);
        console.log('[PROJECT_DETAIL] extract requirements response', { projectId: id, documentId: doc.id, extractError, extractData });
        if (extractError) {
          toast.error(extractError);
        } else {
          const { data: reqsData, error: reqsError } = await requirementsApi.listByProject(id);
          console.log('[PROJECT_DETAIL] refresh requirements after extract', { projectId: id, reqsError, reqsData });
          if (!reqsError && reqsData && Array.isArray(reqsData)) {
            setRequirements(reqsData.map((r: any) => ({
              id: r.id,
              title: r.title,
              description: r.description || '',
              category: r.category || 'technical',
              priority: r.priority || 'medium',
              confidence: r.confidence || 0,
              source: r.source || '',
            })));
          }
        }
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load document');
    }
  };

  const handleUploadDocument = useCallback(async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx,.xlsx,.xls';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file && id) {
        toast.info('Uploading document...');
        const { data, error } = await documentsApi.upload(file, id, 'rfp');
        if (error) {
          toast.error(error);
        } else if (data) {
          const newDoc: Document = {
            id: data.id,
            name: data.filename || file.name,
            type: 'rfp',
            uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
            status: 'processing',
          };
          setDocuments(prev => [...prev, newDoc]);
          toast.success('Document uploaded successfully');
        }
      }
    };
    input.click();
  }, [id]);

  const handleGenerateQuestionnaire = useCallback(async () => {
    if (!id) return;
    setIsGeneratingQuestionnaire(true);
    toast.info('Generating questionnaire from requirements...');

    const { data, error } = await aiApi.generateQuestionnaire(id, 10);
    if (error) {
      toast.error(error);
      setIsGeneratingQuestionnaire(false);
      return;
    }

    // Backend wraps payload in AIResponse: { success, data: { questions: [...] } }
    const questionsPayload = (data as any)?.data?.questions;
    if (questionsPayload && Array.isArray(questionsPayload)) {
      const questions = questionsPayload.map((q: any, idx: number) => ({
        id: q.id || String(idx),
        question: q.question || q.text,
        category: q.category || 'General',
        required: q.required !== false,
        answer: q.answer,
      }));
      setQuestionnaire(questions);
      setActiveTab('questionnaire');
      toast.success('Questionnaire generated successfully');
    } else {
      console.log('[PROJECT_DETAIL] generate questionnaire unexpected response', data);
      toast.error('Questionnaire generation returned no questions');
    }
    setIsGeneratingQuestionnaire(false);
  }, [id]);

  const handleOpenTemplateDialog = useCallback(() => {
    setShowTemplateDialog(true);
  }, []);

  const handleStartDraft = useCallback(async () => {
    if (!id) return;

    setShowTemplateDialog(false);
    setShowGenerationProgress(true);
    setIsGeneratingProposal(true);
    setGeneratedDraftId(null);
    setGenerationStep(0);

    try {
      // Step 1/4: Analyzing requirements
      setGenerationStep(1);

      // Step 2/4: Processing knowledge base
      setGenerationStep(2);

      // Step 3/4: Generating proposal sections (actual backend call)
      setGenerationStep(3);
      const { data, error } = await aiApi.generateProposal(
        id,
        selectedTemplate,
        true
      );
      if (error) {
        throw new Error(error);
      }

      // Backend wraps payload in AIResponse: { success, data: { draft_id: ... } }
      const draftId = (data as any)?.data?.draft_id;
      if (!draftId) {
        throw new Error('Proposal generation did not return a draft_id');
      }
      setGeneratedDraftId(String(draftId));

      // Step 4/4: Finalizing
      setGenerationStep(4);

      // Refresh drafts list so compose page can pick it up.
      const { data: draftsData } = await draftsApi.listByProject(id);
      if (draftsData && Array.isArray(draftsData)) {
        setDrafts(draftsData.map((d: any) => ({
          id: d.id,
          title: d.title,
          version: `v${d.version || 1}.0`,
          lastEdited: d.updated_at ? new Date(d.updated_at).toLocaleDateString() : 'Unknown',
          completion: d.completion || 0,
          wordCount: d.word_count || 0,
        })));
      }

      toast.success('Proposal generated successfully');
      setShowGenerationProgress(false);
      setIsGeneratingProposal(false);
      navigate(`/projects/${id}/compose`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to generate proposal');
      setShowGenerationProgress(false);
      setIsGeneratingProposal(false);
      setGenerationStep(0);
    }
  }, [id, navigate, selectedTemplate]);

  // Progress modal is now driven by the real backend call in handleStartDraft.

  const handleDeleteProject = useCallback(async () => {
    if (!id) return;
    setIsDeletingProject(true);
    try {
      await projectsApi.delete(id);
      toast.success('Project deleted');
      navigate('/projects');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete project');
    } finally {
      setIsDeletingProject(false);
      setIsDeleteProjectOpen(false);
    }
  }, [id, navigate]);

  const handleDeleteDraft = useCallback(async (draftId: string) => {
    try {
      const { error } = await draftsApi.delete(draftId);
      if (error) {
        toast.error(error);
        return;
      }
      setDrafts(prev => prev.filter(d => d.id !== draftId));
      toast.success('Draft deleted');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete draft');
    }
  }, []);



  const handleSaveProjectName = useCallback(async () => {
    if (!id || !editedName.trim() || editedName.trim() === project?.name) {
      setIsEditingName(false);
      return;
    }

    setIsSavingName(true);
    try {
      const { data, error } = await projectsApi.update(id, { name: editedName.trim() });
      if (error) {
        toast.error(error);
        return;
      }

      // Update local state
      setProject((prev: any) => ({ ...prev, name: editedName.trim() }));
      setIsEditingName(false);
      toast.success('Project name updated');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update project name');
    } finally {
      setIsSavingName(false);
    }
  }, [id, editedName, project?.name]);

  const handleCancelEditName = useCallback(() => {
    setIsEditingName(false);
    setEditedName(project?.name || '');
  }, [project?.name]);

  const handleStartEdit = useCallback(() => {
    setEditedName(project?.name || '');
    setIsEditingName(true);
  }, [project?.name]);

  const getCategoryBadge = (category: Requirement['category']) => {
    const styles = {
      functional: 'bg-primary/10 text-primary',
      technical: 'bg-secondary/10 text-secondary',
      business: 'bg-accent/10 text-accent',
      compliance: 'bg-warning/10 text-warning',
    };
    return (
      <Badge variant="secondary" className={cn('font-medium capitalize', styles[category])}>
        {category}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: Requirement['priority']) => {
    const styles = {
      high: 'bg-destructive/10 text-destructive',
      medium: 'bg-warning/10 text-warning',
      low: 'bg-muted text-muted-foreground',
    };
    return (
      <Badge variant="secondary" className={cn('font-medium capitalize', styles[priority])}>
        {priority}
      </Badge>
    );
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 85) return 'text-success';
    if (confidence >= 70) return 'text-warning';
    return 'text-destructive';
  };

  if (isLoading || !project) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Pro Max Hero Header */}
      <div className="relative bg-card/40 backdrop-blur-xl border-b border-border/50 pb-8 pt-6 px-8 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-secondary/5 pointer-events-none" />

        {/* Top Navigation Row */}
        <div className="relative flex items-center justify-between mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/projects')}
            className="text-muted-foreground hover:text-foreground gap-2 pl-0 hover:bg-transparent"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects
          </Button>

          <div className="flex items-center gap-3">
            {/* Delete and Generate Proposal - Hidden for managers */}
            {!isManager && canDeleteProject && (
              <Button
                variant="ghost"
                className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-2"
                onClick={() => setIsDeleteProjectOpen(true)}
                disabled={isDeletingProject}
              >
                {isDeletingProject ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete
              </Button>
            )}
            {!isManager && (
              <Button
                variant="gradient"
                className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all font-medium"
                onClick={handleOpenTemplateDialog}
                disabled={isGeneratingProposal}
              >
                {isGeneratingProposal ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {isGeneratingProposal ? 'Generating...' : 'Generate Proposal'}
              </Button>
            )}
          </div>
        </div>

        {/* Title & Metadata Row */}
        <div className="relative flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex-1 space-y-4">
            <div className="flex items-center gap-4">
              {isEditingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveProjectName();
                      if (e.key === 'Escape') handleCancelEditName();
                    }}
                    className="text-3xl font-bold text-foreground bg-transparent border-b-2 border-primary px-1 py-0.5 focus:outline-none w-full max-w-2xl font-tracking-tight"
                    autoFocus
                    disabled={isSavingName}
                  />
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={handleSaveProjectName}
                      disabled={isSavingName}
                      className="h-8 w-8 rounded-full bg-success/10 text-success hover:bg-success/20"
                    >
                      {isSavingName ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={handleCancelEditName}
                      disabled={isSavingName}
                      className="h-8 w-8 rounded-full bg-muted text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="group flex items-center gap-3">
                  <h1 className="text-3xl font-bold text-foreground tracking-tight">{project.name}</h1>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleStartEdit}
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-all text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-full"
                  >
                    <Edit3 className="h-4 w-4" />
                  </Button>
                </div>
              )}
              <Badge
                variant="outline"
                className="bg-primary/5 text-primary border-primary/20 px-3 py-1 text-sm font-medium capitalize rounded-full"
              >
                In Progress
              </Badge>
            </div>

            {/* Stats Bar */}
            <div className="flex flex-wrap items-center gap-6 pt-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-background/50 border border-border/50 shadow-sm">
                <div className="p-1.5 rounded-md bg-blue-500/10 text-blue-500">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">Client</span>
                  <span className="text-sm font-medium text-foreground">{project.client}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-background/50 border border-border/50 shadow-sm">
                <div className="p-1.5 rounded-md bg-orange-500/10 text-orange-500">
                  <Calendar className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">Deadline</span>
                  <span className="text-sm font-medium text-foreground">
                    {new Date(project.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-background/50 border border-border/50 shadow-sm">
                <div className="p-1.5 rounded-md bg-purple-500/10 text-purple-500">
                  <User className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">Owner</span>
                  <span className="text-sm font-medium text-foreground">{project.owner}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-background/50 border border-border/50 shadow-sm">
                <div className="p-1.5 rounded-md bg-green-500/10 text-green-500">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">Win Probability</span>
                  <span className={cn('text-sm font-bold', getConfidenceColor(project.winProbability))}>
                    {project.winProbability}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-8">
        <AlertDialog open={isDeleteProjectOpen} onOpenChange={setIsDeleteProjectOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete project?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the project and its associated data.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeletingProject}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  void handleDeleteProject();
                }}
                disabled={isDeletingProject}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeletingProject ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Documents & Requirements */}
          <div className="lg:col-span-2 space-y-6">
            {/* Action Buttons - Only for Analysts */}
            {/* Action Buttons merged into Tabs */}

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="w-full justify-start bg-muted/30 p-1 h-auto rounded-xl overflow-x-auto">
                {[
                  { value: 'overview', icon: FileText, label: 'Overview' },
                  { value: 'requirements', icon: CheckCircle, label: 'Requirements' },
                  { value: 'strategy', icon: Target, label: 'Strategy' },
                  { value: 'research', icon: BookOpen, label: 'Research' },
                  { value: 'questionnaire', icon: FileQuestion, label: 'Questionnaire' },
                  { value: 'drafts', icon: Edit3, label: 'Drafts' },
                  { value: 'activity', icon: Clock, label: 'Activity' },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.value;
                  return (
                    <TabsTrigger
                      key={tab.value}
                      value={tab.value}
                      className={cn(
                        "flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all duration-200 whitespace-nowrap",
                        "data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:text-foreground data-[state=inactive]:hover:bg-muted/50",
                        "data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                      )}
                    >
                      <Icon className={cn(
                        "h-4 w-4 transition-colors",
                        isActive ? "text-primary" : "text-muted-foreground"
                      )} />
                      <span>{tab.label}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              <TabsContent value="overview" className="mt-6 space-y-6">
                {/* Project Overview Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Project Overview</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isLoadingOverview ? (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Generating overview...</span>
                      </div>
                    ) : overviewSummary ? (
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {overviewSummary}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">
                        No overview available. Overview will be generated automatically based on project details and requirements.
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Documents */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-base font-semibold">Uploaded Documents</CardTitle>
                    {!isManager && (
                      <Button variant="outline" size="sm" className="gap-2" onClick={handleUploadDocument}>
                        <Upload className="h-4 w-4" />
                        Upload
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center gap-4 p-3 rounded-lg border border-border hover:border-primary/20 hover:bg-muted/50 transition-all cursor-pointer"
                        onClick={() => doc.status === 'processed' && handleDocumentClick(doc)}
                      >
                        <div className="p-2 rounded-lg bg-primary/10">
                          <FileText className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground truncate">{doc.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {doc.size} • {doc.uploadedAt}
                          </p>
                        </div>
                        {doc.status === 'processed' ? (
                          <Badge variant="secondary" className="bg-success/10 text-success">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Processed
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-warning/10 text-warning">
                            <Clock className="h-3 w-3 mr-1 animate-spin" />
                            Processing
                          </Badge>
                        )}
                        <Button variant="ghost" size="icon-sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="requirements" className="mt-6">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-semibold">All Requirements</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {requirements.length} requirement{requirements.length !== 1 ? 's' : ''} extracted
                      </p>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {requirements.length === 0 ? (
                      <div className="text-center py-12">
                        <FileQuestion className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                        <p className="text-muted-foreground">No requirements extracted yet</p>
                        <p className="text-sm text-muted-foreground mt-1">Upload documents and extract requirements to get started</p>
                      </div>
                    ) : (
                      requirements.map((req) => (
                        <div
                          key={req.id}
                          className="p-6 rounded-xl border border-border/60 bg-card hover:border-primary/30 hover:shadow-md transition-all duration-200"
                        >
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-3 flex-wrap">
                                {getCategoryBadge(req.category)}
                                {getPriorityBadge(req.priority)}
                                <div className="flex items-center gap-1.5 ml-auto">
                                  <div
                                    className={cn(
                                      'text-base font-semibold',
                                      getConfidenceColor(req.confidence)
                                    )}
                                  >
                                    {Math.round(req.confidence)}%
                                  </div>
                                  <span className="text-xs text-muted-foreground">confidence</span>
                                </div>
                              </div>
                              <h4 className="font-semibold text-foreground mb-2 text-base leading-snug">
                                {req.title}
                              </h4>
                              {req.description && (
                                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                                  {req.description}
                                </p>
                              )}
                            </div>
                          </div>
                          {req.source && (
                            <div className="mt-4 pt-4 border-t border-border/50">
                              <div className="flex items-start gap-2">
                                <FileText className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-muted-foreground mb-0.5">Source</p>
                                  <p className="text-xs text-muted-foreground break-words">
                                    {req.source}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="strategy" className="mt-6">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-base font-semibold">Win Strategy & Value Proposition</CardTitle>
                    {!isManager && (
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowValueProp(true)}>
                        <Target className="h-4 w-4" />
                        {project?.valueProposition ? 'Edit Strategy' : 'Define Strategy'}
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent>
                    {project?.valueProposition ? (
                      <div className="prose prose-sm max-w-none">
                        <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed">{project.valueProposition}</p>
                      </div>
                    ) : (
                      <div className="py-12 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-secondary/10 flex items-center justify-center mx-auto mb-4">
                          <Target className="h-8 w-8 text-secondary" />
                        </div>
                        <h3 className="text-lg font-semibold mb-2">No Value Proposition Defined</h3>
                        <p className="text-muted-foreground max-w-sm mx-auto mb-6">
                          Define your unique selling points, win themes, and competitive advantages to include in the proposal.
                        </p>
                        {!isManager && (
                          <Button variant="gradient" className="gap-2" onClick={() => setShowValueProp(true)}>
                            <Sparkles className="h-4 w-4" />
                            Generate with AI
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="research" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Research & Case Studies</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Attach relevant past performance to strengthen your proposal
                    </p>
                  </CardHeader>
                  <CardContent className="py-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center mx-auto mb-4">
                      <BookOpen className="h-8 w-8 text-accent" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Browse Case Studies</h3>
                    <p className="text-muted-foreground max-w-sm mx-auto mb-6">
                      Find and attach past performance examples that match this project's industry and requirements.
                    </p>
                    <Button variant="outline" className="gap-2 border-accent/20 hover:bg-accent/5 hover:text-accent" onClick={() => setShowCaseStudiesSidebar(true)}>
                      <BookOpen className="h-4 w-4" />
                      Open Case Studies Library
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="questionnaire" className="mt-6">
                {questionnaire.length === 0 ? (
                  <Card>
                    <CardContent className="py-16 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                        {isGeneratingQuestionnaire ? (
                          <Loader2 className="h-8 w-8 text-primary animate-spin" />
                        ) : (
                          <FileQuestion className="h-8 w-8 text-primary" />
                        )}
                      </div>
                      <h3 className="text-lg font-semibold mb-2">
                        {isGeneratingQuestionnaire ? 'Generating Questionnaire...' : 'No Questionnaire Yet'}
                      </h3>
                      <p className="text-muted-foreground max-w-sm mx-auto mb-6">
                        {isGeneratingQuestionnaire
                          ? 'AI is analyzing requirements to generate relevant questions...'
                          : 'Generate a discovery questionnaire based on the extracted requirements'}
                      </p>
                      {!isGeneratingQuestionnaire && (
                        <Button variant="gradient" className="gap-2" onClick={handleGenerateQuestionnaire}>
                          <Sparkles className="h-4 w-4" />
                          Generate Questionnaire
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-base font-semibold">Discovery Questionnaire</CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                          {questionnaire.length} questions generated from requirements
                        </p>
                      </div>

                    </CardHeader>
                    <CardContent className="space-y-4">
                      {questionnaire.map((q, index) => (
                        <div
                          key={q.id}
                          className="p-4 rounded-lg border border-border hover:border-primary/20 transition-all"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-sm font-medium text-muted-foreground">Q{index + 1}</span>
                                <Badge variant="secondary" className="bg-primary/10 text-primary text-xs">
                                  {q.category}
                                </Badge>
                                {q.required && (
                                  <Badge variant="secondary" className="bg-destructive/10 text-destructive text-xs">
                                    Required
                                  </Badge>
                                )}
                              </div>
                              <p className="font-medium text-foreground">{q.question}</p>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon-sm">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => toast.info('Edit question')}>
                                  <Edit3 className="h-4 w-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => setQuestionnaire(prev => prev.filter(item => item.id !== q.id))}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      ))}
                      <Button variant="outline" className="w-full gap-2" onClick={() => {
                        const newQ: QuestionnaireQuestion = {
                          id: String(Date.now()),
                          question: 'New question...',
                          category: 'Custom',
                          required: false
                        };
                        setQuestionnaire(prev => [...prev, newQ]);
                      }}>
                        <Plus className="h-4 w-4" />
                        Add Question
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="drafts" className="mt-6">
                {drafts.length === 0 ? (
                  <Card>
                    <CardContent className="py-16 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-secondary/10 flex items-center justify-center mx-auto mb-4">
                        <Edit3 className="h-8 w-8 text-secondary" />
                      </div>
                      <h3 className="text-lg font-semibold mb-2">No Drafts Yet</h3>
                      <p className="text-muted-foreground max-w-sm mx-auto mb-6">
                        Start creating your proposal draft with AI assistance
                      </p>
                      <Button variant="gradient" className="gap-2" onClick={handleOpenTemplateDialog}>
                        <Sparkles className="h-4 w-4" />
                        Start Draft
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <CardTitle className="text-base font-semibold">Proposal Drafts</CardTitle>
                      <Button variant="outline" size="sm" className="gap-2" onClick={handleOpenTemplateDialog}>
                        <Plus className="h-4 w-4" />
                        New Draft
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {drafts.map((draft) => (
                        <div
                          key={draft.id}
                          className="flex items-center gap-4 p-4 rounded-lg border border-border hover:border-primary/20 hover:bg-muted/50 transition-all cursor-pointer"
                          onClick={() => navigate(`/projects/${id}/compose`)}
                        >
                          <div className="p-2 rounded-lg bg-secondary/10">
                            <Edit3 className="h-5 w-5 text-secondary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground truncate">{draft.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {draft.version} • {draft.wordCount} words • Last edited {draft.lastEdited}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <p className="text-sm font-medium">{draft.completion}%</p>
                              <p className="text-xs text-muted-foreground">complete</p>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon-sm" onClick={(e) => e.stopPropagation()}>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => navigate(`/projects/${id}/compose`)}>
                                  <Edit3 className="h-4 w-4 mr-2" />
                                  Continue Editing
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => toast.info('Preview coming soon')}>
                                  <Eye className="h-4 w-4 mr-2" />
                                  Preview
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteDraft(draft.id);
                                  }}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="activity" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Activity Log</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ActivityFeed projectId={id} limit={30} />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Column - Timeline & AI Insights */}
          <div className="space-y-6">
            {/* AI Insights Card (Highlight) */}
            <Card className="border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card overflow-hidden relative shadow-lg">
              <div className="absolute top-0 right-0 p-3 opacity-20">
                <Sparkles className="h-24 w-24 text-primary rotate-12" />
              </div>
              <CardHeader className="relative z-10 pb-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-primary/20 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <CardTitle className="text-base font-semibold">AI Insights</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 relative z-10">
                {/* Dynamic insights */}
                {requirements.length === 0 && documents.length > 0 && (
                  <div className="p-3 rounded-xl bg-background/60 border border-border backdrop-blur-sm">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 p-1 rounded-full bg-warning/10">
                        <AlertCircle className="h-3.5 w-3.5 text-warning" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Action Required</p>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {documents.length} document(s) need analysis. Click a document to extract requirements.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {requirements.length > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-background/60 border border-border backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-full bg-success/10">
                        <CheckCircle className="h-4 w-4 text-success" />
                      </div>
                      <div>
                        <span className="block text-xl font-bold text-foreground">{requirements.filter(r => r.priority === 'high').length}</span>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">High Priority</span>
                      </div>
                    </div>
                    <div className="h-8 w-[1px] bg-border" />
                    <div>
                      <span className="block text-xl font-bold text-foreground">{requirements.length}</span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Total Reqs</span>
                    </div>
                  </div>
                )}

                {drafts.length > 0 && (
                  <div className="p-3 rounded-xl bg-background/60 border border-border backdrop-blur-sm">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 p-1 rounded-full bg-primary/10">
                        <Edit3 className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Draft Progress</p>
                        <div className="flex items-center gap-2 mt-2">
                          <Progress value={Math.round(drafts.reduce((sum, d) => sum + d.completion, 0) / drafts.length)} className="h-1.5 flex-1" />
                          <span className="text-xs font-medium">{Math.round(drafts.reduce((sum, d) => sum + d.completion, 0) / drafts.length)}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <Button variant="outline" className="w-full gap-2 text-primary hover:text-primary hover:bg-primary/5" onClick={() => setActiveTab('requirements')}>
                  View All Insights
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>

            {/* Progress Timeline (Design Upgrade) */}
            <Card className="border-border/50 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  Timeline
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative pl-2">
                  {/* Vertical Line */}
                  <div className="absolute left-3.5 top-2 bottom-4 w-[1px] bg-border" />

                  <div className="space-y-6">
                    {timeline.map((step, index) => (
                      <div key={step.id} className="relative flex items-center gap-4">
                        <div
                          className={cn(
                            'relative z-10 w-3 h-3 rounded-full flex-shrink-0 ring-4 ring-background transition-all duration-300',
                            step.status === 'completed'
                              ? 'bg-success ring-success/20'
                              : step.status === 'current'
                                ? 'bg-primary ring-primary/20 scale-125'
                                : 'bg-border'
                          )}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <p className={cn(
                              'text-sm font-medium leading-none truncate',
                              step.status === 'completed' ? 'text-foreground' : step.status === 'current' ? 'text-primary' : 'text-muted-foreground'
                            )}>
                              {step.label}
                            </p>
                            {step.date && (
                              <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded ml-2">
                                {step.date}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {step.status === 'completed' ? 'Done' : step.status === 'current' ? 'In Progress' : 'Pending'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Document Viewer Modal */}
      <Dialog open={showDocumentViewer} onOpenChange={setShowDocumentViewer}>
        <DialogContent className="max-w-[95vw] w-full h-[90vh] p-0 overflow-hidden" hideCloseButton>
          <DocumentViewer
            documentName={selectedDocumentName || undefined}
            sections={documentViewerContent ? [{ id: 'section-1', title: 'Document Text', content: documentViewerContent, pageNumber: 1 }] : []}
            insights={(requirements || []).map((r: any) => ({
              id: r.id,
              type: 'requirement',
              title: r.title,
              content: r.description || '',
              confidence: r.confidence || 75,
              sourceText: r.source || '',
              sourcePosition: { start: 0, end: 0 },
              severity: (r.priority === 'high' ? 'high' : r.priority === 'low' ? 'low' : 'medium'),
            }))}
            onClose={() => setShowDocumentViewer(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Template Selection Dialog */}
      <Dialog open={showTemplateDialog} onOpenChange={setShowTemplateDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Choose Proposal Template</DialogTitle>
            <DialogDescription>
              Select a template that best fits your proposal needs
            </DialogDescription>
          </DialogHeader>
          <RadioGroup value={selectedTemplate} onValueChange={setSelectedTemplate} className="mt-4 space-y-3">
            {proposalTemplates.map((template) => {
              const Icon = template.icon;
              return (
                <div key={template.id} className="relative">
                  <RadioGroupItem
                    value={template.id}
                    id={template.id}
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor={template.id}
                    className={cn(
                      "flex items-start gap-4 p-4 rounded-lg border-2 cursor-pointer transition-all",
                      "hover:border-primary/50 hover:bg-muted/50",
                      selectedTemplate === template.id
                        ? "border-primary bg-primary/5"
                        : "border-border"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                      selectedTemplate === template.id
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{template.name}</span>
                        <Badge variant="secondary" className="text-xs">
                          {template.sections} sections
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {template.description}
                      </p>
                    </div>
                  </Label>
                </div>
              );
            })}
          </RadioGroup>
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="outline" onClick={() => setShowTemplateDialog(false)}>
              Cancel
            </Button>
            <Button variant="gradient" onClick={handleStartDraft} className="gap-2">
              <Sparkles className="h-4 w-4" />
              Generate Proposal
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Generation Progress Dialog */}
      <Dialog
        open={showGenerationProgress}
        onOpenChange={(open) => {
          // Allow closing only when not actively generating.
          if (!isGeneratingProposal) {
            setShowGenerationProgress(open);
          }
        }}
      >
        <DialogContent className="max-w-md [&>button]:hidden">
          <DialogHeader className="text-center">
            <DialogTitle className="text-center">Generating Your Proposal</DialogTitle>
            <DialogDescription className="text-center">
              {proposalTemplates.find(t => t.id === selectedTemplate)?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-4">
            {generationSteps.map((step, index) => {
              const StepIcon = step.icon;
              const isComplete = generationStep > index;
              const isCurrent = generationStep === index;

              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex items-center gap-4 p-3 rounded-lg transition-all duration-300",
                    isComplete && "bg-primary/10",
                    isCurrent && "bg-muted animate-pulse"
                  )}
                  style={{
                    opacity: generationStep >= index ? 1 : 0.4,
                    transform: generationStep >= index ? 'translateX(0)' : 'translateX(-10px)',
                    transition: `all 0.3s ease-out ${index * 0.1}s`
                  }}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300",
                    isComplete && "bg-primary text-primary-foreground",
                    isCurrent && "bg-primary/20 text-primary",
                    !isComplete && !isCurrent && "bg-muted text-muted-foreground"
                  )}>
                    {isComplete ? (
                      <Check className="h-5 w-5 animate-scale-in" />
                    ) : isCurrent ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <StepIcon className="h-5 w-5" />
                    )}
                  </div>
                  <span className={cn(
                    "font-medium transition-colors duration-300",
                    isComplete && "text-primary",
                    isCurrent && "text-foreground",
                    !isComplete && !isCurrent && "text-muted-foreground"
                  )}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
          <Progress
            value={(generationStep / generationSteps.length) * 100}
            className="h-2"
          />
        </DialogContent>
      </Dialog>

      {/* Case Studies Sidebar */}
      <CaseStudiesSidebar
        open={showCaseStudiesSidebar}
        onOpenChange={setShowCaseStudiesSidebar}
        projectId={id}
      />

      {/* Value Proposition Generator */}
      <ValuePropositionGenerator
        open={showValueProp}
        onOpenChange={setShowValueProp}
        projectId={id}
        clientName={project?.client}
        industry={project?.industry}
        requirements={requirements.map((r: Requirement) => r.title)}
        onSave={async (valueProp: string) => {
          if (!id) return;
          const { error } = await projectsApi.update(id, { value_proposition: valueProp });
          if (error) {
            throw new Error(error);
          }
          // Update local state
          setProject((prev: any) => ({ ...prev, valueProposition: valueProp }));
        }}
      />
    </div>
  );
}
