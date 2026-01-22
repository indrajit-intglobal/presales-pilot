import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { CalendarIcon, Upload, X, FileText, ArrowLeft, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { aiApi, projectsApi, documentsApi } from '@/lib/api';

const industries = [
  'Technology',
  'Healthcare',
  'Finance',
  'Manufacturing',
  'Retail',
  'Education',
  'Government',
  'Telecommunications',
  'Energy',
  'Transportation',
  'Real Estate',
  'Other',
];

const projectSchema = z.object({
  clientName: z.string().min(2, 'Client name must be at least 2 characters').max(100, 'Client name is too long'),
  opportunityTitle: z.string().min(3, 'Opportunity title must be at least 3 characters').max(200, 'Opportunity title is too long'),
  deadline: z.date({ required_error: 'Please select a deadline' }),
  industry: z.string().min(1, 'Please select an industry'),
});

type ProjectFormData = z.infer<typeof projectSchema>;

export default function NewProject() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAnalyze, setShowAnalyze] = useState(false);
  const [analyzeStep, setAnalyzeStep] = useState<'uploading' | 'processing' | 'extracting'>('uploading');
  const [analyzeMessage, setAnalyzeMessage] = useState<string>('');

  const form = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      clientName: '',
      opportunityTitle: '',
      industry: '',
    },
  });

  const handleFileUpload = (file: File) => {
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    const maxSize = 20 * 1024 * 1024; // 20MB

    if (!allowedTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload a PDF, DOCX, DOC, or TXT file.',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > maxSize) {
      toast({
        title: 'File too large',
        description: 'Maximum file size is 20MB.',
        variant: 'destructive',
      });
      return;
    }

    setUploadedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const waitForDocumentsProcessed = async (projectId: string, timeoutMs: number = 180000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const { data: docs, error } = await documentsApi.listByProject(projectId);
      console.log('[NEW_PROJECT] poll documents', { projectId, error, docs });

      if (error) {
        throw new Error(error);
      }

      const list = Array.isArray(docs) ? docs : [];
      if (list.length === 0) {
        setAnalyzeMessage('Waiting for document to appear...');
        await sleep(1200);
        continue;
      }

      const anyError = list.some((d: any) => String(d?.status || '').toLowerCase() === 'error');
      if (anyError) {
        throw new Error('Document processing failed');
      }

      const allDone = list.every((d: any) => {
        const s = String(d?.status || '').toLowerCase();
        return s === 'completed' || s === 'processed' || s === 'done';
      });

      const completedCount = list.filter((d: any) => {
        const s = String(d?.status || '').toLowerCase();
        return s === 'completed' || s === 'processed' || s === 'done';
      }).length;

      setAnalyzeMessage(`Processing document(s) ${completedCount}/${list.length}...`);

      if (allDone) {
        return list;
      }

      await sleep(1500);
    }

    throw new Error('Timed out waiting for document processing');
  };

  const onSubmit = async (data: ProjectFormData) => {
    setIsSubmitting(true);
    
    try {
      // Create project via API
      console.log('[NEW_PROJECT] create project request', data);
      const { data: project, error } = await projectsApi.create({
        name: data.opportunityTitle,
        client: data.clientName,
        industry: data.industry,
        deadline: data.deadline.toISOString(),
        description: '',
      });

      console.log('[NEW_PROJECT] create project response', { project, error });

      if (error || !project) {
        toast({
          title: 'Failed to create project',
          description: error || 'An error occurred while creating the project.',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      // Upload RFP document if provided
      if (uploadedFile) {
        setShowAnalyze(true);
        setAnalyzeStep('uploading');
        setAnalyzeMessage('Uploading document...');
        console.log('[NEW_PROJECT] upload document start', { projectId: project.id, name: uploadedFile.name, size: uploadedFile.size, type: uploadedFile.type });

        const { data: uploadResp, error: uploadError } = await documentsApi.upload(uploadedFile, project.id, 'rfp');
        console.log('[NEW_PROJECT] upload document response', { uploadResp, uploadError });

        if (uploadError) {
          setShowAnalyze(false);
          toast({
            title: 'Project created, but file upload failed',
            description: uploadError,
            variant: 'destructive',
          });
          navigate(`/projects/${project.id}`);
          return;
        }

        setAnalyzeStep('processing');
        setAnalyzeMessage('Processing document...');
        await waitForDocumentsProcessed(project.id);

        setAnalyzeStep('extracting');
        setAnalyzeMessage('Extracting requirements...');
        console.log('[NEW_PROJECT] extract requirements start', { projectId: project.id });

        const { data: extractData, error: extractError } = await aiApi.extractRequirements(project.id);
        console.log('[NEW_PROJECT] extract requirements response', { extractData, extractError });

        if (extractError) {
          setShowAnalyze(false);
          toast({
            title: 'Requirements extraction failed',
            description: extractError,
            variant: 'destructive',
          });
          navigate(`/projects/${project.id}`);
          return;
        }
      }

      toast({
        title: 'Project created successfully',
        description: `${data.opportunityTitle} has been created.`,
      });

      // Navigate to the new project
      console.log('[NEW_PROJECT] navigate to project detail', { projectId: project.id });
      setShowAnalyze(false);
      navigate(`/projects/${project.id}`);
    } catch (err) {
      console.log('[NEW_PROJECT] error', err);
      setShowAnalyze(false);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="container max-w-full py-8 space-y-6 px-8">
      <Dialog open={showAnalyze}>
        <DialogContent className="max-w-md [&>button]:hidden">
          <DialogHeader>
            <DialogTitle>Analyzing your document</DialogTitle>
            <DialogDescription>
              {analyzeStep === 'uploading' && 'Uploading RFP'}
              {analyzeStep === 'processing' && 'Processing & indexing'}
              {analyzeStep === 'extracting' && 'Extracting requirements'}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-3">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin" />
              <div className="text-sm text-muted-foreground">{analyzeMessage || 'Working...'}</div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          className="shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create New Project</h1>
          <p className="text-muted-foreground mt-1">
            Start a new proposal project by filling in the details below
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Project Details Card */}
          <Card>
            <CardHeader>
              <CardTitle>Project Details</CardTitle>
              <CardDescription>
                Enter the basic information about this opportunity
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Client Name */}
              <FormField
                control={form.control}
                name="clientName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Acme Corporation"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      The name of the client or organization
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Opportunity Title */}
              <FormField
                control={form.control}
                name="opportunityTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Opportunity Title *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Cloud Migration & Digital Transformation"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      A descriptive title for this proposal opportunity
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-6 md:grid-cols-2">
                {/* Deadline */}
                <FormField
                  control={form.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Submission Deadline *</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                'w-full pl-3 text-left font-normal',
                                !field.value && 'text-muted-foreground'
                              )}
                            >
                              {field.value ? (
                                format(field.value, 'PPP')
                              ) : (
                                <span>Select deadline</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) => date < new Date()}
                            initialFocus
                            className="p-3 pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                      <FormDescription>
                        When is the proposal due?
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Industry */}
                <FormField
                  control={form.control}
                  name="industry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Industry *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select industry" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {industries.map((industry) => (
                            <SelectItem key={industry} value={industry}>
                              {industry}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        The client's primary industry
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* RFP Upload Card */}
          <Card>
            <CardHeader>
              <CardTitle>RFP / Brief Upload</CardTitle>
              <CardDescription>
                Upload the RFP document to enable AI-powered requirement extraction
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!uploadedFile ? (
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  className={cn(
                    'border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer',
                    isDragging
                      ? 'border-primary bg-primary/5'
                      : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
                  )}
                  onClick={() => document.getElementById('file-upload')?.click()}
                >
                  <input
                    id="file-upload"
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                    }}
                  />
                  <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
                  <p className="text-lg font-medium mb-1">
                    Drop your RFP document here
                  </p>
                  <p className="text-sm text-muted-foreground mb-4">
                    or click to browse files
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Supported: PDF, DOCX, DOC, TXT (max 20MB)
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{uploadedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatFileSize(uploadedFile.size)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setUploadedFile(null)}
                    className="shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-4 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(-1)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Project...
                </>
              ) : (
                'Create Project'
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
