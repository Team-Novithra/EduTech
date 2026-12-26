import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';
import { Assignment, AssignmentSubmission, Submission } from '@/types';

export const InstructorEvaluationsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [assignmentSubs, setAssignmentSubs] = useState<AssignmentSubmission[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [codeSubs, setCodeSubs] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeEvalId, setActiveEvalId] = useState<string | null>(null);
  const [grade, setGrade] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const loadQueue = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [asgRes, codeRes] = await Promise.all([
        instructorService.getScopedAssignments(user),
        instructorService.getScopedSubmissions(user),
      ]);
      setAssignments(asgRes.assignments);
      setAssignmentSubs(asgRes.submissions);
      setCodeSubs(codeRes.submissions);
    } catch (err: any) {
      setError(err?.message || 'Unable to load evaluation queue.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const assignmentMap = new Map(assignments.map((a) => [a.id, a]));
  const pendingAssignments = assignmentSubs.filter((s) => s.status !== 'GRADED');
  const gradedAssignments = assignmentSubs.filter((s) => s.status === 'GRADED');
  const reviewedCodeSubs = codeSubs.filter((s) => Boolean(s.evaluatedAt));
  const pendingCodeSubs = codeSubs.filter((s) => !s.evaluatedAt && s.status !== 'ACCEPTED');

  const handleGradeAssignment = async (e: React.FormEvent, sub: AssignmentSubmission) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await instructorService.evaluateAssignmentSubmission(
        user,
        sub.id,
        Math.min(Math.max(0, Number(grade) || 0), sub.maxGrade),
        feedback
      );
      setActiveEvalId(null);
      await loadQueue();
    } catch (err: any) {
      setError(err?.message || 'Unable to save assignment evaluation.');
    } finally {
      setSaving(false);
    }
  };

  const handleGradeCode = async (e: React.FormEvent, sub: Submission) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await instructorService.evaluateCodeSubmission(
        user,
        sub.id,
        Math.min(Math.max(0, Number(grade) || 0), sub.maxScore),
        feedback
      );
      setActiveEvalId(null);
      await loadQueue();
    } catch (err: any) {
      setError(err?.message || 'Unable to save code evaluation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Evaluation & Grading Queue
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Grade pending assignment turn-ins, review non-accepted code submissions, and audit evaluation history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/instructor/submissions">
            <Button variant="outline" size="sm">
              Full Code Inspector
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
          <Button variant="ghost" size="icon" onClick={loadQueue} title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant={tab === 'pending' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('pending')}
        >
          Pending Queue ({pendingAssignments.length + pendingCodeSubs.length})
        </Button>
        <Button
          variant={tab === 'history' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('history')}
        >
          Evaluation History ({gradedAssignments.length + reviewedCodeSubs.length})
        </Button>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
          <Button variant="primary" size="sm" onClick={loadQueue}>
            Retry
          </Button>
        </Card>
      ) : tab === 'pending' ? (
        pendingAssignments.length === 0 && pendingCodeSubs.length === 0 ? (
          <Card className="p-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">All evaluations are caught up!</p>
            <p className="text-xs text-[var(--text-secondary)]">
              No ungraded assignments or flagged code submissions remain across your assigned batches.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {pendingAssignments.map((sub) => {
              const asg = assignmentMap.get(sub.assignmentId);
              const isOpen = activeEvalId === sub.id;
              return (
                <Card key={sub.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                        <FileText className="w-4 h-4 text-[var(--text-secondary)]" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {sub.studentName} — {asg?.title || 'Assignment'}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {asg?.batchName || 'Assigned Batch'} · Submitted {formatDate(sub.submittedAt)}
                        </p>
                      </div>
                    </div>
                    <Badge variant="warning" size="sm">
                      {sub.status}
                    </Badge>
                  </div>

                  <pre className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] whitespace-pre-wrap">
                    {sub.content || 'No content provided.'}
                  </pre>

                  {isOpen ? (
                    <form
                      onSubmit={(e) => handleGradeAssignment(e, sub)}
                      className="p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Input
                          label={`Grade (0 - ${sub.maxGrade})`}
                          type="number"
                          min={0}
                          max={sub.maxGrade}
                          value={grade}
                          onChange={(e) => setGrade(Number(e.target.value))}
                          required
                        />
                        <div className="sm:col-span-2">
                          <Input
                            label="Feedback"
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            placeholder="Rubric feedback for student..."
                            required
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setActiveEvalId(null)}>
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                          Save Grade
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setActiveEvalId(sub.id);
                          setGrade(sub.maxGrade);
                          setFeedback('');
                        }}
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Grade Assignment
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}

            {pendingCodeSubs.map((sub) => {
              const isOpen = activeEvalId === sub.id;
              return (
                <Card key={sub.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                        <Code2 className="w-4 h-4 text-[var(--text-secondary)]" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {sub.studentName} — {sub.questionTitle}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {sub.language.toUpperCase()} · {sub.passedTests}/{sub.totalTests} tests · Current score:{' '}
                          {sub.score}/{sub.maxScore}
                        </p>
                      </div>
                    </div>
                    <Badge variant="danger" size="sm">
                      {sub.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>

                  {isOpen ? (
                    <form
                      onSubmit={(e) => handleGradeCode(e, sub)}
                      className="p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Input
                          label={`Manual Marks (0 - ${sub.maxScore})`}
                          type="number"
                          min={0}
                          max={sub.maxScore}
                          value={grade}
                          onChange={(e) => setGrade(Number(e.target.value))}
                          required
                        />
                        <div className="sm:col-span-2">
                          <Input
                            label="Evaluator Feedback"
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            placeholder="Partial credit / debugging note..."
                            required
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setActiveEvalId(null)}>
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                          Save Marks
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveEvalId(sub.id);
                          setGrade(sub.score);
                          setFeedback('');
                        }}
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        Award Partial Marks
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {gradedAssignments.length === 0 && reviewedCodeSubs.length === 0 ? (
            <Card className="p-10 text-center text-xs text-[var(--text-secondary)]">
              No completed evaluations in history yet.
            </Card>
          ) : (
            <>
              {gradedAssignments.map((sub) => (
                <Card key={sub.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {sub.studentName} — {assignmentMap.get(sub.assignmentId)?.title || 'Assignment'}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Feedback: {sub.feedback || 'Evaluated'}
                    </p>
                  </div>
                  <Badge variant="success" size="sm" className="font-mono">
                    {sub.grade}/{sub.maxGrade} PTS
                  </Badge>
                </Card>
              ))}

              {reviewedCodeSubs.map((sub) => (
                <Card key={sub.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {sub.studentName} — {sub.questionTitle}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Reviewed by {sub.evaluatedBy || 'Instructor'} · {sub.evaluatorFeedback}
                    </p>
                  </div>
                  <Badge variant="primary" size="sm" className="font-mono">
                    {sub.manualMarks ?? sub.score}/{sub.maxScore} PTS
                  </Badge>
                </Card>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};
