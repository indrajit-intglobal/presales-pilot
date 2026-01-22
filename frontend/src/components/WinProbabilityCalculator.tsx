import { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle,
  Info,
  Sparkles,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface FactorScore {
  name: string;
  score: number;
  maxScore: number;
  impact: 'positive' | 'negative' | 'neutral';
  details: string;
  suggestions?: string[];
}

interface WinProbabilityCalculatorProps {
  className?: string;
  compact?: boolean;
}

export function WinProbabilityCalculator({
  className,
  compact = false,
}: WinProbabilityCalculatorProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [animatedScore, setAnimatedScore] = useState(0);

  const factors: FactorScore[] = [
    {
      name: 'Requirement Coverage',
      score: 92,
      maxScore: 100,
      impact: 'positive',
      details: '23 of 25 requirements addressed in proposal',
      suggestions: ['Add mobile-responsive design section', 'Clarify API rate limiting approach'],
    },
    {
      name: 'Case Study Relevance',
      score: 88,
      maxScore: 100,
      impact: 'positive',
      details: '3 highly relevant case studies linked',
    },
    {
      name: 'Budget Alignment',
      score: 75,
      maxScore: 100,
      impact: 'neutral',
      details: 'Proposal is 12% above stated budget range',
      suggestions: ['Consider phased approach to reduce initial investment'],
    },
    {
      name: 'Timeline Feasibility',
      score: 65,
      maxScore: 100,
      impact: 'negative',
      details: 'Proposed timeline is aggressive for scope',
      suggestions: ['Add 2 weeks buffer for integration testing', 'Consider parallel workstreams'],
    },
    {
      name: 'Team Experience',
      score: 95,
      maxScore: 100,
      impact: 'positive',
      details: 'Team has 5+ similar projects in portfolio',
    },
    {
      name: 'Competitive Position',
      score: 82,
      maxScore: 100,
      impact: 'positive',
      details: 'Strong differentiators identified',
    },
  ];

  const totalScore = Math.round(
    factors.reduce((acc, f) => acc + f.score, 0) / factors.length
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setAnimatedScore((prev) => {
        if (prev >= totalScore) {
          clearInterval(timer);
          return totalScore;
        }
        return prev + 2;
      });
    }, 20);
    return () => clearInterval(timer);
  }, [totalScore]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-success';
    if (score >= 60) return 'text-warning';
    return 'text-destructive';
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return 'bg-success';
    if (score >= 60) return 'bg-warning';
    return 'bg-destructive';
  };

  const getImpactIcon = (impact: FactorScore['impact']) => {
    switch (impact) {
      case 'positive':
        return <TrendingUp className="h-3.5 w-3.5 text-success" />;
      case 'negative':
        return <TrendingDown className="h-3.5 w-3.5 text-destructive" />;
      default:
        return <Minus className="h-3.5 w-3.5 text-warning" />;
    }
  };

  if (compact) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className={cn('flex items-center gap-2 cursor-help', className)}>
              <div className={cn('text-lg font-bold', getScoreColor(totalScore))}>
                {animatedScore}%
              </div>
              <TrendingUp className={cn('h-4 w-4', getScoreColor(totalScore))} />
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs">
            <div className="space-y-2">
              <p className="font-medium">Win Probability Analysis</p>
              <div className="space-y-1 text-xs">
                {factors.slice(0, 3).map((f) => (
                  <div key={f.name} className="flex justify-between">
                    <span className="text-muted-foreground">{f.name}</span>
                    <span className={getScoreColor(f.score)}>{f.score}%</span>
                  </div>
                ))}
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5">
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-base">Win Probability</CardTitle>
          </div>
          <Badge variant="secondary" className="text-xs">
            <Sparkles className="h-3 w-3 mr-1" />
            AI Calculated
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Main Score */}
        <div className="text-center py-4">
          <div className={cn('text-5xl font-bold tracking-tight', getScoreColor(totalScore))}>
            {animatedScore}%
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {totalScore >= 80 ? 'Strong position' : totalScore >= 60 ? 'Moderate position' : 'Needs improvement'}
          </p>
          <div className="mt-3 relative h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={cn('h-full transition-all duration-500 rounded-full', getProgressColor(totalScore))}
              style={{ width: `${animatedScore}%` }}
            />
          </div>
        </div>

        {/* Factor Breakdown */}
        <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium hover:text-primary transition-colors">
            <span>Factor Breakdown</span>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ScrollArea className="h-64 pr-2">
              <div className="space-y-3 pt-2">
                {factors.map((factor) => (
                  <div key={factor.name} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getImpactIcon(factor.impact)}
                        <span className="text-sm font-medium">{factor.name}</span>
                      </div>
                      <span className={cn('text-sm font-bold', getScoreColor(factor.score))}>
                        {factor.score}%
                      </span>
                    </div>
                    <div className="relative h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all', getProgressColor(factor.score))}
                        style={{ width: `${factor.score}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">{factor.details}</p>
                    {factor.suggestions && factor.suggestions.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {factor.suggestions.map((suggestion, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-1.5 text-xs text-warning"
                          >
                            <AlertTriangle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                            <span>{suggestion}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CollapsibleContent>
        </Collapsible>

        {/* Quick Insights */}
        <div className="pt-3 border-t space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Quick Insights</p>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline" className="text-xs bg-success/5 text-success border-success/20">
              <CheckCircle className="h-3 w-3 mr-1" />
              Strong case studies
            </Badge>
            <Badge variant="outline" className="text-xs bg-warning/5 text-warning border-warning/20">
              <AlertTriangle className="h-3 w-3 mr-1" />
              Timeline risk
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
