import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  Send,
  History,
  Lightbulb,
  X,
  GripVertical,
  Plus,
  Trash2,
  Link2,
  ExternalLink,
  TrendingUp,
  FileText,
  Wand2,
  MessageSquare,
  Check,
  Maximize2,
  Minimize2,
  FileDown,
  Lock,
  GitCompare,
  Loader2,
} from 'lucide-react';
import { draftsApi, caseStudiesApi, aiApi, projectsApi, documentsApi, configApi } from '@/lib/api';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { ProposalSection, AISuggestion, CaseStudy } from '@/types';
import { DraftLockIndicator, SubmitLockConfirmation } from '@/components/DraftLockIndicator';
import { PDFExport } from '@/components/PDFExport';
import { DiffViewer, DiffChange } from '@/components/DiffViewer';
import { AuditLogPanel } from '@/components/AuditLogPanel';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { useAuth } from '@/contexts/AuthContext';
import { ReviewModal } from '@/components/ReviewModal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// Empty default - sections will be generated dynamically
const getEmptySections = (): ProposalSection[] => [];


export default function ProposalComposerPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Managers can only preview, not edit
  const isManager = user?.role === 'manager';

  const [sections, setSections] = useState<ProposalSection[]>([]);
  const [activeSection, setActiveSection] = useState<string>('');
  const [showEvidence, setShowEvidence] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<string>('Just now');
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [caseStudies, setCaseStudies] = useState<CaseStudy[]>([]);
  const [projectName, setProjectName] = useState<string>('Loading...');
  const [clientName, setClientName] = useState<string>('');
  const [projectIndustry, setProjectIndustry] = useState<string>('');
  const [projectDocuments, setProjectDocuments] = useState<{ id: string; name: string; type: string }[]>([]);
  const [analystName, setAnalystName] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('PresalePilot');

  // New state for Draft Lock, PDF Export, Diff View, Audit Log
  const [isLocked, setIsLocked] = useState(false);
  const [lockStatus, setLockStatus] = useState<'draft' | 'pending' | 'approved' | 'rejected' | 'changes_requested'>('draft');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showPDFExport, setShowPDFExport] = useState(false);
  const [showDiffView, setShowDiffView] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(isManager); // Managers always start in preview
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const normalizeDraftStatus = useCallback((status: any): 'draft' | 'pending' | 'approved' | 'rejected' | 'changes_requested' => {
    if (!status) return 'draft';
    if (status === 'pending_approval' || status === 'review' || status === 'pending') return 'pending';
    if (status === 'approved') return 'approved';
    if (status === 'rejected') return 'rejected';
    if (status === 'changes_requested') return 'changes_requested';
    return 'draft';
  }, []);

  // Fetch draft and case studies
  useEffect(() => {
    const fetchData = async () => {
      if (!projectId) return;
      setIsLoading(true);

      // Fetch project info first
      const { data: projectData } = await projectsApi.get(projectId);
      if (projectData) {
        setProjectName(projectData.name || 'Untitled Project');
        setClientName(projectData.client || '');
        setProjectIndustry(projectData.industry || '');
      }

      // Fetch project documents for Source Citations
      const { data: docsData } = await documentsApi.listByProject(projectId);
      if (docsData && Array.isArray(docsData)) {
        setProjectDocuments(docsData.map((d: any) => ({
          id: d.id,
          name: d.name || 'Unknown Document',
          type: d.type || 'rfp'
        })));
      }

      // Fetch drafts for this project
      const { data: draftsData } = await draftsApi.listByProject(projectId);
      if (draftsData && Array.isArray(draftsData) && draftsData.length > 0) {
        const draft = draftsData[0];
        setDraftId(draft.id);
        const normalizedStatus = normalizeDraftStatus(draft.status);
        setLockStatus(normalizedStatus);
        setIsLocked(normalizedStatus === 'pending' || normalizedStatus === 'approved');

        // Get analyst name from draft owner or created_by
        if (draft.owner_name || draft.created_by_name) {
          setAnalystName(draft.owner_name || draft.created_by_name);
        }

        if (draft.sections && Array.isArray(draft.sections)) {
          const mappedSections = draft.sections.map((s: any, idx: number) => ({
            id: s.id || String(idx),
            title: s.title,
            content: s.content || '',
            order: s.order || idx + 1,
            wordCount: s.content?.split(/\s+/).filter(Boolean).length || 0,
            status: s.status || 'draft',
            aiSuggestions: s.ai_suggestions || [],
            linkedCaseStudies: s.linked_case_studies || [],
            lastEdited: s.updated_at ? new Date(s.updated_at).toLocaleString() : 'Just now',
          }));
          setSections(mappedSections);
          if (mappedSections.length > 0) {
            setActiveSection(mappedSections[0].id);
          }
        }
      } else {
        // No existing draft - generate one dynamically using AI
        await generateProposalDraft();
      }

      // Fetch recommended case studies
      const { data: csData } = await aiApi.recommendCaseStudies(projectId);
      if (csData && csData.recommendations && Array.isArray(csData.recommendations)) {
        setCaseStudies(csData.recommendations.map((cs: any) => ({
          id: cs.id,
          title: cs.title,
          industry: cs.industry || 'Other',
          client: cs.client,
          summary: cs.summary || '',
          metrics: cs.metrics || [],
          relevanceScore: cs.relevance_score || 0,
          tags: cs.tags || [],
        })));
      }

      setIsLoading(false);
    };

    fetchData();
  }, [projectId, normalizeDraftStatus]);

  // Fetch company name from config
  useEffect(() => {
    const fetchCompanyName = async () => {
      try {
        const { data } = await configApi.getOrganization();
        if (data?.company_name) {
          setCompanyName(data.company_name);
        }
      } catch (error) {
        console.error('Failed to fetch company name', error);
      }
    };
    fetchCompanyName();
  }, []);

  // Helper to replace company name placeholders in content
  const replaceCompanyPlaceholder = useCallback((content: string): string => {
    if (!content) return content;
    return content
      .replace(/\[Your Company Name\]/gi, companyName)
      .replace(/\[Company Name\]/gi, companyName)
      .replace(/\[your company\]/gi, companyName);
  }, [companyName]);

  // Generate proposal draft using AI
  const generateProposalDraft = async () => {
    if (!projectId) return;

    setIsGenerating(true);
    toast.info('Generating proposal draft using AI...', { duration: 3000 });

    try {
      const { data, error } = await aiApi.generateProposal(projectId, undefined, true);

      if (error) {
        toast.error('Failed to generate proposal: ' + error);
        // Set empty sections so user can add manually
        setSections(getEmptySections());
        return;
      }

      // Backend wraps payload in AIResponse: { success, data: { draft_id, sections, ... } }
      const responseData = (data as any)?.data;

      if (responseData && responseData.draft_id) {
        setDraftId(responseData.draft_id);

        if (responseData.sections && Array.isArray(responseData.sections)) {
          const mappedSections = responseData.sections.map((s: any, idx: number) => ({
            id: s.id || String(idx),
            title: s.title || 'Untitled Section',
            content: s.content || '',
            order: s.order || idx + 1,
            wordCount: s.content?.split(/\s+/).filter(Boolean).length || 0,
            status: s.status || 'ai-generated',
            aiSuggestions: s.ai_suggestions || [],
            linkedCaseStudies: s.linked_case_studies || [],
            lastEdited: 'Just now',
          }));

          setSections(mappedSections);
          if (mappedSections.length > 0) {
            setActiveSection(mappedSections[0].id);
          }
          toast.success('Proposal draft generated successfully!');
        }
      }
    } catch (err) {
      console.error('Error generating proposal:', err);
      toast.error('Failed to generate proposal draft');
      setSections(getEmptySections());
    } finally {
      setIsGenerating(false);
    }
  };

  const currentSection = sections.find(s => s.id === activeSection);
  const linkedCaseStudies = currentSection?.linkedCaseStudies?.map(
    id => caseStudies.find(cs => cs.id === id)
  ).filter(Boolean) as CaseStudy[];

  // Calculate changes for DiffViewer
  const changes = sections.reduce((acc, section) => {
    // 1. Section Creation/Content
    if (section.content) {
      acc.push({
        id: `create-${section.id}`,
        section: section.title,
        type: 'addition',
        newText: section.content.substring(0, 150) + (section.content.length > 150 ? '...' : ''),
        author: section.status === 'ai-generated' ? 'ai' : 'analyst',
        timestamp: section.lastEdited || 'Just now'
      });
    }

    // 2. Applied Suggestions
    if (section.aiSuggestions) {
      section.aiSuggestions.filter(s => s.applied).forEach(s => {
        acc.push({
          id: s.id,
          section: section.title,
          type: 'modification',
          originalText: s.originalText,
          newText: s.suggestedText,
          author: 'ai',
          timestamp: 'Just now'
        });
      });
    }

    return acc;
  }, [] as DiffChange[]);

  // Confidence score calculation
  const confidenceScore = Math.round(
    sections.reduce((acc, s) => {
      if (s.status === 'approved') return acc + 100;
      if (s.status === 'reviewed') return acc + 85;
      if (s.status === 'ai-generated') return acc + 70;
      return acc + 50;
    }, 0) / (sections.length || 1)
  );

  // Autosave simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setIsSaving(true);
      setTimeout(() => {
        setIsSaving(false);
        setLastSaved('Just now');
      }, 1000);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSave = useCallback(async () => {
    if (!draftId || isLocked) return;
    setIsSaving(true);

    const { error } = await draftsApi.update(draftId, {
      sections: sections.map(s => ({
        id: s.id,
        title: s.title,
        content: s.content,
        order: s.order,
        status: s.status,
        linked_case_studies: s.linkedCaseStudies,
      })),
    });

    if (error) {
      toast.error('Failed to save draft');
    } else {
      setLastSaved('Just now');
      toast.success('Draft saved');
    }
    setIsSaving(false);
  }, [draftId, sections, isLocked]);

  const handleContentChange = (content: string) => {
    setSections(prev => prev.map(s =>
      s.id === activeSection
        ? { ...s, content, wordCount: content.split(/\s+/).filter(Boolean).length, lastEdited: 'Just now' }
        : s
    ));
  };

  const handleApplySuggestion = (suggestionId: string) => {
    setSections(prev => prev.map(s => {
      if (s.id !== activeSection) return s;
      const suggestion = s.aiSuggestions?.find(sg => sg.id === suggestionId);
      if (!suggestion) return s;

      return {
        ...s,
        content: s.content.replace(suggestion.originalText, suggestion.suggestedText),
        aiSuggestions: s.aiSuggestions?.map(sg =>
          sg.id === suggestionId ? { ...sg, applied: true } : sg
        ),
      };
    }));
  };

  const handleDismissSuggestion = (suggestionId: string) => {
    setSections(prev => prev.map(s =>
      s.id === activeSection
        ? { ...s, aiSuggestions: s.aiSuggestions?.filter(sg => sg.id !== suggestionId) }
        : s
    ));
  };

  const handleRegenerateSection = () => {
    setSections(prev => prev.map(s =>
      s.id === activeSection
        ? { ...s, status: 'ai-generated' as const, lastEdited: 'Just now' }
        : s
    ));
  };

  const handleLinkCaseStudy = (caseStudyId: string) => {
    setSections(prev => prev.map(s =>
      s.id === activeSection
        ? {
          ...s,
          linkedCaseStudies: s.linkedCaseStudies?.includes(caseStudyId)
            ? s.linkedCaseStudies.filter(id => id !== caseStudyId)
            : [...(s.linkedCaseStudies || []), caseStudyId]
        }
        : s
    ));
  };

  const handleAddSection = () => {
    if (!newSectionTitle.trim()) return;
    const newSection: ProposalSection = {
      id: `section-${Date.now()}`,
      title: newSectionTitle,
      content: '',
      order: sections.length + 1,
      wordCount: 0,
      status: 'draft',
      linkedCaseStudies: [],
      lastEdited: 'Just now',
    };
    setSections(prev => [...prev, newSection]);
    setActiveSection(newSection.id);
    setNewSectionTitle('');
    setShowAddSection(false);
  };

  const handleDeleteSection = (sectionId: string) => {
    if (isLocked) return;
    setSections(prev => prev.filter(s => s.id !== sectionId));
    if (activeSection === sectionId) {
      setActiveSection(sections[0]?.id || '');
    }
  };

  const handleSubmitForReview = async (reviewerId: string) => {
    if (!draftId) return;
    const { error } = await draftsApi.submit(draftId, reviewerId);
    if (error) {
      toast.error('Failed to submit for review');
    } else {
      setIsLocked(true);
      setLockStatus('pending');
      toast.success('Draft submitted for review');
    }
    setShowSubmitConfirm(false);
  };

  const handleUnlock = () => {
    setIsLocked(false);
    setLockStatus('draft');
  };

  const getStatusBadge = (status: ProposalSection['status']) => {
    const config = {
      draft: { label: 'Draft', className: 'bg-muted text-muted-foreground' },
      'ai-generated': { label: 'AI Generated', className: 'bg-secondary/10 text-secondary' },
      reviewed: { label: 'Reviewed', className: 'bg-warning/10 text-warning' },
      approved: { label: 'Approved', className: 'bg-success/10 text-success' },
    };
    const { label, className } = config[status];
    return <Badge variant="secondary" className={className}>{label}</Badge>;
  };

  if (isLoading || isGenerating) {
    return (
      <div className="h-screen bg-background flex flex-col items-center justify-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        {isGenerating && (
          <div className="text-center">
            <p className="text-lg font-medium text-foreground">Generating Proposal Draft</p>
            <p className="text-sm text-muted-foreground">AI is analyzing project requirements...</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className={cn(
        "flex flex-col bg-background",
        isFullscreen ? "fixed inset-0 z-50" : "h-screen"
      )}>
        {/* Header */}
        <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Button variant="ghost" size="icon-sm" onClick={() => navigate(`/projects/${projectId}`)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0 flex-1 max-w-md">
              <h1 className="font-semibold text-foreground text-sm">Proposal Draft Composer</h1>
              <p className="text-xs text-muted-foreground truncate" title={`${clientName ? `${clientName} - ` : ''}${projectName}`}>
                {clientName ? `${clientName} - ` : ''}{projectName}
              </p>
            </div>

            {/* Draft Lock Indicator */}
            <DraftLockIndicator
              isLocked={isLocked}
              lockedBy={analystName || 'Unknown Analyst'}
              lockedAt={lastSaved}
              status={lockStatus}
              onUnlock={handleUnlock}
              canUnlock={!isManager}
            />
          </div>

          <div className="flex items-center gap-3">
            {/* Autosave indicator */}
            {!isLocked && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {isSaving ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    <span>Saved {lastSaved}</span>
                  </>
                )}
              </div>
            )}

            <Separator orientation="vertical" className="h-6" />

            {/* Confidence Score */}
            <div className="flex items-center gap-2">
              <div className="text-sm text-muted-foreground">Confidence</div>
              <div className={cn(
                "font-semibold",
                confidenceScore >= 80 ? "text-success" : confidenceScore >= 60 ? "text-warning" : "text-destructive"
              )}>
                {confidenceScore}%
              </div>
            </div>

            <Separator orientation="vertical" className="h-6" />

            {/* Audit Log Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" onClick={() => setShowAuditLog(true)}>
                  <History className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Activity Log</TooltipContent>
            </Tooltip>

            {/* Diff View Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" onClick={() => setShowDiffView(true)}>
                  <GitCompare className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>View Changes</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" onClick={() => setIsFullscreen(!isFullscreen)}>
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</TooltipContent>
            </Tooltip>

            {/* Save Button - Hidden for managers */}
            {!isManager && (
              <Button variant="outline" className="gap-2" onClick={handleSave} disabled={isLocked}>
                <Save className="h-4 w-4" />
                Save
              </Button>
            )}

            {/* PDF Export Button */}
            <Button variant="outline" className="gap-2" onClick={() => setShowPDFExport(true)}>
              <FileDown className="h-4 w-4" />
              Export PDF
            </Button>

            {/* Submit for Review Button - Hidden for managers */}
            {!isManager && (
              !isLocked ? (
                <Button variant="gradient" className="gap-2" onClick={() => setShowSubmitConfirm(true)}>
                  <Send className="h-4 w-4" />
                  Submit for Review
                </Button>
              ) : (
                <Button variant="outline" className="gap-2" disabled>
                  <Lock className="h-4 w-4" />
                  Submitted
                </Button>
              )
            )}

            {/* Manager Review Actions */}
            {isManager && lockStatus === 'pending' && (
              <Button
                variant="gradient"
                className="gap-2"
                onClick={() => setShowReviewModal(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                Review & Decide
              </Button>
            )}

            {/* Publish as Case Study - For approved drafts */}
            {isManager && lockStatus === 'approved' && draftId && (
              <Button
                variant="gradient"
                className="gap-2 bg-gradient-to-r from-secondary to-accent"
                onClick={async () => {
                  setIsPublishing(true);
                  try {
                    const { data, error } = await draftsApi.publishAsCaseStudy(draftId);
                    if (error) {
                      toast.error('Failed to publish: ' + error);
                    } else {
                      toast.success('Proposal published as case study!');
                      navigate('/case-studies');
                    }
                  } catch (err) {
                    toast.error('Failed to publish case study');
                  } finally {
                    setIsPublishing(false);
                  }
                }}
                disabled={isPublishing}
              >
                {isPublishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <BookOpen className="h-4 w-4" />
                )}
                Publish as Case Study
              </Button>
            )}

            {/* Manager Preview Badge */}
            {isManager && (
              <Badge variant="secondary" className="bg-primary/10 text-primary gap-1.5 py-1.5 px-3">
                <Eye className="h-3.5 w-3.5" />
                Manager Preview
              </Badge>
            )}
          </div>
        </header>

        {/* Main Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Sidebar - Section Navigation */}
          <aside className="w-72 border-r border-border bg-card shrink-0 flex flex-col">
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-sm text-foreground">Sections</h2>
                {!isManager && (
                  <Button variant="ghost" size="icon-sm" onClick={() => setShowAddSection(true)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Progress value={(sections.filter(s => s.status === 'approved' || s.status === 'reviewed').length / sections.length) * 100} className="h-1.5" />
              <p className="text-xs text-muted-foreground mt-2">
                {sections.filter(s => s.status === 'approved' || s.status === 'reviewed').length} of {sections.length} sections reviewed
              </p>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {sections.map((section, index) => (
                  <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={cn(
                      "w-full text-left p-2.5 rounded-lg transition-all group",
                      activeSection === section.id
                        ? "bg-primary/10 border border-primary/20"
                        : "hover:bg-muted border border-transparent"
                    )}
                  >
                    <div className="flex items-start gap-1.5">
                      <GripVertical className="h-3.5 w-3.5 text-muted-foreground/50 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-muted-foreground">{index + 1}.</span>
                          <span className={cn(
                            "font-medium text-sm truncate",
                            activeSection === section.id ? "text-primary" : "text-foreground"
                          )}>
                            {section.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          {section.status === 'approved' && <CheckCircle2 className="h-3 w-3 text-success" />}
                          {section.status === 'reviewed' && <Clock className="h-3 w-3 text-warning" />}
                          {section.status === 'ai-generated' && <Sparkles className="h-3 w-3 text-secondary" />}
                          {section.status === 'draft' && <FileText className="h-3 w-3 text-muted-foreground" />}
                          <span className="text-xs text-muted-foreground">{section.wordCount} words</span>
                          {section.aiSuggestions && section.aiSuggestions.filter(s => !s.applied).length > 0 && (
                            <Badge variant="secondary" className="h-4 px-1 text-[10px] bg-secondary/10 text-secondary">
                              {section.aiSuggestions.filter(s => !s.applied).length}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </aside>

          {/* Center - Rich Text Editor */}
          <main className="flex-1 flex flex-col overflow-hidden bg-muted/30">
            {currentSection && (
              <>
                {/* Section Header */}
                <div className="px-4 py-3 bg-card border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-foreground truncate max-w-xs">{currentSection.title}</h2>
                    {getStatusBadge(currentSection.status)}
                    {linkedCaseStudies && linkedCaseStudies.length > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                        <Link2 className="h-3 w-3" />
                        {linkedCaseStudies.length} linked
                      </div>
                    )}
                  </div>
                  {/* Section action buttons - Hidden for managers */}
                  {!isManager && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={handleRegenerateSection}>
                        <Wand2 className="h-3 w-3" />
                        Regenerate
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-destructive hover:text-destructive"
                        onClick={() => handleDeleteSection(currentSection.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Editor Area */}
                <div className="flex-1 overflow-auto">
                  <div className="max-w-4xl mx-auto py-8 px-8">
                    {/* AI Suggestions Banner - Hidden for managers */}
                    {!isManager && currentSection.aiSuggestions && currentSection.aiSuggestions.filter(s => !s.applied).length > 0 && (
                      <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-secondary/10 via-secondary/5 to-transparent border border-secondary/20">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-lg bg-secondary/20">
                            <Lightbulb className="h-4 w-4 text-secondary" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-medium text-foreground mb-1">AI Suggestions Available</h3>
                            <p className="text-sm text-muted-foreground">
                              {currentSection.aiSuggestions.filter(s => !s.applied).length} suggestions to improve this section
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 space-y-3 max-h-[300px] overflow-y-auto pr-2">
                          {currentSection.aiSuggestions.filter(s => !s.applied).slice(0, 3).map(suggestion => (
                            <div key={suggestion.id} className="p-4 rounded-xl bg-card border border-border hover:border-primary/30 transition-colors">
                              {/* Header row */}
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <Badge
                                    variant="secondary"
                                    className={cn(
                                      "capitalize text-xs",
                                      suggestion.type === 'improvement' && "bg-primary/10 text-primary",
                                      suggestion.type === 'expansion' && "bg-secondary/10 text-secondary"
                                    )}
                                  >
                                    {suggestion.type}
                                  </Badge>
                                  <span className={cn(
                                    "text-xs font-medium px-2 py-0.5 rounded-full",
                                    suggestion.confidence >= 85 ? "bg-success/10 text-success" :
                                      suggestion.confidence >= 70 ? "bg-warning/10 text-warning" :
                                        "bg-muted text-muted-foreground"
                                  )}>
                                    {suggestion.confidence}% confidence
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-success hover:bg-success/10"
                                    onClick={() => handleApplySuggestion(suggestion.id)}
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => handleDismissSuggestion(suggestion.id)}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>

                              {/* Content comparison */}
                              <div className="space-y-2">
                                <div className="p-2 rounded-lg bg-destructive/5 border border-destructive/10">
                                  <p className="text-xs text-muted-foreground mb-1">Original:</p>
                                  <p className="text-sm text-muted-foreground line-through line-clamp-2">{suggestion.originalText}</p>
                                </div>
                                <div className="p-2 rounded-lg bg-success/5 border border-success/10">
                                  <p className="text-xs text-success mb-1">Suggested:</p>
                                  <p className="text-sm text-foreground line-clamp-2">{suggestion.suggestedText}</p>
                                </div>
                              </div>

                              {/* Reason */}
                              <p className="text-xs text-muted-foreground mt-2 italic">{suggestion.reason}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Rich Text Editor */}
                    <div className="bg-card rounded-xl border border-border shadow-sm">
                      {/* Editor/Preview Toggle */}
                      <div className="px-6 py-2 border-b border-border flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {!isManager && (
                            <Button
                              variant={!isPreviewMode ? "default" : "ghost"}
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => setIsPreviewMode(false)}
                            >
                              Edit
                            </Button>
                          )}
                          <Button
                            variant={isPreviewMode || isManager ? "default" : "ghost"}
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => setIsPreviewMode(true)}
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            Preview
                          </Button>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {isManager ? 'Read-only preview' : isPreviewMode ? 'Viewing formatted content' : 'Editing raw content'}
                        </span>
                      </div>

                      {/* Content Area */}
                      {isPreviewMode ? (
                        <ScrollArea className="h-[500px]">
                          <div className="p-6">
                            <MarkdownRenderer content={replaceCompanyPlaceholder(currentSection.content)} />
                          </div>
                        </ScrollArea>
                      ) : (
                        <Textarea
                          value={replaceCompanyPlaceholder(currentSection.content)}
                          onChange={(e) => handleContentChange(e.target.value)}
                          placeholder="Start writing your proposal section..."
                          className="min-h-[500px] border-0 resize-none focus-visible:ring-0 text-base leading-relaxed p-6"
                          disabled={isLocked || isManager}
                        />
                      )}

                      <div className="px-6 py-3 border-t border-border flex items-center justify-between text-sm text-muted-foreground">
                        <div className="flex items-center gap-4">
                          <span>{currentSection.wordCount} words</span>
                          <span>Last edited {currentSection.lastEdited}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" className="gap-1.5 text-xs h-7">
                            <MessageSquare className="h-3 w-3" />
                            Add Comment
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </main>

          {/* Right Sidebar - Evidence Panel */}
          {showEvidence && (
            <aside className="w-80 border-l border-border bg-card shrink-0 flex flex-col">
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h2 className="font-semibold text-sm text-foreground">Evidence Panel</h2>
                <Button variant="ghost" size="icon-sm" onClick={() => setShowEvidence(false)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <ScrollArea className="flex-1">
                <div className="p-4 space-y-6">
                  {/* Linked Case Studies */}
                  <div>
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                      Linked Case Studies
                    </h3>
                    {linkedCaseStudies && linkedCaseStudies.length > 0 ? (
                      <div className="space-y-3">
                        {linkedCaseStudies.map(cs => (
                          <div key={cs.id} className="p-3 rounded-lg border border-border hover:border-primary/20 transition-all">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <h4 className="font-medium text-sm text-foreground">{cs.title}</h4>
                              <Badge variant="secondary" className="bg-success/10 text-success text-xs shrink-0">
                                {cs.relevanceScore}%
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mb-2">{cs.summary}</p>
                            <div className="flex flex-wrap gap-1">
                              {cs.metrics.slice(0, 2).map((metric, i) => (
                                <Badge key={i} variant="secondary" className="text-[10px] h-5">
                                  {typeof metric === 'string' ? metric : `${metric.label}: ${metric.value}`}
                                </Badge>
                              ))}
                            </div>
                            <div className="mt-2 pt-2 border-t border-border flex items-center justify-between">
                              <Button variant="ghost" size="sm" className="h-6 text-xs gap-1">
                                <ExternalLink className="h-3 w-3" />
                                View
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs text-destructive hover:text-destructive gap-1"
                                onClick={() => handleLinkCaseStudy(cs.id)}
                              >
                                <X className="h-3 w-3" />
                                Unlink
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-4 text-sm text-muted-foreground">
                        No case studies linked to this section
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* Recommended Case Studies */}
                  <div>
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                      Recommended Case Studies
                    </h3>
                    <div className="space-y-3">
                      {caseStudies
                        .filter(cs => !currentSection?.linkedCaseStudies?.includes(cs.id))
                        .slice(0, 3)
                        .map(cs => (
                          <div
                            key={cs.id}
                            className="p-3 rounded-lg border border-dashed border-border hover:border-primary/30 hover:bg-muted/50 transition-all cursor-pointer"
                            onClick={() => handleLinkCaseStudy(cs.id)}
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <h4 className="font-medium text-sm text-foreground">{cs.title}</h4>
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <TrendingUp className="h-3 w-3" />
                                {cs.relevanceScore}%
                              </div>
                            </div>
                            <Badge variant="secondary" className="text-[10px] h-5 mb-2">
                              {cs.industry}
                            </Badge>
                            <p className="text-xs text-muted-foreground line-clamp-2">{cs.summary}</p>
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-primary font-medium">
                              <Plus className="h-3 w-3" />
                              Click to link
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  <Separator />

                  {/* Citation Preview */}
                  <div>
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                      Source Citations
                    </h3>
                    <div className="space-y-2">
                      {projectDocuments.length > 0 ? (
                        projectDocuments.map((doc) => (
                          <div key={doc.id} className="p-3 rounded-lg bg-muted/50 border border-border">
                            <div className="flex items-center gap-2 mb-1.5">
                              <FileText className="h-3.5 w-3.5 text-primary" />
                              <span className="text-sm font-medium text-foreground truncate">{doc.name}</span>
                            </div>
                            <p className="text-xs text-muted-foreground capitalize">{doc.type} Document</p>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-4 text-sm text-muted-foreground">
                          No documents uploaded to this project
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </ScrollArea>
            </aside>
          )}

          {/* Toggle Evidence Panel */}
          {!showEvidence && (
            <Button
              variant="outline"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full shadow-lg border-border"
              onClick={() => setShowEvidence(true)}
            >
              <BookOpen className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Add Section Dialog */}
        <Dialog open={showAddSection} onOpenChange={setShowAddSection}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Section</DialogTitle>
              <DialogDescription>
                Add a new section to your proposal draft.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <input
                type="text"
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="Section title..."
                className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                onKeyDown={(e) => e.key === 'Enter' && handleAddSection()}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddSection(false)}>Cancel</Button>
              <Button variant="gradient" onClick={handleAddSection}>Add Section</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Version History Dialog */}
        <Dialog open={showVersionHistory} onOpenChange={setShowVersionHistory}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Version History</DialogTitle>
              <DialogDescription>
                View and restore previous versions of this proposal.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-3">
              {sections.length > 0 ? (
                <>
                  <div className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-primary/20 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
                        v1
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Current draft</p>
                        <p className="text-xs text-muted-foreground">AI Generated • {lastSaved}</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="bg-success/10 text-success">Current</Badge>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No version history available</p>
                  <p className="text-sm mt-1">Versions will appear here as you save changes</p>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Submit Confirmation Dialog */}
        <Dialog open={showSubmitConfirm} onOpenChange={setShowSubmitConfirm}>
          <DialogContent>
            <SubmitLockConfirmation
              onConfirm={handleSubmitForReview}
              onCancel={() => setShowSubmitConfirm(false)}
            />
          </DialogContent>
        </Dialog>

        {/* PDF Export Dialog */}
        <PDFExport
          open={showPDFExport}
          onOpenChange={setShowPDFExport}
          proposalTitle={`Proposal - ${projectName}`}
          clientName={clientName || 'Client'}
          sectionCount={sections.length}
          wordCount={sections.reduce((acc, s) => acc + s.wordCount, 0)}
          sections={sections.map(s => ({
            id: s.id,
            title: s.title,
            content: s.content,
            wordCount: s.wordCount
          }))}
        />

        {/* Diff Viewer Dialog */}
        <DiffViewer
          open={showDiffView}
          onOpenChange={setShowDiffView}
          proposalTitle={`Proposal - ${projectName}`}
          version={1}
          changes={changes}
        />

        {/* Audit Log Panel */}
        <AuditLogPanel
          open={showAuditLog}
          onOpenChange={setShowAuditLog}
          projectName={projectName}
        />

        {/* Manager Review Modal */}
        {isManager && draftId && (
          <ReviewModal
            isOpen={showReviewModal}
            onClose={() => setShowReviewModal(false)}
            draft={{
              id: draftId,
              title: projectName,
              projectName: clientName || projectName,
              status: lockStatus,
            }}
            onActionComplete={() => {
              navigate(-1); // Go back to dashboard after action
            }}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
