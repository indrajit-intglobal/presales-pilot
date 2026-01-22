import { useState } from 'react';
import {
  Users,
  Sparkles,
  Copy,
  ChevronDown,
  ChevronUp,
  Shield,
  TrendingUp,
  AlertTriangle,
  Check,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export interface Competitor {
  name: string;
  strengths: string[];
  weaknesses: string[];
  ghostingPoints: string[];
}

interface CompetitorGhostingProps {
  industry?: string;
  competitors?: Competitor[];
  onAddToProposal?: (point: string) => void;
}

export function CompetitorGhosting({ 
  industry = 'Technology', 
  competitors = [],
  onAddToProposal 
}: CompetitorGhostingProps) {
  const [expandedCompetitors, setExpandedCompetitors] = useState<string[]>(competitors[0]?.name ? [competitors[0].name] : []);
  const [copiedPoint, setCopiedPoint] = useState<string | null>(null);

  const toggleExpanded = (name: string) => {
    setExpandedCompetitors((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPoint(text);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedPoint(null), 2000);
  };

  const handleAddToProposal = (point: string) => {
    if (onAddToProposal) {
      onAddToProposal(point);
    }
    toast.success('Added to proposal draft');
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-gradient-to-br from-destructive/20 to-destructive/5">
              <Users className="h-4 w-4 text-destructive" />
            </div>
            <CardTitle className="text-base">Competitor Ghosting</CardTitle>
          </div>
          <Badge variant="secondary" className="text-xs">
            <Sparkles className="h-3 w-3 mr-1" />
            AI Powered
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          "Why Us vs. Them" points tailored for {industry}
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden p-0">
        <ScrollArea className="h-full px-4 pb-4">
          <div className="space-y-3">
            {competitors.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No competitor analysis available</p>
                <p className="text-xs mt-1">Add competitors to see ghosting points</p>
              </div>
            ) : competitors.map((competitor) => (
              <Collapsible
                key={competitor.name}
                open={expandedCompetitors.includes(competitor.name)}
                onOpenChange={() => toggleExpanded(competitor.name)}
              >
                <div className="border rounded-xl overflow-hidden bg-card hover:border-primary/20 transition-colors">
                  <CollapsibleTrigger className="w-full p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
                        {competitor.name[0]}
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-foreground">{competitor.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {competitor.ghostingPoints.length} ghosting points
                        </p>
                      </div>
                    </div>
                    {expandedCompetitors.includes(competitor.name) ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </CollapsibleTrigger>

                  <CollapsibleContent>
                    <div className="px-4 pb-4 space-y-4">
                      {/* Weaknesses */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-2">
                          <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                          <span className="text-xs font-medium text-muted-foreground">
                            Their Weaknesses
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {competitor.weaknesses.map((weakness, i) => (
                            <Badge
                              key={i}
                              variant="outline"
                              className="text-xs bg-warning/5 text-warning border-warning/20"
                            >
                              {weakness}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {/* Ghosting Points */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Shield className="h-3.5 w-3.5 text-success" />
                          <span className="text-xs font-medium text-muted-foreground">
                            Why INT is Better
                          </span>
                        </div>
                        <div className="space-y-2">
                          {competitor.ghostingPoints.map((point, i) => (
                            <div
                              key={i}
                              className="group p-3 rounded-lg bg-success/5 border border-success/10 text-sm text-foreground"
                            >
                              <p className="pr-16">{point}</p>
                              <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs gap-1"
                                  onClick={() => handleCopy(point)}
                                >
                                  {copiedPoint === point ? (
                                    <>
                                      <Check className="h-3 w-3" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      Copy
                                    </>
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs gap-1 text-primary"
                                  onClick={() => handleAddToProposal(point)}
                                >
                                  <Plus className="h-3 w-3" />
                                  Add to Proposal
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
