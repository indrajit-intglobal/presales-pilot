import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Upload,
  Filter,
  BookOpen,
  FileText,
  Building2,
  Tag,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  CheckCircle,
  Clock,
  Plus,
  Sparkles,
  Database,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import { cn } from '@/lib/utils';
import { caseStudiesApi, documentsApi } from '@/lib/api';
import { toast } from 'sonner';

interface CaseStudy {
  id: string;
  title: string;
  client: string;
  industry: string;
  summary: string;
  metrics: Array<{ label: string; value: string } | string>;
  tags: string[];
  indexStatus: 'indexed' | 'processing' | 'error';
  createdAt: string;
  projectValue?: number;
  projectDeadline?: string;
  analystName?: string;
  fullSections?: Array<{ title: string; content: string; word_count?: number }>;
}

interface Document {
  id: string;
  name: string;
  type: string;
  industry: string;
  tags: string[];
  indexStatus: 'indexed' | 'processing' | 'error';
  uploadedAt: string;
  size: string;
  projectName?: string;
}

export default function KnowledgeBasePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('case-studies');
  const [caseStudies, setCaseStudies] = useState<CaseStudy[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCaseStudy, setSelectedCaseStudy] = useState<CaseStudy | null>(null);
  const [showCaseStudyDetail, setShowCaseStudyDetail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'case-study' | 'document'; id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [showDocumentPreview, setShowDocumentPreview] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadType, setUploadType] = useState<'case-study' | 'document'>('document');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (file: File) => {
    if (!file) return;

    setIsUploading(true);
    try {
      if (uploadType === 'case-study') {
        // For case studies, create from file content (simplified - in production would parse file)
        const formData = new FormData();
        formData.append('file', file);

        // Create a basic case study entry
        const { data, error } = await caseStudiesApi.create({
          title: file.name.replace(/\.[^.]+$/, ''),
          client: 'Uploaded',
          industry: 'General',
          summary: `Uploaded from ${file.name}`,
          metrics: [],
          tags: ['uploaded'],
        });

        if (error) {
          toast.error(error);
        } else {
          toast.success('Case study created successfully');
          setCaseStudies(prev => [{
            id: data.id,
            title: data.title,
            client: data.client,
            industry: data.industry || 'General',
            summary: data.summary || '',
            metrics: data.metrics || [],
            tags: data.tags || [],
            indexStatus: 'processing',
            createdAt: new Date().toISOString(),
          }, ...prev]);
          setIsUploadDialogOpen(false);
        }
      } else {
        // For documents, we need a project - for now show info message
        toast.info('Documents must be uploaded to a specific project. Go to a project to upload documents.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDropZoneClick = (type: 'case-study' | 'document') => {
    setUploadType(type);
    fileInputRef.current?.click();
  };

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);

      // Fetch case studies
      const { data: csData, error: csError } = await caseStudiesApi.list(undefined, searchQuery || undefined);
      if (csData && !csError) {
        const mapped = (Array.isArray(csData) ? csData : []).map((cs: any) => ({
          id: cs.id,
          title: cs.title,
          client: cs.client,
          industry: cs.industry || 'Other',
          summary: cs.summary || '',
          metrics: cs.metrics_json || cs.metrics || [],
          tags: cs.tags || [],
          indexStatus: cs.index_status || 'indexed',
          createdAt: cs.created_at,
          projectValue: cs.project_value,
          projectDeadline: cs.project_deadline,
          analystName: cs.analyst_name,
          fullSections: cs.full_sections || [],
        }));
        setCaseStudies(mapped);
      }

      // Fetch documents from all projects
      const { data: docData, error: docError } = await documentsApi.listAll();
      if (docData && !docError) {
        const mappedDocs: Document[] = (Array.isArray(docData) ? docData : []).map((doc: any) => ({
          id: doc.id,
          name: doc.name,
          type: doc.type || 'rfp',
          industry: doc.industry || 'General',
          tags: doc.tags || [],
          indexStatus: (doc.status === 'processed' ? 'indexed' : doc.status === 'error' ? 'error' : 'processing') as 'indexed' | 'processing' | 'error',
          uploadedAt: doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString() : 'Unknown',
          size: doc.size || '0 KB',
          projectName: doc.project_name,
        }));
        setDocuments(mappedDocs);
      }

      setIsLoading(false);
    };

    const debounce = setTimeout(fetchData, 300);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  const handleDeleteCaseStudy = async (id: string, title: string) => {
    setDeleteTarget({ type: 'case-study', id, name: title });
  };

  const handleDeleteDocument = async (id: string, name: string) => {
    setDeleteTarget({ type: 'document', id, name });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    if (deleteTarget.type === 'case-study') {
      const { error } = await caseStudiesApi.delete(deleteTarget.id);
      if (!error) {
        setCaseStudies(prev => prev.filter(cs => cs.id !== deleteTarget.id));
        toast.success('Case study deleted');
      } else {
        toast.error('Failed to delete case study');
      }
    } else {
      const { error } = await documentsApi.delete(deleteTarget.id);
      if (!error) {
        setDocuments(prev => prev.filter(doc => doc.id !== deleteTarget.id));
        toast.success('Document deleted');
      } else {
        toast.error('Failed to delete document');
      }
    }

    setIsDeleting(false);
    setDeleteTarget(null);
  };

  const handleViewCaseStudy = (study: CaseStudy) => {
    setSelectedCaseStudy(study);
    setShowCaseStudyDetail(true);
  };

  const handleViewDocument = (doc: Document) => {
    setSelectedDocument(doc);
    setShowDocumentPreview(true);
  };


  const getStatusBadge = (status: 'indexed' | 'processing' | 'error') => {
    const styles = {
      indexed: 'bg-success/10 text-success border-success/20',
      processing: 'bg-warning/10 text-warning border-warning/20',
      error: 'bg-destructive/10 text-destructive border-destructive/20',
    };
    const icons = {
      indexed: <CheckCircle className="h-3 w-3" />,
      processing: <Clock className="h-3 w-3 animate-spin" />,
      error: <span className="h-3 w-3">!</span>,
    };
    return (
      <Badge variant="outline" className={cn('gap-1.5 font-medium', styles[status])}>
        {icons[status]}
        {status === 'indexed' ? 'Indexed' : status === 'processing' ? 'Processing' : 'Error'}
      </Badge>
    );
  };

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Knowledge Base</h1>
          <p className="text-muted-foreground mt-2">
            Manage case studies and documents for AI-powered proposal generation
          </p>
        </div>
        <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="gradient" size="lg" className="gap-2 shadow-glow">
              <Upload className="h-5 w-5" />
              Upload Content
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md glass border-white/10">
            <DialogHeader>
              <DialogTitle className="text-xl">Upload to Knowledge Base</DialogTitle>
              <DialogDescription>
                Add case studies or documents to enhance proposal generation
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.pptx"
                onChange={handleFileSelect}
                className="hidden"
              />
              <div
                className="border-2 border-dashed border-white/10 rounded-2xl p-8 text-center hover:border-primary/30 transition-all cursor-pointer group bg-background/30"
                onClick={() => handleDropZoneClick('case-study')}
              >
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  {isUploading ? (
                    <Loader2 className="h-8 w-8 text-primary animate-spin" />
                  ) : (
                    <Upload className="h-8 w-8 text-primary" />
                  )}
                </div>
                <p className="text-sm font-medium text-foreground mb-1">
                  {isUploading ? 'Uploading...' : 'Drop files here or click to upload'}
                </p>
                <p className="text-xs text-muted-foreground">
                  PDF, DOCX, PPTX up to 50MB
                </p>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 border-white/10"
                  onClick={() => handleDropZoneClick('case-study')}
                  disabled={isUploading}
                >
                  <BookOpen className="h-4 w-4 mr-2" />
                  Case Study
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 border-white/10"
                  onClick={() => handleDropZoneClick('document')}
                  disabled={isUploading}
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Document
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: 'Case Studies', value: caseStudies.length.toString(), icon: BookOpen, color: 'text-primary' },
          { label: 'Documents', value: documents.length.toString(), icon: FileText, color: 'text-secondary' },
          { label: 'Indexed', value: `${caseStudies.filter(c => c.indexStatus === 'indexed').length + documents.filter(d => d.indexStatus === 'indexed').length}`, icon: Database, color: 'text-success' },
          { label: 'Processing', value: `${caseStudies.filter(c => c.indexStatus === 'processing').length}`, icon: Clock, color: 'text-warning' },
        ].map((stat) => (
          <Card key={stat.label} className="glass border-white/5 hover:border-white/10 transition-all">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5">
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search & Filters */}
      <Card className="glass border-white/5">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder="Search case studies and documents..."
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
            value="case-studies"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary px-6 py-4 gap-2 text-muted-foreground"
          >
            <BookOpen className="h-4 w-4" />
            Case Studies
            <Badge variant="outline" className="ml-1 border-white/10 bg-white/5">
              {caseStudies.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="documents"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary px-6 py-4 gap-2 text-muted-foreground"
          >
            <FileText className="h-4 w-4" />
            Documents
            <Badge variant="outline" className="ml-1 border-white/10 bg-white/5">
              {documents.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="case-studies" className="mt-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {caseStudies.map((study, index) => (
              <Card
                key={study.id}
                className="group glass border-white/5 hover:border-primary/30 transition-all duration-300 animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="border-white/10 bg-white/5">
                        <Building2 className="h-3 w-3 mr-1.5" />
                        {study.industry}
                      </Badge>
                      {getStatusBadge(study.indexStatus)}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="glass border-white/10">
                        <DropdownMenuItem onClick={() => handleViewCaseStudy(study)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDeleteCaseStudy(study.id, study.title)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <h3 className="font-semibold text-lg text-foreground mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                    {study.title}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-1">{study.client}</p>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                    {study.summary}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {study.metrics.map((metric, idx) => (
                      <Badge
                        key={idx}
                        variant="outline"
                        className="bg-success/5 text-success border-success/20 font-normal text-xs"
                      >
                        <TrendingUp className="h-3 w-3 mr-1" />
                        {typeof metric === 'object' ? `${metric.label}: ${metric.value}` : metric}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-4 border-t border-white/5">
                    {study.tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="font-normal text-xs text-muted-foreground border-white/10"
                      >
                        <Tag className="h-2.5 w-2.5 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Add New Card */}
            <Card className="group border-2 border-dashed border-white/10 hover:border-primary/30 bg-transparent transition-all duration-300 cursor-pointer">
              <CardContent className="p-6 flex flex-col items-center justify-center h-full min-h-[320px] text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Plus className="h-8 w-8 text-primary" />
                </div>
                <h3 className="font-semibold text-lg text-foreground mb-2">Add Case Study</h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Upload a new case study to enhance proposal matching
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documents" className="mt-8">
          <Card className="glass border-white/5 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/5 bg-background/50">
                    <th className="text-left text-sm font-medium text-muted-foreground px-6 py-4">
                      Document
                    </th>
                    <th className="text-left text-sm font-medium text-muted-foreground px-6 py-4">
                      Type
                    </th>
                    <th className="text-left text-sm font-medium text-muted-foreground px-6 py-4">
                      Industry
                    </th>
                    <th className="text-left text-sm font-medium text-muted-foreground px-6 py-4">
                      Status
                    </th>
                    <th className="text-left text-sm font-medium text-muted-foreground px-6 py-4">
                      Uploaded
                    </th>
                    <th className="text-right text-sm font-medium text-muted-foreground px-6 py-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc, index) => (
                    <tr
                      key={doc.id}
                      className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors animate-fade-in"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5">
                            <FileText className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-foreground">{doc.name}</p>
                            <p className="text-sm text-muted-foreground">{doc.size}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="outline" className="border-white/10 bg-white/5">
                          {doc.type}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">{doc.industry}</td>
                      <td className="px-6 py-4">{getStatusBadge(doc.indexStatus)}</td>
                      <td className="px-6 py-4 text-muted-foreground">{doc.uploadedAt}</td>
                      <td className="px-6 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="glass border-white/10">
                            <DropdownMenuItem onClick={() => handleViewDocument(doc)}>
                              <Eye className="h-4 w-4 mr-2" />
                              Preview
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-white/10" />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => handleDeleteDocument(doc.id, doc.name)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Modal */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="glass border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.type === 'case-study' ? 'Case Study' : 'Document'}?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "<span className="font-medium text-foreground">{deleteTarget?.name}</span>"?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Case Study Detail Modal */}
      <Dialog open={showCaseStudyDetail} onOpenChange={setShowCaseStudyDetail}>
        <DialogContent className="glass border-white/10 max-w-4xl h-[85vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="p-6 pb-4 border-b border-white/10 shrink-0">
            <DialogTitle className="text-2xl font-bold leading-tight pr-8">{selectedCaseStudy?.title}</DialogTitle>
            <div className="flex items-center gap-3 pt-2">
              <Badge variant="outline" className="border-white/10 bg-white/5">
                <Building2 className="h-3.5 w-3.5 mr-1.5" />
                {selectedCaseStudy?.industry}
              </Badge>
              {selectedCaseStudy && getStatusBadge(selectedCaseStudy.indexStatus)}
              {selectedCaseStudy?.analystName && (
                <span className="text-sm text-muted-foreground flex items-center">
                  Submitted by {selectedCaseStudy.analystName}
                </span>
              )}
            </div>

            {(selectedCaseStudy?.projectValue || selectedCaseStudy?.projectDeadline) && (
              <div className="flex gap-6 pt-4 mt-2 border-t border-white/5">
                {selectedCaseStudy?.projectValue && (
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Project Value</span>
                    <span className="text-lg font-mono font-medium text-emerald-400">
                      ${selectedCaseStudy.projectValue.toLocaleString()}
                    </span>
                  </div>
                )}
                {selectedCaseStudy?.projectDeadline && (
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Deadline</span>
                    <span className="text-base font-medium">
                      {new Date(selectedCaseStudy.projectDeadline).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                    </span>
                  </div>
                )}
                {selectedCaseStudy?.client && (
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Client</span>
                    <span className="text-base font-medium">{selectedCaseStudy.client}</span>
                  </div>
                )}
              </div>
            )}
          </DialogHeader>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="p-6">
              <Tabs defaultValue="overview" className="w-full">
                <TabsList className="mb-6 w-full justify-start border-b border-white/10 rounded-none bg-transparent p-0 h-auto">
                  <TabsTrigger
                    value="overview"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2"
                  >
                    Overview
                  </TabsTrigger>
                  <TabsTrigger
                    value="proposal"
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2"
                  >
                    Full Proposal
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="mt-0 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  {/* Executive Summary */}
                  <div className="space-y-3">
                    <h3 className="text-lg font-semibold flex items-center gap-2 text-primary">
                      <Sparkles className="h-4 w-4" />
                      Executive Summary
                    </h3>
                    <div className="prose prose-invert max-w-none text-sm leading-relaxed text-muted-foreground/90 bg-white/5 p-4 rounded-lg border border-white/5">
                      {/* Render just the summary text (first part of split if it contains marks) or full summary if clean */}
                      {selectedCaseStudy?.summary.split('---')[0].trim()}
                    </div>
                  </div>

                  {/* Challenge & Solution (Extracted from summary logic) */}
                  {selectedCaseStudy?.summary.includes('---') && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Challenge */}
                      <div className="space-y-2">
                        <h4 className="font-semibold text-foreground">Challenge</h4>
                        <div className="text-sm text-muted-foreground p-4 rounded-lg bg-white/5 border border-white/5 h-full">
                          {selectedCaseStudy.summary.split('**Challenge:**')[1]?.split('**Solution:**')[0]?.trim() || 'See full details.'}
                        </div>
                      </div>
                      {/* Solution */}
                      <div className="space-y-2">
                        <h4 className="font-semibold text-foreground">Solution</h4>
                        <div className="text-sm text-muted-foreground p-4 rounded-lg bg-white/5 border border-white/5 h-full">
                          {selectedCaseStudy.summary.split('**Solution:**')[1]?.trim() || 'See full details.'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Metrics */}
                  {selectedCaseStudy?.metrics && selectedCaseStudy.metrics.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <TrendingUp className="h-4 w-4" />
                        Key Metrics
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {selectedCaseStudy.metrics.map((metric, idx) => {
                          const isObj = typeof metric === 'object';
                          const label = isObj ? metric.label : 'Metric';
                          const value = isObj ? metric.value : metric;

                          return (
                            <div key={idx} className="bg-success/5 border border-success/10 rounded-lg p-3 flex flex-col">
                              <span className="text-xs text-muted-foreground font-medium uppercase">{label}</span>
                              <span className="text-lg font-bold text-success/90">{value}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Tags */}
                  {selectedCaseStudy?.tags && selectedCaseStudy.tags.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <Tag className="h-4 w-4" />
                        Tags
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedCaseStudy.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="px-3 py-1 font-medium bg-secondary/50 hover:bg-secondary/70">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="proposal" className="mt-0 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  {selectedCaseStudy?.fullSections && selectedCaseStudy.fullSections.length > 0 ? (
                    <div className="space-y-8 max-w-3xl mx-auto">
                      {selectedCaseStudy.fullSections.map((section, idx) => (
                        <div key={idx} className="space-y-3 pb-8 border-b border-white/5 last:border-0">
                          <h3 className="text-xl font-bold text-foreground flex items-center gap-3">
                            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs border border-primary/20">
                              {idx + 1}
                            </span>
                            {section.title}
                          </h3>
                          <div className="prose prose-invert max-w-none text-muted-foreground whitespace-pre-wrap pl-9 leading-relaxed">
                            {section.content}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground bg-white/5 rounded-xl border border-dashed border-white/10">
                      <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" />
                      <p>Full proposal content not available for this case study.</p>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>

          <div className="p-4 border-t border-white/10 flex justify-end shrink-0 bg-background/50 backdrop-blur-sm">
            <Button variant="outline" onClick={() => setShowCaseStudyDetail(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Document Preview Modal */}
      <Dialog open={showDocumentPreview} onOpenChange={setShowDocumentPreview}>
        <DialogContent className="glass border-white/10 max-w-2xl">
          <DialogHeader className="pb-4 border-b border-white/10">
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <div className="flex flex-col gap-1">
                <span>{selectedDocument?.name}</span>
                <span className="text-xs font-normal text-muted-foreground flex items-center gap-2">
                  Uploaded {selectedDocument?.uploadedAt} • {selectedDocument?.size}
                </span>
              </div>
            </DialogTitle>
            <DialogDescription className="hidden">Document Details</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Indexing Status */}
            <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/5 mb-6">
              <span className="text-sm font-medium text-muted-foreground">Indexing Status</span>
              {selectedDocument && getStatusBadge(selectedDocument.indexStatus)}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-white/5 border border-white/5 space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Building2 className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider">Industry</span>
                </div>
                <p className="font-medium text-foreground">{selectedDocument?.industry || 'General'}</p>
              </div>

              <div className="p-4 rounded-lg bg-white/5 border border-white/5 space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Database className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider">Type</span>
                </div>
                <p className="font-medium text-foreground uppercase">{selectedDocument?.type}</p>
              </div>

              {selectedDocument?.projectName && (
                <div className="col-span-2 p-4 rounded-lg bg-white/5 border border-white/5 space-y-2">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <BookOpen className="h-4 w-4" />
                    <span className="text-xs font-semibold uppercase tracking-wider">Project Source</span>
                  </div>
                  <p className="font-medium text-foreground">{selectedDocument?.projectName}</p>
                </div>
              )}
            </div>

            {selectedDocument?.tags && selectedDocument.tags.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Tags</h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDocument.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="font-normal text-xs border-white/10">
                      <Tag className="h-2.5 w-2.5 mr-1" />
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-white/10">
            <Button variant="outline" onClick={() => setShowDocumentPreview(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}