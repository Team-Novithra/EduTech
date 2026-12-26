import { apiRequest } from './api';

export interface StudentDashboard {
  studentId: string;
  stats: {
    problemsSolved: number;
    submissions: number;
    acceptedSubmissions: number;
    acceptanceRate: number;
    availableProblems: number;
  };
  recentSubmissions: Array<{
    id: string;
    questionId: string;
    questionTitle: string;
    status: string;
    testsPassed: number;
    totalTests: number;
    runtimeMs: number | null;
    language: string;
    score: number;
  }>;
}

class DashboardService {
  async getStudentDashboard(studentId = 'student_001'): Promise<StudentDashboard> {
    return apiRequest<StudentDashboard>(`/dashboard/student?studentId=${encodeURIComponent(studentId)}`);
  }
}

export const dashboardService = new DashboardService();
