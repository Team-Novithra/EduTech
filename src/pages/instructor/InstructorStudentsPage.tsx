import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Code2,
  FileText,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { Batch } from '@/types';
import { InstructorStudentSummary, instructorService } from '@/services/instructorService';
import { useAuthStore } from '@/stores/useAuthStore';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';

export const InstructorStudentsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [students, setStudents] = useState<InstructorStudentSummary[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [selectedStudent, setSelectedStudent] = useState<InstructorStudentSummary | null>(null);

  const loadStudents = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const result = await instructorService.getAssignedStudents(user);
      setStudents(result.students);
      setBatches(result.batches);
    } catch (err: any) {
      setError(err?.message || 'Unable to load students in your assigned batches.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((item) => {
      const { student, enrolledBatches } = item;
      const matchesSearch =
        !q ||
        student.name.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q) ||
        enrolledBatches.some((b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q));
      const matchesBatch =
        batchFilter === 'ALL' || enrolledBatches.some((b) => b.id === batchFilter);
      const matchesStatus = statusFilter === 'ALL' || student.status === statusFilter;
      return matchesSearch && matchesBatch && matchesStatus;
    });
  }, [students, search, batchFilter, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            My Assigned Students
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            View student profiles, assessment &amp; assignment scores, and coding activity across your assigned batches.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={loadStudents} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="flex-1">
            <Input
              placeholder="Search student by name, email, or batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              aria-label="Filter by assigned batch"
              className="px-3 py-2 rounded-lg text-xs bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--input-text)] focus:outline-none focus:border-[var(--input-focus)]"
            >
              <option value="ALL">All Assigned Batches ({batches.length})</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
              aria-label="Filter by status"
              className="px-3 py-2 rounded-lg text-xs bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--input-text)] focus:outline-none focus:border-[var(--input-focus)]"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Error State */}
      {error && (
        <Card className="p-6 border-rose-500/40 bg-rose-500/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Failed to load assigned students</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={loadStudents}>
              Try Again
            </Button>
          </div>
        </Card>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
              </div>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-8 w-full" />
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredStudents.length === 0 && (
        <Card className="p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] flex items-center justify-center mx-auto">
            <Users className="w-6 h-6 text-[var(--text-muted)]" />
          </div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {students.length === 0 ? 'No Students Enrolled in Your Batches' : 'No Matching Students'}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {students.length === 0
              ? 'Only students belonging to batches assigned to you are visible here.'
              : 'Try changing the batch filter or search keyword.'}
          </p>
          {students.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setBatchFilter('ALL');
                setStatusFilter('ALL');
              }}
            >
              Clear Filters
            </Button>
          )}
        </Card>
      )}

      {/* Students Grid */}
      {!loading && !error && filteredStudents.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStudents.map((summary) => {
            const { student, enrolledBatches, avgScore, codeSubmissionsCount, acceptedSubmissionsCount } = summary;
            return (
              <Card key={student.id} className="p-5 flex flex-col justify-between space-y-4" hoverable>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={student.avatar}
                        alt={student.name}
                        className="w-11 h-11 rounded-full object-cover border border-[var(--border-default)] shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="font-bold text-[var(--text-primary)] text-sm truncate">{student.name}</h4>
                        <p className="text-xs text-[var(--text-muted)] truncate">{student.email}</p>
                      </div>
                    </div>
                    <Badge variant={student.status === 'ACTIVE' ? 'success' : 'default'} size="sm">
                      {student.status}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {enrolledBatches.map((b) => (
                      <Badge key={b.id} variant="primary" size="sm">
                        {b.code}
                      </Badge>
                    ))}
                  </div>

                  <div className="p-3 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">Overall Performance:</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {avgScore}%
                      </span>
                    </div>
                    <div className="w-full bg-[var(--bg-surface)] rounded-full h-1.5 overflow-hidden border border-[var(--border-default)]">
                      <div
                        className="bg-emerald-500 h-1.5 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, avgScore))}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Coding:</span>
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {acceptedSubmissionsCount}/{codeSubmissionsCount} AC
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Assignments:</span>
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {summary.assignmentsSubmitted}/{summary.totalAssignmentsAssigned}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between">
                  <span className="text-[11px] text-[var(--text-muted)] font-mono">
                    Joined {formatDate(student.joinedDate)}
                  </span>
                  <Button variant="outline" size="sm" onClick={() => setSelectedStudent(summary)}>
                    View Profile &amp; Activity
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Student Detail Modal */}
      <Modal
        isOpen={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent ? `${selectedStudent.student.name} — Academic & Coding Report` : 'Student Profile'}
        maxWidth="2xl"
      >
        {selectedStudent && (
          <div className="space-y-5 text-xs">
            {/* Student Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
              <div className="flex items-center gap-3.5">
                <img
                  src={selectedStudent.student.avatar}
                  alt={selectedStudent.student.name}
                  className="w-14 h-14 rounded-full object-cover border border-[var(--border-default)]"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[var(--text-primary)]">
                      {selectedStudent.student.name}
                    </h3>
                    <Badge variant={selectedStudent.student.status === 'ACTIVE' ? 'success' : 'default'} size="sm">
                      {selectedStudent.student.status}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      {selectedStudent.student.email}
                    </span>
                    {selectedStudent.student.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        {selectedStudent.student.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-[var(--text-muted)]">Overall Score</div>
                <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {selectedStudent.avgScore}%
                </div>
              </div>
            </div>

            {/* Academic Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)] flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  <span>Assessments</span>
                </div>
                <div className="text-base font-bold font-mono text-[var(--text-primary)] mt-1">
                  {selectedStudent.assessmentsCompleted} / {selectedStudent.totalAssessmentsAssigned}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)] flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Assignments</span>
                </div>
                <div className="text-base font-bold font-mono text-[var(--text-primary)] mt-1">
                  {selectedStudent.assignmentsSubmitted} / {selectedStudent.totalAssignmentsAssigned}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)] flex items-center gap-1">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Submissions</span>
                </div>
                <div className="text-base font-bold font-mono text-[var(--text-primary)] mt-1">
                  {selectedStudent.codeSubmissionsCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Accepted</span>
                </div>
                <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                  {selectedStudent.acceptedSubmissionsCount}
                </div>
              </div>
            </div>

            {selectedStudent.student.bio && (
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">Academic Bio: </span>
                {selectedStudent.student.bio}
              </div>
            )}

            {/* Coding Submission History */}
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-primary)]">Recent Coding Submissions</div>
              {selectedStudent.recentSubmissions.length === 0 ? (
                <p className="p-4 text-center text-[var(--text-muted)] rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                  No coding submissions recorded for this student yet.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)]">
                  {selectedStudent.recentSubmissions.map((sub) => (
                    <div key={sub.id} className="p-3 flex items-center justify-between gap-3 bg-[var(--bg-surface)]">
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{sub.questionTitle}</div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
                          {sub.language.toUpperCase()} • {sub.passedTests}/{sub.totalTests} tests • {sub.executionTimeMs}ms •{' '}
                          {formatDate(sub.submittedAt)}
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <Badge
                          variant={sub.status === 'ACCEPTED' ? 'success' : 'danger'}
                          size="sm"
                        >
                          {sub.status}
                        </Badge>
                        <div className="font-mono font-bold text-[var(--text-primary)]">
                          {sub.score}/{sub.maxScore}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
