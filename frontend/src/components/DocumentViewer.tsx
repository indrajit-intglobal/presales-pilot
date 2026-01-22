import React, { useState, useCallback } from 'react';
import { 
  FileText, 
  AlertTriangle, 
  DollarSign, 
  Wrench, 
  Target,
  ChevronRight,
  Sparkles,
  Clock,
  Building2,
  Users,
  Zap,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface ExtractedInsight {
  id: string;
  type: 'requirement' | 'pain_point' | 'technical' | 'risk' | 'budget' | 'timeline';
  title: string;
  content: string;
  confidence: number;
  sourceText: string;
  sourcePosition: { start: number; end: number };
  severity?: 'low' | 'medium' | 'high';
}

interface DocumentSection {
  id: string;
  title: string;
  content: string;
  pageNumber: number;
}

export interface DocumentViewerProps {
  documentName?: string;
  onClose?: () => void;
  sections?: DocumentSection[];
  insights?: ExtractedInsight[];
}

const defaultSections: DocumentSection[] = [
  {
    id: 'section-1',
    title: 'Executive Summary',
    content: `Request for Proposal (RFP)
Digital Transformation Initiative

Company: Global Financial Services Corp
Date: December 2024
Due Date: January 15, 2025

1. EXECUTIVE SUMMARY

Global Financial Services Corp (GFSC) is seeking proposals from qualified vendors to design, develop, and implement a comprehensive digital transformation solution. The selected vendor will be responsible for modernizing our legacy systems, implementing cloud infrastructure, and developing customer-facing applications.

Our organization processes over 2 million transactions daily and serves approximately 5 million customers across 15 countries. The current infrastructure, built primarily in the early 2000s, is struggling to meet modern performance requirements and customer expectations.

We are seeking a partner who can deliver a scalable, secure, and innovative solution within a 24-month timeline. The estimated budget for this initiative is between $15-20 million, subject to scope refinements during the discovery phase.`,
    pageNumber: 1
  },
  {
    id: 'section-2',
    title: 'Business Requirements',
    content: `2. BUSINESS REQUIREMENTS

2.1 Core Objectives
- Reduce transaction processing time by 60%
- Achieve 99.99% system uptime
- Enable real-time analytics and reporting
- Support mobile-first customer experience
- Ensure compliance with GDPR, SOC2, and PCI-DSS

2.2 Customer Experience Requirements
The new platform must provide seamless omnichannel experience across web, mobile, and branch locations. Customers should be able to complete any transaction within 3 clicks or taps. The system must support voice and chat-based interactions with AI-powered assistance.

2.3 Integration Requirements
The solution must integrate with our existing SAP ERP system, Salesforce CRM, and legacy mainframe systems during the transition period. API-first architecture is mandatory for all new components.`,
    pageNumber: 2
  },
  {
    id: 'section-3',
    title: 'Technical Requirements',
    content: `3. TECHNICAL REQUIREMENTS

3.1 Infrastructure
- Cloud-native architecture (AWS or Azure preferred)
- Microservices-based design with Kubernetes orchestration
- Support for horizontal scaling to handle 10x current load
- Multi-region deployment for disaster recovery
- Zero-downtime deployment capabilities

3.2 Security Requirements
- End-to-end encryption for all data in transit and at rest
- Multi-factor authentication for all user access
- Real-time threat detection and response
- Quarterly penetration testing
- ISO 27001 certification required

3.3 Data Requirements
- Support for petabyte-scale data storage
- Real-time data streaming and processing
- Data lake architecture for analytics
- GDPR-compliant data handling and right to be forgotten
- Data retention policies as per regulatory requirements`,
    pageNumber: 3
  },
  {
    id: 'section-4',
    title: 'Timeline & Budget',
    content: `4. PROJECT TIMELINE AND BUDGET

4.1 Timeline
Phase 1 (Discovery & Design): 3 months
Phase 2 (Core Platform Development): 8 months
Phase 3 (Integration & Migration): 6 months
Phase 4 (Testing & UAT): 4 months
Phase 5 (Deployment & Stabilization): 3 months

Total Duration: 24 months

4.2 Budget Constraints
The total budget envelope for this initiative is $15-20 million USD, allocated as follows:
- Infrastructure & Licensing: 30%
- Development & Integration: 45%
- Testing & Quality Assurance: 10%
- Training & Change Management: 10%
- Contingency: 5%

4.3 Payment Terms
Milestone-based payments aligned with deliverable acceptance. 10% holdback until final acceptance.`,
    pageNumber: 4
  },
  {
    id: 'section-5',
    title: 'Evaluation Criteria',
    content: `5. EVALUATION CRITERIA

Proposals will be evaluated based on the following weighted criteria:

Technical Approach (30%)
- Architecture design and scalability
- Security framework
- Innovation and future-proofing

Experience & Expertise (25%)
- Relevant project experience in financial services
- Team qualifications and certifications
- Case studies and references

Cost & Value (20%)
- Total cost of ownership
- ROI projections
- Pricing transparency

Timeline & Methodology (15%)
- Realistic project schedule
- Risk mitigation strategies
- Agile delivery approach

Support & Partnership (10%)
- Post-implementation support model
- Knowledge transfer plan
- Long-term partnership vision`,
    pageNumber: 5
  }
];

const defaultInsights: ExtractedInsight[] = [
  {
    id: 'insight-1',
    type: 'requirement',
    title: 'Transaction Volume',
    content: 'System must handle 2 million+ daily transactions with 60% faster processing',
    confidence: 95,
    sourceText: 'processes over 2 million transactions daily',
    sourcePosition: { start: 520, end: 560 },
    severity: 'high'
  },
  {
    id: 'insight-2',
    type: 'pain_point',
    title: 'Legacy Infrastructure',
    content: 'Current systems from early 2000s cannot meet modern requirements',
    confidence: 92,
    sourceText: 'built primarily in the early 2000s, is struggling to meet modern performance requirements',
    sourcePosition: { start: 680, end: 760 },
    severity: 'high'
  },
  {
    id: 'insight-3',
    type: 'budget',
    title: 'Budget Range',
    content: '$15-20 million estimated budget with milestone-based payments',
    confidence: 98,
    sourceText: 'estimated budget for this initiative is between $15-20 million',
    sourcePosition: { start: 900, end: 960 },
    severity: 'medium'
  },
  {
    id: 'insight-4',
    type: 'timeline',
    title: 'Project Duration',
    content: '24-month implementation timeline across 5 phases',
    confidence: 96,
    sourceText: '24-month timeline',
    sourcePosition: { start: 850, end: 870 },
    severity: 'medium'
  },
  {
    id: 'insight-5',
    type: 'technical',
    title: 'Cloud Infrastructure',
    content: 'AWS or Azure preferred with Kubernetes orchestration',
    confidence: 94,
    sourceText: 'Cloud-native architecture (AWS or Azure preferred)',
    sourcePosition: { start: 1200, end: 1250 },
    severity: 'medium'
  },
  {
    id: 'insight-6',
    type: 'risk',
    title: 'Compliance Requirements',
    content: 'Must comply with GDPR, SOC2, PCI-DSS, and ISO 27001',
    confidence: 97,
    sourceText: 'compliance with GDPR, SOC2, and PCI-DSS',
    sourcePosition: { start: 1100, end: 1150 },
    severity: 'high'
  },
  {
    id: 'insight-7',
    type: 'requirement',
    title: 'Uptime SLA',
    content: 'System must achieve 99.99% uptime guarantee',
    confidence: 98,
    sourceText: '99.99% system uptime',
    sourcePosition: { start: 1050, end: 1080 },
    severity: 'high'
  },
  {
    id: 'insight-8',
    type: 'technical',
    title: 'Integration Requirements',
    content: 'Must integrate with SAP ERP, Salesforce CRM, and legacy mainframe',
    confidence: 91,
    sourceText: 'integrate with our existing SAP ERP system, Salesforce CRM, and legacy mainframe',
    sourcePosition: { start: 1400, end: 1480 },
    severity: 'medium'
  },
  {
    id: 'insight-9',
    type: 'pain_point',
    title: 'Customer Experience Gap',
    content: 'Current platform lacks omnichannel and mobile-first capabilities',
    confidence: 88,
    sourceText: 'mobile-first customer experience',
    sourcePosition: { start: 1000, end: 1040 },
    severity: 'medium'
  },
  {
    id: 'insight-10',
    type: 'risk',
    title: 'Security Requirements',
    content: 'Quarterly penetration testing and real-time threat detection required',
    confidence: 93,
    sourceText: 'Quarterly penetration testing',
    sourcePosition: { start: 1600, end: 1640 },
    severity: 'high'
  }
];

const insightTypeConfig = {
  requirement: { icon: Target, color: 'text-primary', bg: 'bg-primary/10', label: 'Requirement' },
  pain_point: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-500/10', label: 'Pain Point' },
  technical: { icon: Wrench, color: 'text-indigo-500', bg: 'bg-indigo-500/10', label: 'Technical' },
  risk: { icon: AlertTriangle, color: 'text-destructive', bg: 'bg-destructive/10', label: 'Risk' },
  budget: { icon: DollarSign, color: 'text-emerald-500', bg: 'bg-emerald-500/10', label: 'Budget' },
  timeline: { icon: Clock, color: 'text-blue-500', bg: 'bg-blue-500/10', label: 'Timeline' }
};

export const DocumentViewer: React.FC<DocumentViewerProps> = ({ 
  documentName = 'Document.pdf',
  onClose,
  sections: propSections,
  insights: propInsights,
}) => {
  const sections = propSections || [];
  const insights = propInsights || [];
  const [selectedInsight, setSelectedInsight] = useState<string | null>(null);
  const [highlightedText, setHighlightedText] = useState<string | null>(null);
  const [showInsights, setShowInsights] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeSection, setActiveSection] = useState(sections[0]?.id || 'section-1');
  const [activeInsightTab, setActiveInsightTab] = useState('all');

  // Keep active section in sync if sections change.
  React.useEffect(() => {
    if (sections.length > 0 && !sections.find(s => s.id === activeSection)) {
      setActiveSection(sections[0].id);
    }
  }, [sections, activeSection]);

  const handleInsightClick = useCallback((insight: ExtractedInsight) => {
    setSelectedInsight(insight.id);
    setHighlightedText(insight.sourceText);
    
    // Find the section containing this insight and scroll to it
    const sectionWithInsight = sections.find(section => 
      section.content.includes(insight.sourceText)
    );
    if (sectionWithInsight) {
      setActiveSection(sectionWithInsight.id);
    }
  }, [sections]);

  const handleTextSelection = useCallback(() => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      const selectedText = selection.toString().trim();
      // Find matching insights
      const matchingInsight = insights.find(insight => 
        insight.sourceText.toLowerCase().includes(selectedText.toLowerCase()) ||
        selectedText.toLowerCase().includes(insight.sourceText.toLowerCase())
      );
      if (matchingInsight) {
        setSelectedInsight(matchingInsight.id);
      }
    }
  }, [insights]);

  const filteredInsights = activeInsightTab === 'all' 
    ? insights 
    : insights.filter(i => i.type === activeInsightTab);

  const getHighlightedContent = (content: string) => {
    if (!highlightedText) return content;
    
    const regex = new RegExp(`(${highlightedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = content.split(regex);
    
    return parts.map((part, index) => {
      if (part.toLowerCase() === highlightedText.toLowerCase()) {
        return (
          <mark 
            key={index} 
            className="bg-primary/30 text-foreground px-1 py-0.5 rounded animate-pulse"
          >
            {part}
          </mark>
        );
      }
      return part;
    });
  };

  const insightCounts = {
    all: insights.length,
    requirement: insights.filter(i => i.type === 'requirement').length,
    pain_point: insights.filter(i => i.type === 'pain_point').length,
    technical: insights.filter(i => i.type === 'technical').length,
    risk: insights.filter(i => i.type === 'risk').length,
    budget: insights.filter(i => i.type === 'budget').length,
    timeline: insights.filter(i => i.type === 'timeline').length
  };

  return (
    <div className={cn(
      "flex flex-col bg-background",
      isFullscreen ? "fixed inset-0 z-50" : "h-[calc(100vh-12rem)] rounded-xl border border-border overflow-hidden"
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">{documentName}</h2>
            <p className="text-sm text-muted-foreground">AI-Powered Document Analysis</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowInsights(!showInsights)}
            className="gap-2"
          >
            {showInsights ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showInsights ? 'Hide' : 'Show'} Insights
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen(!isFullscreen)}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {sections.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-sm text-muted-foreground">No extracted content available for this document.</div>
          </div>
        ) : (
          <>
            {/* Document Panel */}
            <div
              className={cn(
                "flex flex-col border-r border-border bg-card transition-all duration-300",
                showInsights ? "w-3/5" : "w-full"
              )}
            >
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30 overflow-x-auto">
                {sections.map((section) => (
                  <Button
                    key={section.id}
                    variant={activeSection === section.id ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setActiveSection(section.id)}
                    className="whitespace-nowrap"
                  >
                    <span className="mr-2 text-xs opacity-60">P{section.pageNumber}</span>
                    {section.title}
                  </Button>
                ))}
              </div>

              <ScrollArea className="flex-1 p-6">
                <div className="max-w-3xl mx-auto" onMouseUp={handleTextSelection}>
                  {sections
                    .filter((section) => section.id === activeSection)
                    .map((section) => (
                      <div key={section.id} className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xl font-semibold text-foreground">{section.title}</h3>
                          <Badge variant="outline" className="text-xs">
                            Page {section.pageNumber}
                          </Badge>
                        </div>
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground/90 bg-transparent p-0 border-0">
                            {getHighlightedContent(section.content)}
                          </pre>
                        </div>
                      </div>
                    ))}
                </div>
              </ScrollArea>
            </div>

            {/* Insights Panel */}
            {showInsights && (
              <div className="w-2/5 flex flex-col bg-muted/20 min-h-0">
                <div className="px-4 py-3 border-b border-border bg-card flex-shrink-0">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold text-foreground">AI Insights</h3>
                    <Badge variant="secondary" className="ml-auto">
                      {insights.length} extracted
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-destructive/10">
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                      <div>
                        <p className="text-xs text-muted-foreground">Risks</p>
                        <p className="text-sm font-semibold text-foreground">{insightCounts.risk}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-primary/10">
                      <Target className="h-4 w-4 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Requirements</p>
                        <p className="text-sm font-semibold text-foreground">{insightCounts.requirement}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10">
                      <DollarSign className="h-4 w-4 text-emerald-500" />
                      <div>
                        <p className="text-xs text-muted-foreground">Budget</p>
                        <p className="text-sm font-semibold text-foreground">{insightCounts.budget}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <Tabs value={activeInsightTab} onValueChange={setActiveInsightTab} className="flex-1 flex flex-col min-h-0">
                  <div className="px-4 pt-3 flex-shrink-0">
                    <TabsList className="w-full grid grid-cols-4 h-9">
                      <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                      <TabsTrigger value="requirement" className="text-xs">Reqs</TabsTrigger>
                      <TabsTrigger value="risk" className="text-xs">Risks</TabsTrigger>
                      <TabsTrigger value="technical" className="text-xs">Tech</TabsTrigger>
                    </TabsList>
                  </div>

                  <ScrollArea className="flex-1 min-h-0 p-4">
                    <div className="space-y-3 pr-4">
                      {filteredInsights.map((insight) => {
                        const config = insightTypeConfig[insight.type]
                        const Icon = config.icon
                        const isSelected = selectedInsight === insight.id

                        return (
                          <Card
                            key={insight.id}
                            className={cn(
                              'cursor-pointer transition-all duration-200 hover:shadow-md border-2',
                              isSelected
                                ? 'border-primary shadow-lg ring-2 ring-primary/20'
                                : 'border-transparent hover:border-border'
                            )}
                            onClick={() => handleInsightClick(insight)}
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start gap-3">
                                <div className={cn('p-2 rounded-lg', config.bg)}>
                                  <Icon className={cn('h-4 w-4', config.color)} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="outline" className={cn('text-xs', config.color)}>
                                      {config.label}
                                    </Badge>
                                    {insight.severity === 'high' && (
                                      <Badge variant="destructive" className="text-xs">High Priority</Badge>
                                    )}
                                  </div>
                                  <h4 className="font-medium text-foreground text-sm mb-1">{insight.title}</h4>
                                  <p className="text-xs text-muted-foreground line-clamp-2">{insight.content}</p>

                                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-border">
                                    <div className="flex items-center gap-2">
                                      <div className="h-1.5 w-16 bg-muted rounded-full overflow-hidden">
                                        <div className="h-full bg-primary rounded-full" style={{ width: `${insight.confidence}%` }} />
                                      </div>
                                      <span className="text-xs text-muted-foreground">{insight.confidence}% confidence</span>
                                    </div>
                                    <ChevronRight
                                      className={cn(
                                        'h-4 w-4 text-muted-foreground transition-transform',
                                        isSelected && 'rotate-90 text-primary'
                                      )}
                                    />
                                  </div>

                                  {isSelected && (
                                    <div className="mt-3 p-2 rounded bg-muted/50 border-l-2 border-primary">
                                      <p className="text-xs text-muted-foreground mb-1">Source text:</p>
                                      <p className="text-xs text-foreground italic">&quot;{insight.sourceText}&quot;</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        )
                      })}
                    </div>
                  </ScrollArea>
                </Tabs>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DocumentViewer;
