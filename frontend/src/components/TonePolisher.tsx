import { useState } from 'react';
import {
  Wand2,
  Sparkles,
  Loader2,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface TonePolisherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  originalText: string;
  onApply: (text: string) => void;
}

const tonePresets = [
  {
    id: 'executive',
    label: 'Executive',
    description: 'C-suite ready, ROI-focused',
    icon: '👔',
    color: 'from-primary/20 to-primary/5',
  },
  {
    id: 'technical',
    label: 'Technical',
    description: 'Precise, architecture-focused',
    icon: '⚙️',
    color: 'from-secondary/20 to-secondary/5',
  },
  {
    id: 'persuasive',
    label: 'Persuasive',
    description: 'Compelling, action-oriented',
    icon: '🎯',
    color: 'from-accent/20 to-accent/5',
  },
  {
    id: 'formal',
    label: 'Formal',
    description: 'Professional, conservative',
    icon: '📋',
    color: 'from-warning/20 to-warning/5',
  },
  {
    id: 'concise',
    label: 'Concise',
    description: 'Brief, to the point',
    icon: '✂️',
    color: 'from-success/20 to-success/5',
  },
  {
    id: 'storytelling',
    label: 'Storytelling',
    description: 'Narrative, engaging',
    icon: '📖',
    color: 'from-destructive/20 to-destructive/5',
  },
];

export function TonePolisher({
  open,
  onOpenChange,
  originalText,
  onApply,
}: TonePolisherProps) {
  const [selectedTone, setSelectedTone] = useState<string | null>(null);
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishedText, setPolishedText] = useState('');
  const [streamedText, setStreamedText] = useState('');
  const [copied, setCopied] = useState(false);

  const handlePolish = async (toneId: string) => {
    setSelectedTone(toneId);
    setIsPolishing(true);
    setPolishedText('');
    setStreamedText('');

    // Mock polished outputs based on tone
    const toneOutputs: Record<string, string> = {
      executive: `Our strategic partnership delivers measurable ROI from day one. By leveraging our proven methodology and enterprise-grade solutions, we reduce operational costs by 40% while accelerating time-to-market by 3x.

Key outcomes:
• $2.5M in projected annual savings
• 98% project success rate
• 6-month faster deployment vs. industry average

This investment pays for itself within 18 months.`,
      technical: `Architecture Overview: Multi-tier microservices deployed on AWS EKS with auto-scaling capabilities.

Infrastructure Stack:
- Compute: EKS cluster (m5.2xlarge) with HPA
- Data: Aurora PostgreSQL (db.r5.4xlarge) with read replicas
- Cache: ElastiCache Redis cluster
- CDN: CloudFront with edge optimization

Performance SLAs: 99.99% uptime, <100ms p95 latency, 10K RPS capacity.`,
      persuasive: `Don't let your competitors leave you behind.

Every day without modern infrastructure costs you market share, customer trust, and revenue. Our clients have seen 40% cost reductions and 3x faster delivery - results that transform businesses.

The question isn't whether you can afford this transformation. It's whether you can afford to wait. 

Let's schedule a discovery call this week.`,
      formal: `We are pleased to present our proposal for the digital transformation initiative as outlined in the Request for Proposal dated January 10, 2024.

Our organization possesses extensive experience in delivering enterprise-grade solutions for clients within your industry vertical. We propose a structured engagement methodology that ensures all deliverables meet or exceed the specifications enumerated in the RFP documentation.

We respectfully submit this proposal for your consideration.`,
      concise: `Solution: AWS cloud migration + analytics platform
Timeline: 6 months
Investment: $1.75M
ROI: 40% cost reduction, 18-month payback

Team: 20 certified engineers
Success rate: 98%
Support: 24/7 SLA included`,
      storytelling: `Picture this: It's Monday morning. Your team logs in to find real-time dashboards already populated with weekend insights. No more hunting through spreadsheets. No more waiting for weekly reports.

This is the reality for our client GlobalBank after their digital transformation. When CEO Maria Chen first called us, she was frustrated. "We're drowning in data but starving for insights," she said.

Six months later, GlobalBank reduced reporting time by 80% and discovered $15M in hidden cost savings.

Your story could be next.`,
    };

    const output = toneOutputs[toneId] || originalText;

    // Simulate streaming
    let index = 0;
    const streamInterval = setInterval(() => {
      if (index < output.length) {
        const chunkSize = Math.floor(Math.random() * 4) + 2;
        setStreamedText(output.slice(0, index + chunkSize));
        index += chunkSize;
      } else {
        clearInterval(streamInterval);
        setPolishedText(output);
        setIsPolishing(false);
      }
    }, 12);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(polishedText || streamedText);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    onApply(polishedText);
    onOpenChange(false);
    toast.success('Tone applied to section');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/10">
              <Wand2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-xl">Tone Polisher</DialogTitle>
              <DialogDescription>
                One-click rewrite to match your desired tone
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4 mt-2">
          {/* Tone Selection */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {tonePresets.map((tone) => (
              <button
                key={tone.id}
                onClick={() => handlePolish(tone.id)}
                disabled={isPolishing}
                className={cn(
                  'p-4 rounded-xl border text-left transition-all hover:border-primary/30 hover:shadow-md',
                  selectedTone === tone.id
                    ? 'border-primary bg-primary/5 shadow-md'
                    : 'border-border bg-card'
                )}
              >
                <div className={cn('inline-flex p-2 rounded-lg bg-gradient-to-br mb-2', tone.color)}>
                  <span className="text-lg">{tone.icon}</span>
                </div>
                <p className="font-medium text-foreground">{tone.label}</p>
                <p className="text-xs text-muted-foreground">{tone.description}</p>
              </button>
            ))}
          </div>

          {/* Output */}
          <div className="flex-1 border rounded-xl bg-muted/20 overflow-hidden flex flex-col min-h-[200px]">
            <div className="flex items-center justify-between px-4 py-2 border-b bg-card">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Polished Output</span>
                {selectedTone && (
                  <Badge variant="secondary" className="text-xs">
                    {tonePresets.find((t) => t.id === selectedTone)?.label}
                  </Badge>
                )}
              </div>
              {(polishedText || streamedText) && (
                <Button variant="ghost" size="sm" onClick={handleCopy} className="gap-1.5">
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              )}
            </div>
            <ScrollArea className="flex-1 p-4">
              {isPolishing || streamedText || polishedText ? (
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {streamedText || polishedText}
                  {isPolishing && (
                    <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-8">
                  <div className="p-3 rounded-2xl bg-muted/50 mb-3">
                    <Wand2 className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Select a tone above to polish your content
                  </p>
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Actions */}
          {polishedText && (
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button variant="gradient" onClick={handleApply} className="gap-2">
                <Check className="h-4 w-4" />
                Apply to Section
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
