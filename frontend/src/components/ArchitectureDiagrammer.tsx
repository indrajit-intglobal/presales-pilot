import { useState } from 'react';
import {
  GitBranch,
  Sparkles,
  Copy,
  Download,
  RefreshCw,
  Loader2,
  Code,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ArchitectureDiagrammerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  techStack?: string[];
  requirements?: string[];
}

const presetDiagrams = [
  { id: 'microservices', label: 'Microservices', icon: '🔷' },
  { id: 'cloud-migration', label: 'Cloud Migration', icon: '☁️' },
  { id: 'data-pipeline', label: 'Data Pipeline', icon: '📊' },
  { id: 'event-driven', label: 'Event-Driven', icon: '⚡' },
];

export function ArchitectureDiagrammer({
  open,
  onOpenChange,
  techStack = ['AWS', 'React', 'Node.js', 'PostgreSQL'],
  requirements = [],
}: ArchitectureDiagrammerProps) {
  const [description, setDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [mermaidCode, setMermaidCode] = useState('');
  const [activeTab, setActiveTab] = useState('preview');

  const handleGenerate = async (presetId?: string) => {
    setIsGenerating(true);
    setMermaidCode('');

    // Simulate AI generation delay
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Mock mermaid diagrams based on preset or description
    const diagrams: Record<string, string> = {
      microservices: `graph TB
    subgraph Client Layer
        A[Web App - React] --> B[Mobile App]
        A --> C[API Gateway]
        B --> C
    end
    
    subgraph API Gateway
        C --> D[Kong/AWS API GW]
        D --> E[Auth Service]
        D --> F[Rate Limiter]
    end
    
    subgraph Services
        D --> G[User Service]
        D --> H[Order Service]
        D --> I[Payment Service]
        D --> J[Analytics Service]
    end
    
    subgraph Data Layer
        G --> K[(PostgreSQL)]
        H --> L[(MongoDB)]
        I --> M[(PostgreSQL)]
        J --> N[(ClickHouse)]
    end
    
    subgraph Infrastructure
        O[Redis Cache]
        P[RabbitMQ]
        Q[Elasticsearch]
    end
    
    G --> O
    H --> P
    J --> Q`,
      'cloud-migration': `graph TB
    subgraph On-Premise Current State
        A[Legacy Apps] --> B[Oracle DB]
        A --> C[File Server]
        D[VPN] --> A
    end
    
    subgraph AWS Cloud Target State
        E[Route 53] --> F[CloudFront]
        F --> G[ALB]
        G --> H[EKS Cluster]
        H --> I[Microservices]
        I --> J[(Aurora PostgreSQL)]
        I --> K[S3 Storage]
        L[ElastiCache] --> I
    end
    
    subgraph Migration Path
        B -.->|DMS| J
        C -.->|DataSync| K
        A -.->|Containerize| H
    end
    
    subgraph Security
        M[WAF] --> F
        N[Secrets Manager]
        O[IAM Roles]
    end`,
      'data-pipeline': `graph LR
    subgraph Data Sources
        A[Application DBs] 
        B[API Feeds]
        C[IoT Sensors]
        D[Log Files]
    end
    
    subgraph Ingestion
        A --> E[Debezium CDC]
        B --> F[API Collectors]
        C --> G[Kinesis]
        D --> H[Fluentd]
    end
    
    subgraph Processing
        E --> I[Apache Kafka]
        F --> I
        G --> I
        H --> I
        I --> J[Spark Streaming]
        J --> K[Flink Jobs]
    end
    
    subgraph Storage
        K --> L[(Data Lake - S3)]
        K --> M[(Data Warehouse - Redshift)]
        K --> N[(Time Series - InfluxDB)]
    end
    
    subgraph Analytics
        L --> O[Athena]
        M --> P[Looker]
        N --> Q[Grafana]
    end`,
      'event-driven': `graph TB
    subgraph Producers
        A[Web App] --> E[Event Bus]
        B[Mobile App] --> E
        C[IoT Devices] --> E
        D[Batch Jobs] --> E
    end
    
    subgraph Event Bus
        E[Amazon EventBridge]
        E --> F[Order Events]
        E --> G[User Events]
        E --> H[System Events]
    end
    
    subgraph Consumers
        F --> I[Order Processor Lambda]
        F --> J[Inventory Service]
        G --> K[Notification Service]
        G --> L[Analytics Pipeline]
        H --> M[Monitoring]
    end
    
    subgraph State Management
        I --> N[(DynamoDB)]
        J --> O[(PostgreSQL)]
        K --> P[SQS Queue]
    end`,
      default: `graph TB
    subgraph Frontend
        A[React SPA] --> B[Redux Store]
        B --> C[API Client]
    end
    
    subgraph Backend
        C --> D[Node.js API]
        D --> E[Express Router]
        E --> F[Controllers]
        F --> G[Services]
        G --> H[Repositories]
    end
    
    subgraph Data
        H --> I[(PostgreSQL)]
        H --> J[Redis Cache]
    end
    
    subgraph External
        G --> K[Auth0]
        G --> L[Stripe]
        G --> M[SendGrid]
    end`,
    };

    const code = presetId
      ? diagrams[presetId] || diagrams.default
      : diagrams.default;

    setMermaidCode(code);
    setIsGenerating(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mermaidCode);
    toast.success('Mermaid code copied to clipboard');
  };

  const handleInsert = () => {
    toast.success('Diagram inserted into proposal');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-accent/20 to-accent/5">
              <GitBranch className="h-5 w-5 text-accent" />
            </div>
            <div>
              <DialogTitle className="text-xl">Architecture Diagrammer</DialogTitle>
              <DialogDescription>
                Generate Mermaid.js diagrams from your tech stack
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
          {/* Input Panel */}
          <div className="space-y-5">
            {/* Quick Presets */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Quick Presets</Label>
              <div className="grid grid-cols-2 gap-2">
                {presetDiagrams.map((preset) => (
                  <Button
                    key={preset.id}
                    variant="outline"
                    className="justify-start gap-2 h-auto py-3"
                    onClick={() => handleGenerate(preset.id)}
                    disabled={isGenerating}
                  >
                    <span className="text-lg">{preset.icon}</span>
                    <span className="text-sm">{preset.label}</span>
                  </Button>
                ))}
              </div>
            </div>

            {/* Tech Stack */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Tech Stack (from RFP)</Label>
              <div className="flex flex-wrap gap-1.5">
                {techStack.map((tech) => (
                  <Badge key={tech} variant="secondary">
                    {tech}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Custom Description</Label>
              <Textarea
                placeholder="Describe your architecture...&#10;e.g., 'Microservices on AWS with React frontend, PostgreSQL database, and Redis caching'"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[100px] resize-none"
              />
            </div>

            {/* Generate Button */}
            <Button
              variant="gradient"
              className="w-full gap-2"
              onClick={() => handleGenerate()}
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
                  Generate Diagram
                </>
              )}
            </Button>
          </div>

          {/* Output Panel */}
          <div className="flex flex-col border rounded-xl bg-muted/20 overflow-hidden">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full">
              <div className="flex items-center justify-between px-4 py-2 border-b bg-card">
                <TabsList className="h-8">
                  <TabsTrigger value="preview" className="text-xs gap-1.5 h-7">
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </TabsTrigger>
                  <TabsTrigger value="code" className="text-xs gap-1.5 h-7">
                    <Code className="h-3.5 w-3.5" />
                    Code
                  </TabsTrigger>
                </TabsList>
                {mermaidCode && (
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={handleCopy}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => handleGenerate()}>
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              <TabsContent value="preview" className="flex-1 m-0 overflow-hidden">
                <ScrollArea className="h-full p-4">
                  {mermaidCode ? (
                    <div className="bg-card rounded-lg p-4 border">
                      <pre className="text-xs text-muted-foreground font-mono whitespace-pre-wrap">
                        {mermaidCode}
                      </pre>
                      <p className="text-xs text-muted-foreground mt-4 italic">
                        Note: Preview shows Mermaid code. In production, this would render as an interactive diagram.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center py-12">
                      <div className="p-4 rounded-2xl bg-muted/50 mb-4">
                        <GitBranch className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Select a preset or describe your architecture to generate a diagram
                      </p>
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="code" className="flex-1 m-0 overflow-hidden">
                <ScrollArea className="h-full p-4">
                  {mermaidCode ? (
                    <pre className="text-xs font-mono bg-card p-4 rounded-lg border overflow-x-auto">
                      {mermaidCode}
                    </pre>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                      No code generated yet
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Actions */}
        {mermaidCode && (
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="gradient" onClick={handleInsert} className="gap-2">
              <Download className="h-4 w-4" />
              Insert into Proposal
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
