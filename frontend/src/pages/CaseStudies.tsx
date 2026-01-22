import React from 'react';
import { BookOpen } from 'lucide-react';
import CaseStudyRecommender from '@/components/CaseStudyRecommender';

const CaseStudies: React.FC = () => {
  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
          <BookOpen className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">Case Studies Library</h1>
          <p className="text-muted-foreground text-sm">
            Browse and search published case studies from successful projects
          </p>
        </div>
      </div>

      {/* Case Study Library Component - View only, no insert */}
      <CaseStudyRecommender />
    </div>
  );
};

export default CaseStudies;
