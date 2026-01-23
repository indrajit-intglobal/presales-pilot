import { useState, useEffect } from 'react';
import {
  Target,
  Sparkles,
  X,
  Check,
  ChevronDown,
  Lightbulb,
  Loader2,
  Copy,
  RefreshCw,
  Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { aiApi } from '@/lib/api';

interface ValuePropositionGeneratorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId?: string;
  clientName?: string;
  industry?: string;
  requirements?: string[];
  onSave?: (valueProb: string) => Promise<void>;
}

const toneOptions = [
  { value: 'executive', label: 'Executive/Persuasive', description: 'C-suite friendly, ROI focused' },
  { value: 'technical', label: 'Technical', description: 'Detail-oriented, architecture focused' },
  { value: 'sales', label: 'Sales/Compelling', description: 'Benefit-driven, urgency creating' },
  { value: 'consultative', label: 'Consultative', description: 'Partnership-oriented, collaborative' },
];

const intCapabilities = [
  'Cloud Migration & Infrastructure',
  'Data Analytics & BI',
  'Process Automation (RPA)',
  'Enterprise Application Development',
  'Cybersecurity & Compliance',
  'AI/ML Solutions',
  'DevOps & CI/CD',
  'Digital Transformation Strategy',
];

// Keywords mapping for auto-selecting capabilities based on requirements
const capabilityKeywords: Record<string, string[]> = {
  'Cloud Migration & Infrastructure': ['cloud', 'aws', 'azure', 'gcp', 'infrastructure', 'migration', 'kubernetes', 'docker'],
  'Data Analytics & BI': ['analytics', 'data', 'bi', 'business intelligence', 'dashboard', 'reporting', 'insights'],
  'Process Automation (RPA)': ['automation', 'rpa', 'workflow', 'process', 'bot', 'automate'],
  'Enterprise Application Development': ['application', 'development', 'software', 'web', 'mobile', 'app', 'platform'],
  'Cybersecurity & Compliance': ['security', 'compliance', 'gdpr', 'hipaa', 'pci', 'audit', 'risk', 'encryption'],
  'AI/ML Solutions': ['ai', 'ml', 'machine learning', 'artificial intelligence', 'predictive', 'nlp'],
  'DevOps & CI/CD': ['devops', 'ci/cd', 'pipeline', 'deployment', 'continuous'],
  'Digital Transformation Strategy': ['digital transformation', 'modernization', 'strategy', 'transformation'],
};

export function ValuePropositionGenerator({
  open,
  onOpenChange,
  projectId,
  clientName = 'Client',
  industry = 'Technology',
  requirements = [],
  onSave,
}: ValuePropositionGeneratorProps) {
  const [painPoints, setPainPoints] = useState('');
  const [selectedCapabilities, setSelectedCapabilities] = useState<string[]>([]);
  const [tone, setTone] = useState('executive');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generatedValue, setGeneratedValue] = useState('');
  const [streamedText, setStreamedText] = useState('');

  // Auto-populate pain points and select capabilities when dialog opens
  useEffect(() => {
    if (open && requirements.length > 0) {
      // Auto-populate pain points from requirements
      const formattedPainPoints = requirements.slice(0, 5).map(r => `- ${r}`).join('\n');
      setPainPoints(formattedPainPoints);

      // Auto-select capabilities based on requirement keywords
      const autoSelectedCaps: string[] = [];
      const reqText = requirements.join(' ').toLowerCase();

      for (const [capability, keywords] of Object.entries(capabilityKeywords)) {
        if (keywords.some(keyword => reqText.includes(keyword))) {
          autoSelectedCaps.push(capability);
        }
      }

      // If no matches, select some defaults
      if (autoSelectedCaps.length === 0) {
        autoSelectedCaps.push('Enterprise Application Development', 'Digital Transformation Strategy');
      }

      setSelectedCapabilities(autoSelectedCaps);
    }
  }, [open, requirements]);

  const handleCapabilityToggle = (capability: string) => {
    setSelectedCapabilities((prev) =>
      prev.includes(capability)
        ? prev.filter((c) => c !== capability)
        : [...prev, capability]
    );
  };

  const handleGenerate = async () => {
    if (!painPoints.trim() || selectedCapabilities.length === 0) {
      toast.error('Please provide pain points and select at least one capability');
      return;
    }

    if (!projectId) {
      toast.error('Project ID is required');
      return;
    }

    setIsGenerating(true);
    setStreamedText('');
    setGeneratedValue('');

    try {
      const { data, error } = await aiApi.generateValueProposition(projectId, selectedCapabilities);

      if (error) {
        toast.error(error);
        setIsGenerating(false);
        return;
      }

      if (data?.data) {
        const response = data.data;
        let formattedOutput = '';

        // Handle structured value_proposition object from backend
        if (response.value_proposition && typeof response.value_proposition === 'object') {
          const vp = response.value_proposition;

          // Main proposition
          formattedOutput = `VALUE PROPOSITION FOR ${clientName.toUpperCase()}\n\n`;
          if (vp.main_proposition) {
            formattedOutput += `${vp.main_proposition}\n\n`;
          }

          // Differentiators
          if (vp.differentiators && vp.differentiators.length > 0) {
            formattedOutput += `KEY DIFFERENTIATORS\n`;
            vp.differentiators.forEach((d: any) => {
              formattedOutput += `• ${d.title}: ${d.description}`;
              if (d.impact) formattedOutput += ` (${d.impact})`;
              formattedOutput += '\n';
            });
            formattedOutput += '\n';
          }

          // Quantified Benefits
          if (vp.quantified_benefits && vp.quantified_benefits.length > 0) {
            formattedOutput += `QUANTIFIED BENEFITS\n`;
            vp.quantified_benefits.forEach((b: any) => {
              formattedOutput += `• ${b.metric}: ${b.value}`;
              if (b.context) formattedOutput += ` - ${b.context}`;
              formattedOutput += '\n';
            });
            formattedOutput += '\n';
          }

          // Risk Mitigation
          if (vp.risk_mitigation && vp.risk_mitigation.length > 0) {
            formattedOutput += `RISK MITIGATION\n`;
            vp.risk_mitigation.forEach((r: any) => {
              formattedOutput += `• ${r.risk}: ${r.mitigation}\n`;
            });
            formattedOutput += '\n';
          }

          // Recommended Emphasis
          if (vp.recommended_emphasis && vp.recommended_emphasis.length > 0) {
            formattedOutput += `KEY POINTS TO EMPHASIZE\n`;
            vp.recommended_emphasis.forEach((p: string) => {
              formattedOutput += `• ${p}\n`;
            });
          }
        } else if (typeof response.value_proposition === 'string') {
          formattedOutput = response.value_proposition;
        } else if (response.content) {
          formattedOutput = response.content;
        } else {
          formattedOutput = `VALUE PROPOSITION FOR ${clientName.toUpperCase()}\n\nValue proposition generated successfully.`;
        }

        // Simulate streaming effect for better UX
        let index = 0;
        const streamInterval = setInterval(() => {
          if (index < formattedOutput.length) {
            const chunkSize = Math.floor(Math.random() * 10) + 5;
            setStreamedText(formattedOutput.slice(0, index + chunkSize));
            index += chunkSize;
          } else {
            clearInterval(streamInterval);
            setGeneratedValue(formattedOutput);
            setIsGenerating(false);
          }
        }, 5);
      } else {
        toast.error('Failed to generate value proposition');
        setIsGenerating(false);
      }
    } catch (err) {
      toast.error('Failed to generate value proposition');
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedValue || streamedText);
    toast.success('Copied to clipboard');
  };

  const handleReset = () => {
    setGeneratedValue('');
    setStreamedText('');
  };

  const handleSave = async () => {
    const textToSave = generatedValue || streamedText;
    if (!textToSave) return;

    if (onSave) {
      setIsSaving(true);
      try {
        await onSave(textToSave);
        toast.success('Value proposition saved to project');
      } catch (error) {
        toast.error('Failed to save value proposition');
      } finally {
        setIsSaving(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[90vw] lg:max-w-5xl max-h-[85vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b bg-gradient-to-r from-card via-card to-muted/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-secondary/20 via-secondary/10 to-secondary/5 shadow-sm">
                <Target className="h-5 w-5 text-secondary" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold tracking-tight">Value Proposition Generator</DialogTitle>
                <DialogDescription className="text-sm mt-0.5">
                  Generate compelling value propositions tailored to {clientName}
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-2 gap-6 px-6 py-5">
          {/* Input Panel */}
          <div className="space-y-4 overflow-y-auto pr-3">
            {/* Pain Points */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label className="text-sm font-semibold">Client Pain Points</Label>
                <span className="text-[10px] text-muted-foreground">Key challenges</span>
              </div>
              <Textarea
                placeholder="Enter client challenges (one per line)...&#10;- Legacy systems causing delays&#10;- High operational costs&#10;- Lack of real-time insights"
                value={painPoints}
                onChange={(e) => setPainPoints(e.target.value)}
                className="min-h-[100px] resize-none font-mono text-xs leading-relaxed"
              />
              {requirements.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>Auto-extracted from RFP: {requirements.slice(0, 3).join(', ')}</span>
                </div>
              )}
            </div>

            {/* INT Capabilities */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label className="text-sm font-semibold">Highlight Capabilities</Label>
                <span className="text-[10px] text-muted-foreground">{selectedCapabilities.length} selected</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {intCapabilities.map((cap) => (
                  <Badge
                    key={cap}
                    variant="outline"
                    className={cn(
                      'cursor-pointer transition-all duration-200 px-2.5 py-1 text-xs hover:scale-105',
                      selectedCapabilities.includes(cap)
                        ? 'bg-primary/10 text-primary border-primary shadow-sm shadow-primary/20 font-medium'
                        : 'bg-muted/50 text-muted-foreground hover:border-primary/50 hover:bg-primary/5'
                    )}
                    onClick={() => handleCapabilityToggle(cap)}
                  >
                    {selectedCapabilities.includes(cap) && (
                      <Check className="h-3 w-3 mr-1" />
                    )}
                    {cap}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Tone Selection */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label className="text-sm font-semibold">Output Tone</Label>
              </div>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select tone" />
                </SelectTrigger>
                <SelectContent>
                  {toneOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{opt.label}</span>
                        <span className="text-xs text-muted-foreground">{opt.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Generate Button */}
            <Button
              variant="gradient"
              className="w-full gap-2 h-10 text-sm font-semibold shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all mt-2"
              onClick={handleGenerate}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Value Proposition
                </>
              )}
            </Button>
          </div>

          {/* Output Panel */}
          <div className="flex flex-col border border-border/50 rounded-2xl bg-gradient-to-br from-card via-card to-muted/10 overflow-hidden shadow-lg">
            <div className="flex items-center justify-between px-5 py-4 border-b bg-card/80 backdrop-blur-sm">
              <span className="text-sm font-semibold">Generated Output</span>
              <div className="flex items-center gap-2">
                {(generatedValue || streamedText) && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={handleReset}
                      title="Clear and reset"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={handleCopy}
                      title="Copy to clipboard"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    {onSave && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={handleSave}
                        disabled={isSaving}
                        title="Save to project"
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
            <ScrollArea className="flex-1 p-4">
              {isGenerating || streamedText ? (
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {streamedText || generatedValue}
                    {isGenerating && (
                      <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-12">
                  <div className="p-4 rounded-3xl bg-gradient-to-br from-secondary/10 to-secondary/5 mb-4 shadow-inner">
                    <Target className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground mb-1">Ready to Generate</h3>
                  <p className="text-xs text-muted-foreground max-w-[200px]">
                    Fill in the details to create a tailored value proposition
                  </p>
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
