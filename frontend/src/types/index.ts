export type UserRole = 'analyst' | 'manager';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

export type ProjectStatus = 'draft' | 'in-progress' | 'review' | 'approved' | 'rejected';

export interface Project {
  id: string;
  name: string;
  client: string;
  industry: string;
  status: ProjectStatus;
  deadline: string;
  owner: User;
  createdAt: string;
  updatedAt: string;
  winProbability?: number;
  documents?: Document[];
  requirements?: Requirement[];
}

export interface Document {
  id: string;
  name: string;
  type: 'rfp' | 'proposal' | 'questionnaire' | 'case-study';
  uploadedAt: string;
  size: string;
  status: 'processing' | 'processed' | 'error';
}

export interface Requirement {
  id: string;
  title: string;
  description: string;
  category: 'functional' | 'technical' | 'business' | 'compliance';
  priority: 'high' | 'medium' | 'low';
  confidence: number;
  source: string;
}

export interface CaseStudy {
  id: string;
  title: string;
  industry: string;
  client: string;
  summary: string;
  metrics: (string | { label: string; value: string })[];
  relevanceScore: number;
  tags: string[];
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  createdAt: string;
}

export interface KPICard {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  sections: TemplateSection[];
  createdAt: string;
  updatedAt: string;
}

export interface TemplateSection {
  id: string;
  title: string;
  order: number;
  content: string;
  placeholders: string[];
}

export interface QuestionnaireQuestion {
  id: string;
  question: string;
  type: 'text' | 'multiline' | 'select' | 'multiselect' | 'date' | 'number';
  required: boolean;
  options?: string[];
  order: number;
}

export interface ActivityLog {
  id: string;
  action: string;
  description: string;
  user: User;
  timestamp: string;
  type: 'create' | 'update' | 'delete' | 'approve' | 'reject' | 'comment';
}

// Proposal Draft Types
export interface ProposalSection {
  id: string;
  title: string;
  content: string;
  order: number;
  wordCount: number;
  status: 'draft' | 'ai-generated' | 'reviewed' | 'approved';
  aiSuggestions?: AISuggestion[];
  linkedCaseStudies?: string[];
  lastEdited?: string;
}

export interface AISuggestion {
  id: string;
  type: 'improvement' | 'alternative' | 'expansion' | 'tone';
  originalText: string;
  suggestedText: string;
  reason: string;
  confidence: number;
  applied: boolean;
}

export interface ProposalDraft {
  id: string;
  projectId: string;
  title: string;
  sections: ProposalSection[];
  status: 'draft' | 'review' | 'approved';
  confidenceScore: number;
  lastSaved: string;
  version: number;
  linkedCaseStudies: CaseStudy[];
}
