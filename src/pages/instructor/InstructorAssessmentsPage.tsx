import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileCode2,
  Layers,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { Assessment, Batch, Submission } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';

export const InstructorAssessmentsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [dataSource, setDataSource] = useState<'supabase' | 'local'>('local');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'EXPIRED'
  >('ALL');

  const [selectedAssessmentForResults, setSelectedAssessmentForResults] =
    useState<Assessment | null>(null);

  const loadAssessments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await instructorService.getScopedAssessments(user);
      setAssessments(res.assessments);
      setBatches(res.batches);
      setSubmissions(res.submissions);
      setDataSource(res.dataSource);
    } catch (err: any) {
      setError(err?.message || 'Unable to load assessments.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const filteredAssessments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assessments.filter((as) => {
      const matchesBatch = batchFilter === 'ALL' || as.batchIds.includes(batchFilter);
      const matchesStatus = statusFilter === 'ALL' || as.status === statusFilter;
      const matchesSearch =
        !q ||
        as.title.toLowerCase().includes(q) ||
        as.description.toLowerCase().includes(q);
      return matchesBatch && matchesStatus && matchesSearch;
    });
  }, [assessments, batchFilter, statusFilter, search]);

  const handleStatusChange = async (
    as: Assessment,
    newStatus: 'IN_PROGRESS' | 'COMPLETED' | 'EXPIRED'
  ) => {
    if (!user) return;
    try {
      await instructorService.updateScopedAssessment(user, as.id, { status: newStatus });
      await loadAssessments();
    } catch (err: any) {
      setError(err?.message || 'Unable to update assessment status.');
    }
  };

  const handleDelete = async (as: Assessment) => {
    if (!user) return;
    if (!window.confirm(`Delete assessment "${as.title}"? This cannot be undone.`)) return;
    try {
      await instructorService.deleteScopedAssessment(user, as.id);
      await loadAssessments();
    } catch (err: any) {
      setError(err?.message || 'Unable to delete assessment.');
    }
  };

  const resultsForSelected = useMemo(() => {
    if (!selectedAssessmentForResults) return [];
    return submissions.filter((s) => s.assessmentId === selectedAssessmentForResults.id);
  }, [selectedAssessmentForResults, submissions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
              Assessment Management
            </h2>
            {!loading && (
              <Badge variant={dataSource === 'supabase' ? 'success' : 'warning'} size="sm">
                {dataSource === 'supabase' ? 'Live Supabase Sync' : 'Local Demo Only'}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Create assessments, assign to your batches, configure rules & languages, and review student attempts.
          </p>
        </div>
        <Link to="/instructor/assessments/new">
          <Button variant="primary" size="sm" disabled={batches.length === 0}>
            <Plus className="w-4 h-4" />
            Create Assessment
          </Button>
        </Link>
      </div>

      {!loading && dataSource === 'local' && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-300">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-500" />
            <span>
              <strong>Not synced to other devices:</strong> You are signed in with a local demo account. Sign in with your Supabase Instructor email &amp; password to publish assessments live for students on other laptops.
            </span>
          </div>
          <Link to="/login" className="shrink-0">
            <Button variant="outline" size="sm">
              Sign In Live
            </Button>
          </Link>
        </div>
      )}

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="w-full md:max-w-xs">
            <Input
              placeholder="Search assessments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              aria-label="Filter assessments by batch"
              className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
            >
              <option value="ALL">All Assigned Batches ({batches.length})</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>

            <Button variant="ghost" size="icon" onClick={loadAssessments} title="Refresh">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-default)]">
          {(['ALL', 'IN_PROGRESS', 'UPCOMING', 'COMPLETED', 'EXPIRED'] as const).map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(status)}
            >
              {status.replace('_', ' ')}
            </Button>
          ))}
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
          <Button variant="primary" size="sm" onClick={loadAssessments}>
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
        </Card>
      ) : filteredAssessments.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <FileCode2 className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No assessments found</p>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {batches.length === 0
              ? 'No batches are assigned to your instructor account yet.'
              : 'Create a coding assessment and assign it to one or more of your batches.'}
          </p>
          {batches.length > 0 && (
            <Link to="/instructor/assessments/new">
              <Button variant="primary" size="sm">
                <Plus className="w-4 h-4" />
                Create Assessment
              </Button>
            </Link>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAssessments.map((as) => {
            const attemptsCount = submissions.filter((s) => s.assessmentId === as.id).length;
            const assignedBatchLabels = as.batchIds
              .map((bid) => batchMap.get(bid)?.code || bid)
              .filter(Boolean);

            return (
              <Card key={as.id} className="p-5 flex flex-col justify-between space-y-4" hoverable>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge
                      variant={
                        as.status === 'IN_PROGRESS'
                          ? 'success'
                          : as.status === 'UPCOMING'
                          ? 'primary'
                          : as.status === 'EXPIRED'
                          ? 'danger'
                          : 'outline'
                      }
                      size="sm"
                    >
                      {as.status === 'IN_PROGRESS' && <Radio className="w-3 h-3 animate-pulse" />}
                      {as.status.replace('_', ' ')}
                    </Badge>
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {as.totalPoints} PTS
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-[var(--text-primary)] text-sm">{as.title}</h3>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {assignedBatchLabels.map((code) => (
                        <Badge key={code} variant="outline" size="sm" className="font-mono text-[10px]">
                          <Layers className="w-2.5 h-2.5" />
                          {code}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{as.description}</p>
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--border-default)] text-xs">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Duration & Attempts:
                    </span>
                    <span className="font-mono text-[var(--text-primary)]">
                      {as.durationMinutes}m · {as.maxAttempts ?? 1}x
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Schedule Window:</span>
                    <span className="font-mono text-[11px] text-[var(--text-primary)]">
                      {formatDate(as.startTime)} → {formatDate(as.endTime)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Questions / Languages:</span>
                    <span className="font-mono text-[var(--text-primary)]">
                      {as.questionsCount || as.questionIds.length}Q ·{' '}
                      {as.settings.allowedLanguages?.length || 0} langs
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Proctoring:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      {as.settings.proctoring.enableWebcam ? 'Webcam + Lock' : 'Standard'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Attempts Logged:</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {attemptsCount || as.submissionsCount}
                    </span>
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setSelectedAssessmentForResults(as)}
                    >
                      <Users className="w-3.5 h-3.5" />
                      Results ({attemptsCount})
                    </Button>
                    <Link to={`/instructor/assessments/${as.id}/monitor`} className="flex-1">
                      <Button
                        variant={as.status === 'IN_PROGRESS' ? 'primary' : 'secondary'}
                        size="sm"
                        className="w-full"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {as.status === 'IN_PROGRESS' ? 'Live Proctor' : 'Monitor'}
                      </Button>
                    </Link>
                  </div>

                  <div className="flex items-center gap-2">
                    {as.status === 'UPCOMING' && (
                      <Button
                        variant="success"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleStatusChange(as, 'IN_PROGRESS')}
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start Now
                      </Button>
                    )}
                    {as.status === 'IN_PROGRESS' && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleStatusChange(as, 'COMPLETED')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        End Assessment
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(as)}
                      className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      title="Delete assessment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Student Attempts & Results Modal */}
      <Modal
        isOpen={Boolean(selectedAssessmentForResults)}
        onClose={() => setSelectedAssessmentForResults(null)}
        title={
          selectedAssessmentForResults
            ? `Student Attempts & Results — ${selectedAssessmentForResults.title}`
            : 'Assessment Results'
        }
        maxWidth="3xl"
      >
        {selectedAssessmentForResults && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] text-xs">
              <span>
                Pass Threshold:{' '}
                <strong className="text-[var(--text-primary)]">
                  {selectedAssessmentForResults.passPercentage}%
                </strong>
              </span>
              <span className="font-mono">
                Max Score: {selectedAssessmentForResults.totalPoints} pts
              </span>
            </div>

            {resultsForSelected.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-[var(--border-default)] rounded-xl space-y-1.5">
                <Users className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No student attempts recorded yet
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Attempts from students in your assigned batches will appear here once submitted.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[var(--border-default)] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Problem</th>
                      <th className="py-2.5 px-3">Language</th>
                      <th className="py-2.5 px-3">Tests</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {resultsForSelected.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[var(--bg-surface-hover)]">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {sub.studentName}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {sub.studentEmail}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                          {sub.questionTitle}
                        </td>
                        <td className="py-2.5 px-3 font-mono uppercase text-[var(--text-secondary)]">
                          {sub.language}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[var(--text-primary)]">
                          {sub.passedTests}/{sub.totalTests}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[var(--text-primary)]">
                          {sub.score}/{sub.maxScore}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant={sub.status === 'ACCEPTED' ? 'success' : 'warning'}
                            size="sm"
                          >
                            {sub.status.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
