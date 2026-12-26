import { Submission } from '@/types';
import { INITIAL_SUBMISSIONS } from './mockData';
import { apiRequest } from './api';

class SubmissionService {
  private submissions: Submission[] = [...INITIAL_SUBMISSIONS];

  async getSubmissions(filters?: {
    studentId?: string;
    assessmentId?: string;
    questionId?: string;
    status?: string;
  }): Promise<Submission[]> {
    try {
      const params = new URLSearchParams();
      if (filters?.studentId) params.set('studentId', filters.studentId);
      if (filters?.assessmentId) params.set('assessmentId', filters.assessmentId);
      if (filters?.questionId) params.set('questionId', filters.questionId);
      if (filters?.status) params.set('status', filters.status);
      const suffix = params.toString() ? `?${params.toString()}` : '';
      const submissions = await apiRequest<Submission[]>(`/submissions${suffix}`);
      this.submissions = submissions;
      return submissions;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
    let list = [...this.submissions];
    if (filters) {
      if (filters.studentId) {
        list = list.filter((s) => s.studentId === filters.studentId);
      }
      if (filters.assessmentId) {
        list = list.filter((s) => s.assessmentId === filters.assessmentId);
      }
      if (filters.questionId) {
        list = list.filter((s) => s.questionId === filters.questionId);
      }
      if (filters.status && filters.status !== 'ALL') {
        list = list.filter((s) => s.status === filters.status);
      }
    }
    return list.sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  async getSubmissionById(id: string): Promise<Submission | undefined> {
    try {
      return await apiRequest<Submission>(`/submissions/${encodeURIComponent(id)}`);
    } catch {
      await new Promise((r) => setTimeout(r, 80));
    }
    return this.submissions.find((s) => s.id === id);
  }

  async saveSubmission(data: Omit<Submission, 'id' | 'submittedAt'>): Promise<Submission> {
    try {
      const submission = await apiRequest<Submission>('/submissions', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.submissions.unshift(submission);
      return submission;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
    const newSubmission: Submission = {
      ...data,
      id: `sub_${Date.now()}`,
      submittedAt: new Date().toISOString(),
    };
    this.submissions.unshift(newSubmission);
    return newSubmission;
  }

  async createSubmission(data: Omit<Submission, 'id' | 'submittedAt'>): Promise<Submission> {
    return this.saveSubmission(data);
  }

  async evaluateSubmission(
    submissionId: string,
    evaluation: { manualMarks: number; evaluatorFeedback: string; evaluatedBy: string }
  ): Promise<Submission> {
    const idx = this.submissions.findIndex((s) => s.id === submissionId);
    if (idx === -1) throw new Error('Submission not found');
    const evaluatedAt = new Date().toISOString();
    this.submissions[idx] = {
      ...this.submissions[idx],
      manualMarks: evaluation.manualMarks,
      score: evaluation.manualMarks,
      evaluatorFeedback: evaluation.evaluatorFeedback,
      evaluatedBy: evaluation.evaluatedBy,
      evaluatedAt,
    };
    return this.submissions[idx];
  }
}

export const submissionService = new SubmissionService();
