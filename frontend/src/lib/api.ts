const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';
const API_DEBUG = String(import.meta.env.VITE_API_DEBUG || '').toLowerCase() === 'true';

function redactSensitive(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactSensitive);

  if (value instanceof FormData) {
    const entries: Record<string, unknown> = {};
    for (const [k, v] of value.entries()) {
      if (k.toLowerCase().includes('password') || k.toLowerCase().includes('token')) {
        entries[k] = '[REDACTED]';
      } else {
        entries[k] = typeof v === 'string' ? v : `[${(v as File).name || 'file'}]`;
      }
    }
    return entries;
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k.toLowerCase().includes('password') || k.toLowerCase().includes('token')) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v);
      }
    }
    return out;
  }

  return value;
}

interface ApiResponse<T> {
  data?: T;
  error?: string;
}

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.token = localStorage.getItem('access_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('access_token', token);
    } else {
      localStorage.removeItem('access_token');
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.token}`;
    }

    const method = (options.method || 'GET').toUpperCase();
    const startedAt = performance.now();
    const requestId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    if (API_DEBUG) {
      let bodyPreview: unknown = undefined;
      if (options.body) {
        try {
          bodyPreview = redactSensitive(JSON.parse(String(options.body)));
        } catch {
          bodyPreview = '[non-json-body]';
        }
      }
      const tokenPreview = this.token ? `${this.token.slice(0, 8)}…` : null;
      // eslint-disable-next-line no-console
      console.log('[API] ->', { requestId, method, endpoint, url, token: tokenPreview, body: bodyPreview });
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (response.status === 401) {
        this.setToken(null);
        window.location.href = '/login';
        return { error: 'Unauthorized' };
      }

      let data: any = null;
      const contentType = response.headers.get('content-type') || '';

      // Handle 204 No Content responses (common for DELETE)
      if (response.status === 204) {
        data = null;
      } else if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      const elapsedMs = Math.round(performance.now() - startedAt);
      if (API_DEBUG) {
        // eslint-disable-next-line no-console
        console.log('[API] <-', {
          requestId,
          method,
          endpoint,
          status: response.status,
          ok: response.ok,
          elapsedMs,
          data: redactSensitive(data),
        });
      }

      if (!response.ok) {
        const errorMsg = (data && (data.detail || data.message)) || 'An error occurred';
        return { error: errorMsg };
      }

      return { data };
    } catch (error) {
      const elapsedMs = Math.round(performance.now() - startedAt);
      if (API_DEBUG) {
        // eslint-disable-next-line no-console
        console.error('[API] !!', { requestId, method, endpoint, elapsedMs, error });
      } else {
        console.error('API Error:', error);
      }
      return { error: 'Network error. Please try again.' };
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async patch<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  async uploadFile<T>(
    endpoint: string,
    file: File,
    additionalData?: Record<string, string>
  ): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append('file', file);

    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }

    // Don't set Content-Type for FormData - browser will set it with boundary
    const headers: HeadersInit = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const url = `${this.baseUrl}${endpoint}`;
    const startedAt = performance.now();
    const requestId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    if (API_DEBUG) {
      const tokenPreview = this.token ? `${this.token.slice(0, 8)}…` : null;
      // eslint-disable-next-line no-console
      console.log('[API] ->', {
        requestId,
        method: 'POST',
        endpoint,
        url,
        token: tokenPreview,
        form: redactSensitive(formData),
      });
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      // Handle 401 Unauthorized
      if (response.status === 401) {
        this.setToken(null);
        window.location.href = '/login';
        return { error: 'Unauthorized' };
      }

      let data: any = null;
      const contentType = response.headers.get('content-type') || '';

      // Handle 204 No Content responses
      if (response.status === 204) {
        data = null;
      } else if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      const elapsedMs = Math.round(performance.now() - startedAt);
      if (API_DEBUG) {
        // eslint-disable-next-line no-console
        console.log('[API] <-', {
          requestId,
          method: 'POST',
          endpoint,
          status: response.status,
          ok: response.ok,
          elapsedMs,
          data: redactSensitive(data),
        });
      }

      if (!response.ok) {
        const errorMsg = (data && (data.detail || data.message)) || 'Upload failed';
        return { error: errorMsg };
      }

      return { data };
    } catch (error) {
      const elapsedMs = Math.round(performance.now() - startedAt);
      if (API_DEBUG) {
        // eslint-disable-next-line no-console
        console.error('[API] !!', { requestId, method: 'POST', endpoint, elapsedMs, error });
      } else {
        console.error('Upload Error:', error);
      }
      return { error: 'Upload failed. Please try again.' };
    }
  }
}

export const api = new ApiClient(API_BASE_URL);

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ access_token: string; user: any }>('/auth/login', { email, password }),

  register: (email: string, password: string, name: string, role: string = 'analyst') =>
    api.post<{ access_token: string; user: any }>('/auth/register', { email, password, name, role }),

  me: () => api.get<any>('/auth/me'),

  logout: () => api.post('/auth/logout'),

  forgotPassword: (email: string) =>
    api.post<{ message: string }>('/auth/forgot-password', { email }),

  resetPassword: (token: string, newPassword: string) =>
    api.post<{ message: string }>('/auth/reset-password', { token, new_password: newPassword }),
};

// Projects API
export const projectsApi = {
  list: (page = 1, perPage = 10, status?: string, search?: string) => {
    let endpoint = `/projects?page=${page}&per_page=${perPage}`;
    if (status) endpoint += `&status=${status}`;
    if (search) endpoint += `&search=${encodeURIComponent(search)}`;
    return api.get<{ projects: any[]; total: number }>(endpoint);
  },

  get: (id: string) => api.get<any>(`/projects/${id}`),

  getOverview: (id: string) => api.get<{ overview: string }>(`/projects/${id}/overview`),

  create: (data: { name: string; client: string; industry: string; deadline: string; description?: string }) =>
    api.post<any>('/projects', data),

  update: (id: string, data: Partial<any>) => api.patch<any>(`/projects/${id}`, data),

  delete: (id: string) => api.delete(`/projects/${id}`),
};

// Documents API
export const documentsApi = {
  listAll: (page = 1, perPage = 50) =>
    api.get<any[]>(`/documents?page=${page}&per_page=${perPage}`),

  upload: (file: File, projectId: string, documentType: string = 'rfp') =>
    api.uploadFile<any>('/documents/upload', file, { project_id: projectId, document_type: documentType }),

  get: (id: string) => api.get<any>(`/documents/${id}`),

  getContent: (id: string) => api.get<any>(`/documents/${id}/content`),

  listByProject: (projectId: string) => api.get<any[]>(`/documents/project/${projectId}`),

  delete: (id: string) => api.delete(`/documents/${id}`),
};

// Requirements API
export const requirementsApi = {
  listByProject: (projectId: string, category?: string, priority?: string) => {
    let endpoint = `/requirements/project/${projectId}`;
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (priority) params.append('priority', priority);
    if (params.toString()) endpoint += `?${params.toString()}`;
    return api.get<any[]>(endpoint);
  },

  create: (data: any) => api.post<any>('/requirements', data),

  delete: (id: string) => api.delete(`/requirements/${id}`),
};

// AI API
export const aiApi = {
  extractRequirements: (projectId: string, documentIds?: string[]) =>
    api.post<any>('/ai/extract-requirements', { project_id: projectId, document_ids: documentIds }),

  generateQuestionnaire: (projectId: string, maxQuestions: number = 10) =>
    api.post<any>('/ai/generate-questionnaire', { project_id: projectId, max_questions: maxQuestions }),

  generateProposal: (projectId: string, templateId?: string, includeCaseStudies: boolean = true) =>
    api.post<any>('/ai/generate-proposal', {
      project_id: projectId,
      template_id: templateId,
      include_case_studies: includeCaseStudies
    }),

  recommendCaseStudies: (projectId: string, maxResults: number = 5) =>
    api.post<any>('/ai/recommend-case-studies', { project_id: projectId, max_results: maxResults }),

  generateValueProposition: (projectId: string, focusAreas?: string[]) =>
    api.post<any>('/ai/generate-value-proposition', { project_id: projectId, focus_areas: focusAreas }),

  generateTemplate: (name: string, description: string) =>
    api.post<any>('/ai/generate-template', { name, description }),

  recalculateWinProbability: (projectId: string) =>
    api.post<any>(`/ai/recalculate-win-probability/${projectId}`),
};

// Drafts API
export const draftsApi = {
  list: () => api.get<any[]>('/drafts'),

  listByProject: (projectId: string) => api.get<any[]>(`/drafts/project/${projectId}`),

  listPending: () => api.get<any[]>('/drafts/pending'),

  get: (id: string) => api.get<any>(`/drafts/${id}`),

  create: (data: { project_id: string; title: string; sections?: any[] }) =>
    api.post<any>('/drafts', data),

  update: (id: string, data: any) => api.patch<any>(`/drafts/${id}`, data),

  submit: (id: string, reviewerId?: string) => api.post<any>(`/drafts/${id}/submit`, { reviewer_id: reviewerId }),

  approve: (id: string, feedback?: string) =>
    api.post<any>(`/drafts/${id}/approve`, { feedback }),

  reject: (id: string, feedback: string) =>
    api.post<any>(`/drafts/${id}/reject`, { feedback }),

  requestChanges: (id: string, feedback: string) =>
    api.post<any>(`/drafts/${id}/request-changes`, { feedback }),

  publishAsCaseStudy: (id: string) =>
    api.post<any>(`/drafts/${id}/publish-case-study`),

  delete: (id: string) => api.delete(`/drafts/${id}`),
};

// Case Studies API
export const caseStudiesApi = {
  list: (industry?: string, search?: string, page = 1, perPage = 20) => {
    let endpoint = `/case-studies?page=${page}&per_page=${perPage}`;
    if (industry) endpoint += `&industry=${encodeURIComponent(industry)}`;
    if (search) endpoint += `&search=${encodeURIComponent(search)}`;
    return api.get<any[]>(endpoint);
  },

  get: (id: string) => api.get<any>(`/case-studies/${id}`),

  create: (data: any) => api.post<any>('/case-studies', data),

  update: (id: string, data: any) => api.patch<any>(`/case-studies/${id}`, data),

  delete: (id: string) => api.delete(`/case-studies/${id}`),
};

// Templates API
export const templatesApi = {
  list: (industry?: string) => {
    let endpoint = '/templates';
    if (industry) endpoint += `?industry=${encodeURIComponent(industry)}`;
    return api.get<any[]>(endpoint);
  },

  get: (id: string) => api.get<any>(`/templates/${id}`),

  create: (data: any) => api.post<any>('/templates', data),

  update: (id: string, data: any) => api.patch<any>(`/templates/${id}`, data),

  delete: (id: string) => api.delete(`/templates/${id}`),
};

// Analytics API
export const analyticsApi = {
  dashboard: (days: number = 30) => api.get<any>(`/analytics/dashboard?days=${days}`),
  projects: () => api.get<any>('/analytics/projects'),
  activity: (limit: number = 50, projectId?: string) => {
    let endpoint = `/analytics/activity?limit=${limit}`;
    if (projectId) endpoint += `&project_id=${projectId}`;
    return api.get<any>(endpoint);
  },
  getInsights: () => api.get<any>('/analytics/insights'),
  teamPerformance: (days: number = 30) => api.get<any>(`/analytics/team-performance?days=${days}`),
};

// Questionnaires API
export const questionnairesApi = {
  listByProject: (projectId: string) => api.get<any[]>(`/questionnaires/project/${projectId}`),

  get: (id: string) => api.get<any>(`/questionnaires/${id}`),

  updateResponses: (id: string, responses: Record<string, string>) =>
    api.post<any>(`/questionnaires/${id}/responses`, responses),

  delete: (id: string) => api.delete(`/questionnaires/${id}`),
};

// Comments API
export const commentsApi = {
  listByProject: (projectId: string) => api.get<any[]>(`/comments/project/${projectId}`),

  listBySection: (draftId: string, sectionId: string) =>
    api.get<any[]>(`/comments/draft/${draftId}/section/${sectionId}`),

  create: (data: { project_id: string; draft_id?: string; section_id?: string; content: string; parent_id?: string }) =>
    api.post<any>('/comments', data),

  reply: (commentId: string, data: { content: string }) =>
    api.post<any>(`/comments/${commentId}/reply`, data),

  update: (id: string, content: string) =>
    api.patch<any>(`/comments/${id}`, { content }),

  resolve: (id: string) => api.patch<any>(`/comments/${id}/resolve`),

  delete: (id: string) => api.delete(`/comments/${id}`),
};

// Users API
export const usersApi = {
  list: (role?: string) => {
    let endpoint = '/users';
    if (role) endpoint += `?role=${role}`;
    return api.get<any[]>(endpoint);
  },

  create: (data: { email: string; name: string; password: string; role?: string }) =>
    api.post<any>('/users', data),

  delete: (id: string) => api.delete(`/users/${id}`),

  updateRole: (id: string, role: string) =>
    api.patch<any>(`/users/${id}/role`, { role }),

  updateProfile: (data: {
    name?: string;
    avatar?: string;
    title?: string;
    department?: string;
    bio?: string;
    phone?: string;
  }) => api.patch<any>('/users/me', data),

  getPreferences: () => api.get<any>('/users/me/preferences'),

  updatePreferences: (data: {
    notifications?: {
      email_notifications?: boolean;
      proposal_updates?: boolean;
      team_activity?: boolean;
      weekly_digest?: boolean;
    };
    security?: {
      two_factor_enabled?: boolean;
      session_timeout_minutes?: number;
    };
  }) => api.patch<any>('/users/me/preferences', data),
};

// Configuration API
// Configuration API
export const configApi = {
  getIndustries: () => api.get<string[]>('/config/industries'),

  getTemplateDefaults: () => api.get<any>('/config/templates/defaults'),

  getAll: () => api.get<any>('/config'),

  // Analytics configuration
  getAnalytics: () => api.get<any>('/config/analytics'),

  updateAnalytics: (data: { avg_project_value?: number; currency?: string }) =>
    api.patch<any>('/config/analytics', data),

  // RAG configuration
  getRag: () => api.get<any>('/config/rag'),

  updateRag: (data: { embedding_model?: string; top_k?: number; auto_reindex?: boolean }) =>
    api.patch<any>('/config/rag', data),

  // Organization configuration (company details)
  getOrganization: () => api.get<any>('/config/organization'),

  updateOrganization: (data: {
    company_name?: string;
    tagline?: string;
    contact_email?: string;
    contact_phone?: string;
    address?: string;
  }) => api.patch<any>('/config/organization', data),
};

export default api;

