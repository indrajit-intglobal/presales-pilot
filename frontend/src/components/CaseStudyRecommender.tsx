import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  Building2,
  TrendingUp,
  Plus,
  Check,
  ChevronDown,
  Sparkles,
  ExternalLink,
  BarChart3,
  Users,
  Target,
  X
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { CaseStudy } from '@/types';
import { caseStudiesApi } from '@/lib/api';
import { Loader2 } from 'lucide-react';

interface CaseStudyRecommenderProps {
  onInsert?: (caseStudy: CaseStudy) => void;
  insertedIds?: string[];
  projectIndustry?: string;
  projectId?: string;
}


const industries = [
  'Banking & Finance',
  'Telecommunications',
  'Healthcare',
  'Retail',
  'Manufacturing',
  'Government',
  'Insurance',
  'Education'
];

export const CaseStudyRecommender: React.FC<CaseStudyRecommenderProps> = ({
  onInsert,
  insertedIds = [],
  projectIndustry,
  projectId
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [minRelevance, setMinRelevance] = useState([50]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>(
    projectIndustry ? [projectIndustry] : []
  );
  const [selectedCaseStudy, setSelectedCaseStudy] = useState<CaseStudy | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [caseStudies, setCaseStudies] = useState<CaseStudy[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCaseStudies = async () => {
      setIsLoading(true);
      const { data, error } = await caseStudiesApi.list(projectIndustry);
      if (data && !error) {
        const mapped = (Array.isArray(data) ? data : []).map((cs: any) => ({
          id: cs.id,
          title: cs.title,
          industry: cs.industry || 'Other',
          client: cs.client,
          summary: cs.summary || '',
          metrics: cs.metrics || [],
          relevanceScore: cs.relevance_score || 70,
          tags: cs.tags || [],
        }));
        setCaseStudies(mapped);
      }
      setIsLoading(false);
    };
    fetchCaseStudies();
  }, [projectIndustry]);

  const filteredCaseStudies = useMemo(() => {
    return caseStudies
      .filter(cs => {
        const matchesSearch = searchQuery === '' ||
          cs.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          cs.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
          cs.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesIndustry = selectedIndustries.length === 0 ||
          selectedIndustries.includes(cs.industry);

        const matchesRelevance = cs.relevanceScore >= minRelevance[0];

        return matchesSearch && matchesIndustry && matchesRelevance;
      })
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  }, [caseStudies, searchQuery, selectedIndustries, minRelevance]);

  const handleIndustryToggle = (industry: string) => {
    setSelectedIndustries(prev =>
      prev.includes(industry)
        ? prev.filter(i => i !== industry)
        : [...prev, industry]
    );
  };

  const handleViewDetails = (caseStudy: CaseStudy) => {
    setSelectedCaseStudy(caseStudy);
    setIsDetailOpen(true);
  };

  const handleInsert = (caseStudy: CaseStudy) => {
    if (onInsert && !insertedIds.includes(caseStudy.id)) {
      onInsert(caseStudy);
    }
  };

  const getRelevanceColor = (score: number) => {
    if (score >= 85) return 'text-emerald-500';
    if (score >= 70) return 'text-primary';
    if (score >= 50) return 'text-amber-500';
    return 'text-muted-foreground';
  };

  const getRelevanceBg = (score: number) => {
    if (score >= 85) return 'bg-emerald-500/10 border-emerald-500/20';
    if (score >= 70) return 'bg-primary/10 border-primary/20';
    if (score >= 50) return 'bg-amber-500/10 border-amber-500/20';
    return 'bg-muted border-border';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Search and Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search case studies..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Filters - Only show when in project context */}
        {projectId && (
          <div className="flex items-center gap-3">
            {/* Industry Filter */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Building2 className="h-4 w-4" />
                  Industry
                  {selectedIndustries.length > 0 && (
                    <Badge variant="secondary" className="ml-1 px-1.5 py-0">
                      {selectedIndustries.length}
                    </Badge>
                  )}
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64" align="end">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">Filter by Industry</h4>
                    {selectedIndustries.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto py-1 px-2 text-xs"
                        onClick={() => setSelectedIndustries([])}
                      >
                        Clear all
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {industries.map(industry => (
                      <label
                        key={industry}
                        className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 p-1.5 rounded-md transition-colors"
                      >
                        <Checkbox
                          checked={selectedIndustries.includes(industry)}
                          onCheckedChange={() => handleIndustryToggle(industry)}
                        />
                        <span className="text-sm">{industry}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Relevance Slider */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Target className="h-4 w-4" />
                  Min: {minRelevance[0]}%
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64" align="end">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">Minimum Relevance</h4>
                    <span className="text-sm text-muted-foreground">{minRelevance[0]}%</span>
                  </div>
                  <Slider
                    value={minRelevance}
                    onValueChange={setMinRelevance}
                    min={0}
                    max={100}
                    step={5}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        )}
      </div>

      {/* Active Filters - Only show when in project context */}
      {projectId && (selectedIndustries.length > 0 || minRelevance[0] > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Active filters:</span>
          {selectedIndustries.map(industry => (
            <Badge
              key={industry}
              variant="secondary"
              className="gap-1 cursor-pointer hover:bg-secondary/80"
              onClick={() => handleIndustryToggle(industry)}
            >
              {industry}
              <X className="h-3 w-3" />
            </Badge>
          ))}
          {minRelevance[0] > 0 && (
            <Badge
              variant="secondary"
              className="gap-1 cursor-pointer hover:bg-secondary/80"
              onClick={() => setMinRelevance([0])}
            >
              ≥{minRelevance[0]}% relevance
              <X className="h-3 w-3" />
            </Badge>
          )}
        </div>
      )}

      {/* Results Count */}
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="text-sm text-muted-foreground">
          {filteredCaseStudies.length} case studies found
          {projectIndustry && ` • AI-ranked for ${projectIndustry}`}
        </span>
      </div>

      {/* Case Study Grid */}
      {filteredCaseStudies.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">No case studies found</h3>
              <p className="text-sm text-muted-foreground">
                Try adjusting your filters or search query
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                setSelectedIndustries([]);
                setMinRelevance([0]);
              }}
            >
              Clear all filters
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCaseStudies.map((caseStudy) => {
            const isInserted = insertedIds.includes(caseStudy.id);

            return (
              <Card
                key={caseStudy.id}
                className={`group transition-all duration-200 hover:shadow-lg hover:border-primary/30 ${isInserted ? 'border-emerald-500/50 bg-emerald-500/5' : ''
                  }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="outline" className="text-xs">
                      {caseStudy.industry}
                    </Badge>
                    {projectId && (
                      <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full border ${getRelevanceBg(caseStudy.relevanceScore)}`}>
                        <TrendingUp className={`h-3.5 w-3.5 ${getRelevanceColor(caseStudy.relevanceScore)}`} />
                        <span className={`text-sm font-semibold ${getRelevanceColor(caseStudy.relevanceScore)}`}>
                          {caseStudy.relevanceScore}%
                        </span>
                      </div>
                    )}
                  </div>
                  <CardTitle className="text-base leading-tight mt-2 line-clamp-2 group-hover:text-primary transition-colors">
                    {caseStudy.title}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">{caseStudy.client}</p>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {caseStudy.summary}
                  </p>

                  {/* Key Metrics Preview */}
                  <div className="flex flex-wrap gap-1.5">
                    {caseStudy.metrics
                      .filter(m => {
                        const label = typeof m === 'string' ? m : m.label;
                        return !label.toLowerCase().includes('confidence score');
                      })
                      .slice(0, 2)
                      .map((metric, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs font-normal">
                          <BarChart3 className="h-3 w-3 mr-1" />
                          {typeof metric === 'string' ? metric : `${metric.label}: ${metric.value}`}
                        </Badge>
                      ))}
                    {caseStudy.metrics.filter(m => {
                      const label = typeof m === 'string' ? m : m.label;
                      return !label.toLowerCase().includes('confidence score');
                    }).length > 2 && (
                        <Badge variant="secondary" className="text-xs font-normal">
                          +{caseStudy.metrics.filter(m => {
                            const label = typeof m === 'string' ? m : m.label;
                            return !label.toLowerCase().includes('confidence score');
                          }).length - 2} more
                        </Badge>
                      )}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1">
                    {caseStudy.tags.slice(0, 3).map((tag, idx) => (
                      <span key={idx} className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <Separator />

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className={onInsert ? "flex-1" : "w-full"}
                      onClick={() => handleViewDetails(caseStudy)}
                    >
                      <ExternalLink className="h-4 w-4 mr-1" />
                      View Details
                    </Button>
                    {onInsert && (
                      <Button
                        size="sm"
                        className="flex-1"
                        variant={isInserted ? "secondary" : "default"}
                        disabled={isInserted}
                        onClick={() => handleInsert(caseStudy)}
                      >
                        {isInserted ? (
                          <>
                            <Check className="h-4 w-4 mr-1" />
                            Inserted
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 mr-1" />
                            Insert
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Case Study Detail Sheet */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent className="w-full sm:max-w-xl">
          {selectedCaseStudy && (
            <ScrollArea className="h-full pr-4">
              <SheetHeader className="pb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline">{selectedCaseStudy.industry}</Badge>
                  {projectId && (
                    <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full border ${getRelevanceBg(selectedCaseStudy.relevanceScore)}`}>
                      <TrendingUp className={`h-3 w-3 ${getRelevanceColor(selectedCaseStudy.relevanceScore)}`} />
                      <span className={`text-xs font-semibold ${getRelevanceColor(selectedCaseStudy.relevanceScore)}`}>
                        {selectedCaseStudy.relevanceScore}% Match
                      </span>
                    </div>
                  )}
                </div>
                <SheetTitle className="text-xl">{selectedCaseStudy.title}</SheetTitle>
                <SheetDescription className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {selectedCaseStudy.client}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-6 pb-8">
                {/* Summary */}
                <div>
                  <h4 className="font-semibold mb-2 text-sm text-muted-foreground uppercase tracking-wide">
                    Overview
                  </h4>
                  <p className="text-sm leading-relaxed">{selectedCaseStudy.summary}</p>
                </div>

                {/* Key Metrics */}
                <div>
                  <h4 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wide">
                    Key Metrics
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    {selectedCaseStudy.metrics
                      .filter(m => {
                        const label = typeof m === 'string' ? m : m.label;
                        return !label.toLowerCase().includes('confidence score');
                      })
                      .map((metric, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border"
                        >
                          <BarChart3 className="h-4 w-4 text-primary flex-shrink-0" />
                          <span className="text-sm font-medium">
                            {typeof metric === 'string' ? metric : `${metric.label}: ${metric.value}`}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <h4 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wide">
                    Tags & Categories
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedCaseStudy.tags.map((tag, idx) => (
                      <Badge key={idx} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* AI Insights - Only show in project context */}
                {projectId && (
                  <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <h4 className="font-semibold text-sm">AI Relevance Analysis</h4>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      This case study scores <span className="font-semibold text-foreground">{selectedCaseStudy.relevanceScore}%</span> relevance
                      based on industry alignment, service capabilities, and project complexity matching.
                      Key alignment factors include digital transformation experience and proven cost reduction metrics.
                    </p>
                  </div>
                )}

                {/* Insert Button - Only show if onInsert is provided */}
                {onInsert && (
                  <Button
                    className="w-full"
                    size="lg"
                    variant={insertedIds.includes(selectedCaseStudy.id) ? "secondary" : "default"}
                    disabled={insertedIds.includes(selectedCaseStudy.id)}
                    onClick={() => {
                      handleInsert(selectedCaseStudy);
                      setIsDetailOpen(false);
                    }}
                  >
                    {insertedIds.includes(selectedCaseStudy.id) ? (
                      <>
                        <Check className="h-4 w-4 mr-2" />
                        Already Inserted
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Insert into Proposal Draft
                      </>
                    )}
                  </Button>
                )}
              </div>
            </ScrollArea>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default CaseStudyRecommender;
