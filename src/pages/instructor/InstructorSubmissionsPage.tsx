import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Cpu,
  HardDrive,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';
import { Batch, Submission } from '@/types';

export const InstructorSubmissionsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [languageFilter, setLanguageFilter] = useState('ALL');

  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [manualMarks, setManualMarks] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>('');
  const [savingEval, setSavingEval] = useState(false);

  const loadSubmissions = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await instructorService.getScopedSubmissions(user);
      setSubmissions(res.submissions);
      setBatches(res.batches);
    } catch (err: any) {
      setError(err?.message || 'Unable to load student submissions.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  const availableLanguages = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.language))).sort(),
    [submissions]
  );

  const filteredSubmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      const matchesBatch = batchFilter === 'ALL' || s.batchId === batchFilter;
      const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const matchesLang = languageFilter === 'ALL' || s.language === languageFilter;
      const matchesSearch =
        !q ||
        s.studentName.toLowerCase().includes(q) ||
        s.studentEmail.toLowerCase().includes(q) ||
        s.questionTitle.toLowerCase().includes(q);
      return matchesBatch && matchesStatus && matchesLang && matchesSearch;
    });
  }, [submissions, batchFilter, statusFilter, languageFilter, search]);

  const openInspector = (sub: Submission) => {
    setSelectedSubmission(sub);
    setManualMarks(sub.manualMarks ?? sub.score);
    setFeedback(sub.evaluatorFeedback || '');
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedSubmission) return;
    setSavingEval(true);
    try {
      const updated = await instructorService.evaluateCodeSubmission(
        user,
        selectedSubmission.id,
        Math.min(Math.max(0, Number(manualMarks) || 0), selectedSubmission.maxScore),
        feedback
      );
      setSelectedSubmission((prev) => (prev ? { ...prev, ...updated } : null));
      await loadSubmissions();
    } catch (err: any) {
      setError(err?.message || 'Unable to save manual evaluation.');
    } finally {
      setSavingEval(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Student Submissions & Code Inspector
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Inspect source code, test execution metrics, compilation/runtime errors, and record manual evaluation marks.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={loadSubmissions}>
          <RefreshCw className="w-4 h-4 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="w-full lg:max-w-xs">
          <Input
            placeholder="Search by student, email, or problem..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            aria-label="Filter submissions by batch"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All Assigned Batches ({batches.length})</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            aria-label="Filter by language"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All Languages</option>
            {availableLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {lang.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by verdict"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All Verdicts</option>
            <option value="ACCEPTED">ACCEPTED</option>
            <option value="WRONG_ANSWER">WRONG ANSWER</option>
            <option value="TIME_LIMIT_EXCEEDED">TIME LIMIT EXCEEDED</option>
            <option value="COMPILATION_ERROR">COMPILATION ERROR</option>
            <option value="RUNTIME_ERROR">RUNTIME ERROR</option>
            <option value="PENDING">PENDING</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
          <Button variant="primary" size="sm" onClick={loadSubmissions}>
            Retry
          </Button>
        </Card>
      ) : filteredSubmissions.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <Terminal className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No submissions found</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Code executions from students in your assigned batches will appear here.
          </p>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Problem</th>
                <th className="py-3 px-4">Language</th>
                <th className="py-3 px-4">Verdict</th>
                <th className="py-3 px-4">Tests</th>
                <th className="py-3 px-4">Runtime / Mem</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {filteredSubmissions.map((sub) => (
                <tr key={sub.id} className="hover:bg-[var(--bg-surface-hover)] transition">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[var(--text-primary)]">{sub.studentName}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{sub.batchName || 'Assigned Batch'}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[var(--text-primary)]">{sub.questionTitle}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{formatDate(sub.submittedAt)}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono uppercase text-[var(--text-secondary)]">
                    {sub.language}
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge
                      variant={
                        sub.status === 'ACCEPTED'
                          ? 'success'
                          : sub.status === 'PENDING'
                          ? 'warning'
                          : 'danger'
                      }
                      size="sm"
                    >
                      {sub.status.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-primary)]">
                    {sub.passedTests} / {sub.totalTests}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-secondary)]">
                    {sub.executionTimeMs}ms · {sub.memoryUsedMb}MB
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-[var(--text-primary)]">
                    {sub.score} / {sub.maxScore}
                    {sub.evaluatedAt && (
                      <span className="block text-[10px] font-normal text-emerald-500">Reviewed</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Button variant="outline" size="sm" onClick={() => openInspector(sub)}>
                      <Code2 className="w-3.5 h-3.5" />
                      Inspect & Grade
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Submission Code Inspector & Manual Evaluation Modal */}
      <Modal
        isOpen={Boolean(selectedSubmission)}
        onClose={() => setSelectedSubmission(null)}
        title={
          selectedSubmission
            ? `${selectedSubmission.studentName} — ${selectedSubmission.questionTitle}`
            : 'Inspect Submission'
        }
        maxWidth="3xl"
      >
        {selectedSubmission && (
          <div className="space-y-4 text-xs">
            {/* Execution Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)]">Status</div>
                <div className="mt-1">
                  <Badge
                    variant={selectedSubmission.status === 'ACCEPTED' ? 'success' : 'danger'}
                    size="sm"
                  >
                    {selectedSubmission.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)]">Test Cases Passed</div>
                <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-1">
                  {selectedSubmission.passedTests} / {selectedSubmission.totalTests}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)] flex items-center gap-1">
                  <Cpu className="w-3 h-3" /> Runtime
                </div>
                <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-1">
                  {selectedSubmission.executionTimeMs} ms
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                <div className="text-[var(--text-muted)] flex items-center gap-1">
                  <HardDrive className="w-3 h-3" /> Memory
                </div>
                <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-1">
                  {selectedSubmission.memoryUsedMb} MB
                </div>
              </div>
            </div>

            {/* Compilation / Runtime Error Log if any */}
            {(selectedSubmission.compilerMessage || selectedSubmission.runtimeError) && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 space-y-1">
                <p className="font-bold text-rose-600 dark:text-rose-400">
                  {selectedSubmission.compilerMessage ? 'Compilation Output' : 'Runtime Error'}
                </p>
                <pre className="font-mono text-[11px] text-rose-700 dark:text-rose-300 whitespace-pre-wrap overflow-x-auto">
                  {selectedSubmission.compilerMessage || selectedSubmission.runtimeError}
                </pre>
              </div>
            )}

            {/* Submitted Source Code */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-[11px] text-[var(--text-muted)]">
                  Submitted Source Code ({selectedSubmission.language})
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  Submitted {formatDate(selectedSubmission.submittedAt)}
                </span>
              </div>
              <pre className="p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] font-mono text-xs text-[var(--text-primary)] overflow-x-auto max-h-64">
                {selectedSubmission.code}
              </pre>
            </div>

            {/* Evaluation History Banner if previously graded */}
            {selectedSubmission.evaluatedAt && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Last evaluated by <strong>{selectedSubmission.evaluatedBy || 'Instructor'}</strong> on{' '}
                  {formatDate(selectedSubmission.evaluatedAt)}
                </span>
                <span className="font-mono font-bold">
                  {selectedSubmission.manualMarks ?? selectedSubmission.score}/{selectedSubmission.maxScore}
                </span>
              </div>
            )}

            {/* Manual Marks & Feedback Form */}
            <form
              onSubmit={handleSaveEvaluation}
              className="p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] space-y-3"
            >
              <p className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4" />
                Manual Marks & Instructor Feedback
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label={`Marks (0 - ${selectedSubmission.maxScore})`}
                  type="number"
                  min={0}
                  max={selectedSubmission.maxScore}
                  value={manualMarks}
                  onChange={(e) => setManualMarks(Number(e.target.value))}
                  required
                />
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Evaluation Feedback
                  </label>
                  <input
                    type="text"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Comment on time complexity, edge cases, or partial credit..."
                    className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)]"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedSubmission(null)}>
                  Close
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={savingEval}>
                  Save Evaluation
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
