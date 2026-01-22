import { useState, useEffect } from 'react';
import {
    X,
    BookOpen,
    Loader2,
    ExternalLink,
    Building2,
    Target,
    TrendingUp,
    CheckCircle,
    ChevronRight,
    RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { aiApi } from '@/lib/api';
import { toast } from 'sonner';

interface CaseStudy {
    id: string;
    title: string;
    client: string;
    industry: string;
    summary: string;
    metrics?: Array<{ metric: string; value: string }>;
    tags?: string[];
}

interface CaseStudyRecommendation {
    case_study: CaseStudy;
    relevance_score: number;
    match_reasons: string[];
}

interface CaseStudiesSidebarProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    projectId?: string;
}

export function CaseStudiesSidebar({
    open,
    onOpenChange,
    projectId,
}: CaseStudiesSidebarProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [recommendations, setRecommendations] = useState<CaseStudyRecommendation[]>([]);
    const [selectedCaseStudy, setSelectedCaseStudy] = useState<CaseStudy | null>(null);

    const fetchRecommendations = async () => {
        if (!projectId) return;

        setIsLoading(true);
        try {
            const { data, error } = await aiApi.recommendCaseStudies(projectId, 10);
            if (error) {
                toast.error(error);
                return;
            }

            // Backend wraps in AIResponse: { success, data: { recommendations: [...] } }
            const recs = data?.data?.recommendations || [];
            setRecommendations(recs);

            if (recs.length === 0) {
                toast.info('No matching case studies found for this project');
            }
        } catch (err) {
            toast.error('Failed to load case study recommendations');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (open && projectId && recommendations.length === 0) {
            fetchRecommendations();
        }
    }, [open, projectId]);

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-success bg-success/10 border-success/30';
        if (score >= 60) return 'text-warning bg-warning/10 border-warning/30';
        return 'text-primary bg-primary/10 border-primary/30';
    };

    const getScoreLabel = (score: number) => {
        if (score >= 80) return 'Excellent Match';
        if (score >= 60) return 'Good Match';
        return 'Relevant';
    };

    return (
        <>
            {/* Backdrop */}
            <div
                className={cn(
                    'fixed inset-0 bg-black/50 z-40 transition-opacity duration-300',
                    open ? 'opacity-100' : 'opacity-0 pointer-events-none'
                )}
                onClick={() => onOpenChange(false)}
            />

            {/* Sidebar */}
            <div
                className={cn(
                    'fixed right-0 top-0 h-full w-full sm:w-[500px] bg-card border-l border-border z-50 shadow-2xl',
                    'transform transition-transform duration-300 ease-in-out',
                    open ? 'translate-x-0' : 'translate-x-full'
                )}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-accent/10">
                            <BookOpen className="h-5 w-5 text-accent" />
                        </div>
                        <div>
                            <h2 className="font-semibold text-foreground">Matching Case Studies</h2>
                            <p className="text-sm text-muted-foreground">
                                {recommendations.length} relevant matches found
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={fetchRecommendations}
                            disabled={isLoading}
                        >
                            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => onOpenChange(false)}>
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <ScrollArea className="h-[calc(100%-73px)]">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                            <p className="text-muted-foreground">Finding matching case studies...</p>
                        </div>
                    ) : recommendations.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                            <div className="p-4 rounded-2xl bg-muted/50 mb-4">
                                <BookOpen className="h-8 w-8 text-muted-foreground" />
                            </div>
                            <h3 className="font-semibold mb-2">No Case Studies Found</h3>
                            <p className="text-sm text-muted-foreground max-w-xs">
                                Try extracting more requirements or check your knowledge base for relevant case studies.
                            </p>
                            <Button variant="outline" className="mt-4 gap-2" onClick={fetchRecommendations}>
                                <RefreshCw className="h-4 w-4" />
                                Retry Search
                            </Button>
                        </div>
                    ) : (
                        <div className="p-4 space-y-4">
                            {recommendations.map((rec) => (
                                <div
                                    key={rec.case_study.id}
                                    className={cn(
                                        'rounded-xl border border-border/60 bg-card hover:border-primary/30 transition-all duration-200',
                                        'cursor-pointer group',
                                        selectedCaseStudy?.id === rec.case_study.id && 'border-primary/50 ring-1 ring-primary/20'
                                    )}
                                    onClick={() => setSelectedCaseStudy(
                                        selectedCaseStudy?.id === rec.case_study.id ? null : rec.case_study
                                    )}
                                >
                                    {/* Card Header */}
                                    <div className="p-4 pb-3">
                                        <div className="flex items-start justify-between gap-3 mb-3">
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-semibold text-foreground mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                                                    {rec.case_study.title}
                                                </h3>
                                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                    <Building2 className="h-3.5 w-3.5" />
                                                    <span className="truncate">{rec.case_study.client}</span>
                                                </div>
                                            </div>

                                            {/* Matching Score Badge */}
                                            <div className={cn(
                                                'flex flex-col items-center justify-center px-3 py-2 rounded-xl border',
                                                getScoreColor(rec.relevance_score)
                                            )}>
                                                <span className="text-lg font-bold">{Math.round(rec.relevance_score)}%</span>
                                                <span className="text-[10px] font-medium uppercase tracking-wide">Match</span>
                                            </div>
                                        </div>

                                        {/* Industry Badge */}
                                        <div className="flex flex-wrap gap-2 mb-3">
                                            <Badge variant="secondary" className="bg-muted text-muted-foreground">
                                                {rec.case_study.industry}
                                            </Badge>
                                            {rec.case_study.tags?.slice(0, 2).map((tag) => (
                                                <Badge key={tag} variant="outline" className="text-xs">
                                                    {tag}
                                                </Badge>
                                            ))}
                                        </div>

                                        {/* Match Reasons */}
                                        <div className="space-y-1.5">
                                            {rec.match_reasons.slice(0, 3).map((reason, idx) => (
                                                <div key={idx} className="flex items-start gap-2 text-sm">
                                                    <CheckCircle className="h-3.5 w-3.5 text-success mt-0.5 flex-shrink-0" />
                                                    <span className="text-muted-foreground">{reason}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Expandable Details */}
                                    {selectedCaseStudy?.id === rec.case_study.id && (
                                        <div className="px-4 pb-4 pt-2 border-t border-border/50 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                                            {/* Summary */}
                                            <div>
                                                <h4 className="text-sm font-medium text-foreground mb-1">Summary</h4>
                                                <p className="text-sm text-muted-foreground leading-relaxed">
                                                    {rec.case_study.summary || 'No summary available.'}
                                                </p>
                                            </div>

                                            {/* Metrics */}
                                            {rec.case_study.metrics && rec.case_study.metrics.length > 0 && (
                                                <div>
                                                    <h4 className="text-sm font-medium text-foreground mb-2">Key Metrics</h4>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {rec.case_study.metrics.map((metric, idx) => (
                                                            <div key={idx} className="p-2 rounded-lg bg-muted/50">
                                                                <div className="text-sm font-semibold text-primary">
                                                                    {metric.value}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground">
                                                                    {metric.metric}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Actions */}
                                            <div className="flex gap-2">
                                                <Button variant="outline" size="sm" className="flex-1 gap-2">
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                    View Full Case Study
                                                </Button>
                                                <Button variant="gradient" size="sm" className="flex-1 gap-2">
                                                    <Target className="h-3.5 w-3.5" />
                                                    Add to Proposal
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Expand Indicator */}
                                    {selectedCaseStudy?.id !== rec.case_study.id && (
                                        <div className="px-4 pb-3 flex items-center justify-between text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1">
                                                <TrendingUp className="h-3 w-3" />
                                                {getScoreLabel(rec.relevance_score)}
                                            </span>
                                            <span className="flex items-center gap-1 group-hover:text-primary transition-colors">
                                                View details
                                                <ChevronRight className="h-3 w-3" />
                                            </span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </div>
        </>
    );
}
