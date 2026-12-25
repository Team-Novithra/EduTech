import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Cpu,
  Play,
  RotateCcw,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { executionService, CodeExecutionResponse } from '@/services/executionService';
import { studentService, StudentAssignment } from '@/services/studentService';
import { Submission } from '@/types';
import { formatDate } from '@/lib/utils';
import { useThemeStore } from '@/stores/useThemeStore';

export const StudentSubmissionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    studentService.getSubmissions().then((list) => {
      if (!isActive) return;
      setSubmissions(list);
      setSubmission(list.find((s) => s.id === id) || null);
    }).catch((loadError: unknown) => {
      if (isActive) setError(loadError instanceof Error ? loadError.message : 'Unable to load this submission.');
    });
    return () => {
      isActive = false;
    };
  }, [id]);

  const problemSubmissions = useMemo(() => {
    const latestByQuestion = new Map<string, Submission>();
    submissions.forEach((item) => {
      if (!latestByQuestion.has(item.questionId)) {
        latestByQuestion.set(item.questionId, item);
      }
    });
    return Array.from(latestByQuestion.values());
  }, [submissions]);
  const problemIndex = problemSubmissions.findIndex((item) => item.questionId === submission?.questionId);

  const navigateToProblem = (index: number) => {
    const target = problemSubmissions[index];
    if (target) navigate(`/student/submissions/${target.id}`);
  };

  if (error) return <div role="alert" className="p-8 text-center text-red-600 dark:text-red-400">{error}</div>;
  if (!submission) return <div className="p-8 text-center text-[var(--text-muted)]">Submission not found.</div>;

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/student/submissions')}>
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Back to Submissions
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              aria-label="Previous submitted problem"
              disabled={problemIndex <= 0}
              onClick={() => navigateToProblem(problemIndex - 1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <select
              aria-label="Select submitted problem"
              value={submission.questionId}
              onChange={(event) => {
                const index = problemSubmissions.findIndex((item) => item.questionId === event.target.value);
                navigateToProblem(index);
              }}
              className="max-w-[240px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)]"
            >
              {problemSubmissions.map((item) => (
                <option key={item.questionId} value={item.questionId}>{item.questionTitle}</option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              aria-label="Next submitted problem"
              disabled={problemIndex < 0 || problemIndex >= problemSubmissions.length - 1}
              onClick={() => navigateToProblem(problemIndex + 1)}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          {submission.assessmentId && (
          <Link to={`/student/assessments/${submission.assessmentId}/question/${submission.questionId}`}>
            <Button variant="primary" size="sm">
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Retry in IDE
            </Button>
          </Link>
          )}
        </div>
      </div>

      {/* Submission Overview Card */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-default)]">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant={submission.status === 'ACCEPTED' ? 'success' : 'danger'} size="md">
                {submission.status}
              </Badge>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">{submission.questionTitle}</h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Submitted {formatDate(submission.createdAt)}</p>
          </div>

          <div className="text-right">
            <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {submission.score} / {submission.totalPoints} PTS
            </span>
          </div>
        </div>

        {/* Telemetry Metrics */}
        <div className="grid grid-cols-3 gap-4 pt-2 text-xs">
          <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-xl border border-[var(--border-default)] space-y-1">
            <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Test Cases:
            </span>
            <p className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {submission.testsPassed} / {submission.totalTests} Passed
            </p>
          </div>

          <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-xl border border-[var(--border-default)] space-y-1">
            <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[var(--text-muted)]" /> Runtime:
            </span>
            <p className="font-mono text-sm font-bold text-[var(--text-primary)]">{submission.runtimeMs} ms</p>
          </div>

          <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-xl border border-[var(--border-default)] space-y-1">
            <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-purple-600 dark:text-purple-400" /> Memory:
            </span>
            <p className="font-mono text-sm font-bold text-[var(--text-primary)]">{submission.memoryMB} MB</p>
          </div>
        </div>
      </Card>

      {/* Code Viewer */}
      <Card className="p-0 overflow-hidden">
        <div className="p-4 bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] flex items-center justify-between">
          <CardTitle className="text-xs font-mono text-[var(--text-primary)]">
            Source Code ({submission.language})
          </CardTitle>
        </div>
        <pre className="p-5 bg-[var(--bg-surface)] font-mono text-xs text-[var(--text-primary)] overflow-x-auto leading-relaxed border-none">
          {submission.code}
        </pre>
      </Card>
    </div>
  );
};

type AssignmentProgress = 'pending' | 'submitted' | 'completed' | 'overdue';
type AssignmentFilter = 'all' | AssignmentProgress;

function getAssignmentProgress(assignment: StudentAssignment): AssignmentProgress {
  const submission = assignment.studentSubmission;
  if (submission?.status === 'GRADED') return 'completed';
  const dueTime = new Date(assignment.dueDate).getTime();
  const isPastDue = Number.isFinite(dueTime) && dueTime < Date.now();
  if (isPastDue && (!submission || submission.status === 'LATE')) return 'overdue';
  if (submission) return 'submitted';
  return 'pending';
}

function assignmentStatusLabel(progress: AssignmentProgress): string {
  return progress.charAt(0).toUpperCase() + progress.slice(1);
}

function assignmentStarter(language: string): string {
  if (language === 'python') return '# Implement the solution function described in the instructions.\n';
  if (language === 'cpp') return '// Implement the solution function described in the instructions.\n';
  if (language === 'java') return '// Implement the solution method described in the instructions.\n';
  return '// Implement the solution function described in the instructions.\n';
}

export const StudentAssignmentsPage: React.FC = () => {
  const { theme } = useThemeStore();
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<AssignmentFilter>('all');
  const [content, setContent] = useState('');
  const [language, setLanguage] = useState('');
  const [testInput, setTestInput] = useState('');
  const [expectedOutput, setExpectedOutput] = useState('');
  const [runResult, setRunResult] = useState<CodeExecutionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedAssignmentId = searchParams.get('assignmentId');
  const selectedAssignment = assignments.find((assignment) => assignment.id === selectedId);

  const progressCounts = useMemo(() => ({
    all: assignments.length,
    pending: assignments.filter((assignment) => getAssignmentProgress(assignment) === 'pending').length,
    submitted: assignments.filter((assignment) => getAssignmentProgress(assignment) === 'submitted').length,
    completed: assignments.filter((assignment) => getAssignmentProgress(assignment) === 'completed').length,
    overdue: assignments.filter((assignment) => getAssignmentProgress(assignment) === 'overdue').length,
  }), [assignments]);
  const visibleAssignments = useMemo(
    () => assignments.filter((assignment) =>
      filter === 'all' || getAssignmentProgress(assignment) === filter
    ),
    [assignments, filter]
  );

  useEffect(() => {
    let active = true;
    studentService.getAssignments().then((items) => {
      if (active) setAssignments(items);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load assignments.');
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (requestedAssignmentId && assignments.some((assignment) => assignment.id === requestedAssignmentId)) {
      setSelectedId(requestedAssignmentId);
    }
  }, [assignments, requestedAssignmentId]);

  useEffect(() => {
    if (!selectedAssignment) return;
    const submission = selectedAssignment.studentSubmission;
    const allowedLanguages = selectedAssignment.allowedLanguages;
    const submissionLanguage = submission?.language;
    const initialLanguage = submissionLanguage && allowedLanguages.includes(submissionLanguage)
      ? submissionLanguage
      : allowedLanguages[0] || 'javascript';
    setLanguage(initialLanguage);
    setContent(submission?.content || assignmentStarter(initialLanguage));
    setRunResult(null);
    setError(null);
    document.getElementById('selected-assignment')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }, [selectedAssignment?.id]);

  const toggleAssignment = (assignment: StudentAssignment) => {
    const nextSelectedId = selectedId === assignment.id ? null : assignment.id;
    setSelectedId(nextSelectedId);
    setSearchParams(nextSelectedId ? { assignmentId: nextSelectedId } : {}, { replace: true });
    setError(null);
  };

  const runSelfTest = async () => {
    if (!content.trim()) {
      setError('Write a solution before running it.');
      return;
    }
    if (!expectedOutput.trim()) {
      setError('Enter an expected output for the self-test.');
      return;
    }

    setIsRunning(true);
    setRunResult(null);
    setError(null);
    try {
      const result = await executionService.executeCode({
        code: content,
        language,
        testCases: [{
          id: 'assignment-self-test',
          input: testInput,
          expectedOutput,
          isHidden: false,
        }],
      });
      setRunResult(result);
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : 'Unable to run this solution.');
    } finally {
      setIsRunning(false);
    }
  };

  const submitAssignment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedAssignment || !content.trim()) return;
    setIsSaving(true);
    setError(null);
    try {
      const submission = await studentService.submitAssignment(selectedAssignment.id, content, language);
      setAssignments((current) => current.map((assignment) =>
        assignment.id === selectedAssignment.id ? { ...assignment, studentSubmission: submission } : assignment
      ));
      setSelectedId(null);
      setRunResult(null);
      setSearchParams({}, { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to submit assignment.');
    } finally {
      setIsSaving(false);
    }
  };

  const statusStyles: Record<AssignmentProgress, string> = {
    pending: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    submitted: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
    completed: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    overdue: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  };
  const filters: AssignmentFilter[] = ['all', 'pending', 'submitted', 'completed', 'overdue'];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Assignments</h2>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          Review your coding assignments, work in the editor, and check instructor feedback.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {isLoading && <p role="status" className="text-sm text-[var(--text-secondary)]">Loading your assignments…</p>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter assignments">
        {filters.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
              filter === value
                ? 'bg-blue-600 text-white'
                : 'border border-[var(--border-default)] text-[var(--text-secondary)]'
            }`}
          >
            {value === 'all' ? 'All' : assignmentStatusLabel(value)} ({progressCounts[value]})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleAssignments.map((assignment) => {
          const progress = getAssignmentProgress(assignment);
          return (
            <Card
              key={assignment.id}
              id={`assignment-${assignment.id}`}
              className={`flex flex-col justify-between space-y-4 p-5 ${requestedAssignmentId === assignment.id ? 'ring-2 ring-blue-500' : ''}`}
              hoverable
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[progress]}`}>
                    {assignmentStatusLabel(progress)}
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {assignment.totalPoints} marks
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{assignment.title}</h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-3">{assignment.description}</p>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">Batch: {assignment.batchName}</p>
              </div>
              <div className="space-y-2 border-t border-[var(--border-default)] pt-3 text-xs">
                <p className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]"><CalendarDays size={13} /> Due</span>
                  <span className="font-medium text-[var(--text-primary)]">{formatDate(assignment.dueDate)}</span>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Languages</span>
                  <span className="text-right text-[var(--text-primary)]">
                    {assignment.allowedLanguages.join(', ') || 'Not configured'}
                  </span>
                </p>
                {assignment.studentSubmission?.grade !== undefined && (
                  <p className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Result</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {assignment.studentSubmission.grade}/{assignment.studentSubmission.maxGrade}
                    </span>
                  </p>
                )}
              </div>
              <Button variant="outline" size="sm" className="w-full" onClick={() => toggleAssignment(assignment)}>
                {selectedId === assignment.id
                  ? 'Close Assignment'
                  : assignment.studentSubmission ? 'View Submission & Feedback' : 'Open Assignment & Code'}
              </Button>
            </Card>
          );
        })}
        {!isLoading && !visibleAssignments.length && !error && (
          <p className="text-sm text-[var(--text-secondary)]">
            {assignments.length ? `No ${filter === 'all' ? '' : `${filter} `}assignments.` : 'No assignments are assigned to your batches.'}
          </p>
        )}
      </div>

      {selectedAssignment && (
        <Card id="selected-assignment" className="space-y-5 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-4">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">{selectedAssignment.title}</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {selectedAssignment.batchName} · Due {formatDate(selectedAssignment.dueDate)}
              </p>
            </div>
            <Badge
              variant={getAssignmentProgress(selectedAssignment) === 'completed'
                ? 'success'
                : getAssignmentProgress(selectedAssignment) === 'overdue' ? 'danger' : 'primary'}
              size="sm"
            >
              {assignmentStatusLabel(getAssignmentProgress(selectedAssignment))}
            </Badge>
          </div>
          <section className="space-y-3">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Description & Instructions</h4>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--text-secondary)]">
                {selectedAssignment.description || 'No additional instructions provided.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
              <span className="font-semibold text-[var(--text-primary)]">Maximum marks: {selectedAssignment.totalPoints}</span>
              <span className="text-[var(--text-secondary)]">Allowed languages: {selectedAssignment.allowedLanguages.join(', ') || 'Not configured'}</span>
            </div>
            {selectedAssignment.attachments?.length ? (
              <div className="flex flex-wrap gap-2">
                {selectedAssignment.attachments.map((attachment) => (
                  <a
                    key={`${attachment.name}-${attachment.url}`}
                    href={attachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {attachment.name}
                  </a>
                ))}
              </div>
            ) : null}
          </section>

          {selectedAssignment.studentSubmission ? (
            <section className="space-y-4 border-t border-[var(--border-default)] pt-4">
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <p><span className="text-[var(--text-muted)]">Submitted:</span> <span className="text-[var(--text-primary)]">{formatDate(selectedAssignment.studentSubmission.submittedAt)}</span></p>
                <p><span className="text-[var(--text-muted)]">Status:</span> <span className="font-semibold text-[var(--text-primary)]">{selectedAssignment.studentSubmission.status}</span></p>
                <p><span className="text-[var(--text-muted)]">Language:</span> <span className="text-[var(--text-primary)]">{selectedAssignment.studentSubmission.language || 'Not recorded'}</span></p>
                {selectedAssignment.studentSubmission.grade !== undefined && (
                  <p><span className="text-[var(--text-muted)]">Evaluation:</span> <span className="font-semibold text-[var(--text-primary)]">{selectedAssignment.studentSubmission.grade}/{selectedAssignment.studentSubmission.maxGrade}</span></p>
                )}
              </div>
              {selectedAssignment.studentSubmission.feedback && (
                <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                  <h4 className="text-xs font-semibold text-[var(--text-primary)]">Instructor Feedback</h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{selectedAssignment.studentSubmission.feedback}</p>
                </div>
              )}
              <div className="overflow-hidden rounded-lg border border-[var(--border-default)]">
                <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">
                  Submitted solution {selectedAssignment.studentSubmission.language && `(${selectedAssignment.studentSubmission.language})`}
                </div>
                <Editor
                  height="300px"
                  language={selectedAssignment.studentSubmission.language || 'plaintext'}
                  theme={theme === 'dark' ? 'vs-dark' : 'light'}
                  value={selectedAssignment.studentSubmission.content}
                  options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, lineNumbers: 'on', scrollBeyondLastLine: false }}
                />
              </div>
            </section>
          ) : selectedAssignment.status !== 'ACTIVE' ? (
            <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
              This assignment is closed and is no longer accepting submissions.
            </p>
          ) : (
            <form onSubmit={submitAssignment} className="space-y-4 border-t border-[var(--border-default)] pt-4">
              {getAssignmentProgress(selectedAssignment) === 'overdue' && (
                <p className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                  This assignment is overdue. You may still submit while it remains active; it will be marked late.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Code2 size={14} />
                  Programming language
                  <select
                    value={language}
                    onChange={(event) => setLanguage(event.target.value)}
                    className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-2 py-1.5 text-[var(--text-primary)]"
                    required
                  >
                    {selectedAssignment.allowedLanguages.map((allowedLanguage) => (
                      <option key={allowedLanguage} value={allowedLanguage}>{allowedLanguage}</option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={runSelfTest} isLoading={isRunning} disabled={isSaving}>
                    <Play className="mr-1 h-3.5 w-3.5" />
                    Run self-test
                  </Button>
                  <Button type="submit" variant="primary" size="sm" isLoading={isSaving} disabled={!content.trim() || !language || isRunning}>
                    <Send className="mr-1 h-3.5 w-3.5" />
                    Submit solution
                  </Button>
                </div>
              </div>
              {selectedAssignment.allowedLanguages.length === 0 && (
                <p role="alert" className="text-xs text-rose-600">No supported programming languages are configured for this assignment.</p>
              )}
              <p className="text-[11px] text-[var(--text-muted)]">
                Run self-test calls a function named <code>solution</code> with the arguments below. It checks your own sample only; official evaluation is performed by your instructor.
              </p>
              <div className="overflow-hidden rounded-lg border border-[var(--border-default)]">
                <Editor
                  height="360px"
                  language={language === 'cpp' ? 'cpp' : language || 'javascript'}
                  theme={theme === 'dark' ? 'vs-dark' : 'light'}
                  value={content}
                  onChange={(value) => setContent(value || '')}
                  options={{ minimap: { enabled: false }, fontSize: 13, lineNumbers: 'on', scrollBeyondLastLine: false }}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <span>Test arguments <span className="text-[var(--text-muted)]">(e.g. <code>values = [2,3], target = 5</code>)</span></span>
                  <textarea
                    value={testInput}
                    onChange={(event) => setTestInput(event.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <span>Expected output</span>
                  <textarea
                    value={expectedOutput}
                    onChange={(event) => setExpectedOutput(event.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>
              {runResult && (
                <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={runResult.status === 'ACCEPTED' ? 'success' : 'danger'} size="sm">{runResult.status}</Badge>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {runResult.passedTests}/{runResult.totalTests} self-test passed
                    </span>
                  </div>
                  {runResult.testCaseResults.map((test) => (
                    <div key={test.testCaseId} className="mt-2 text-xs">
                      {test.actualOutput !== undefined && <p className="text-[var(--text-secondary)]">Output: <code>{test.actualOutput}</code></p>}
                      {test.errorMessage && <pre className="mt-1 whitespace-pre-wrap text-rose-600 dark:text-rose-400">{test.errorMessage}</pre>}
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}
        </Card>
      )}
    </div>
  );
};
