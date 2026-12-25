import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Clock3, Play, Shield } from 'lucide-react';
import {
  studentService,
  StudentAssessment,
  StudentExecutionLog,
  StudentSubmission,
} from '@/services/studentService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import { getAssessmentDeadline, getAssessmentTimerStorageKey } from '@/lib/studentAssessmentProgress';

type AssessmentFilter = 'all' | 'ongoing' | 'upcoming' | 'completed' | 'expired';

function isAssessmentComplete(assessment: StudentAssessment): boolean {
  return assessment.status === 'COMPLETED' || assessment.studentProgress === 'COMPLETED';
}

function isAssessmentExpired(assessment: StudentAssessment, timedOut: boolean): boolean {
  return assessment.status === 'EXPIRED' || timedOut;
}

function assessmentFilterMatch(
  assessment: StudentAssessment,
  filter: AssessmentFilter,
  timedOut: boolean
): boolean {
  switch (filter) {
    case 'ongoing':
      return assessment.status === 'IN_PROGRESS' && !isAssessmentComplete(assessment) && !timedOut;
    case 'upcoming':
      return assessment.status === 'UPCOMING';
    case 'completed':
      return isAssessmentComplete(assessment);
    case 'expired':
      return !isAssessmentComplete(assessment) && isAssessmentExpired(assessment, timedOut);
    default:
      return true;
  }
}

export const StudentAssessmentsPage: React.FC = () => {
  const [assessments, setAssessments] = useState<StudentAssessment[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [timedOutIds, setTimedOutIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<AssessmentFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const requestedAssessmentId = searchParams.get('assessmentId');

  useEffect(() => {
    let active = true;
    Promise.all([studentService.getAssessments(), studentService.getProfile()])
      .then(([result, profile]) => {
        if (!active) return;
        const timedOut = new Set<string>();
        try {
          result.forEach((assessment) => {
            if (assessment.status !== 'IN_PROGRESS' || isAssessmentComplete(assessment)) return;
            const startedAt = Number(localStorage.getItem(
              getAssessmentTimerStorageKey(profile.id, assessment.id)
            ));
            if (!Number.isFinite(startedAt) || startedAt <= 0) return;
            if (getAssessmentDeadline(startedAt, assessment.durationMinutes, assessment.endTime) <= Date.now()) {
              timedOut.add(assessment.id);
            }
          });
        } catch (storageError) {
          setError(storageError instanceof Error ? storageError.message : 'Unable to restore assessment progress.');
        }
        setAssessments(result);
        setTimedOutIds(timedOut);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load assessments.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isLoading || !requestedAssessmentId || !assessments.some((assessment) => assessment.id === requestedAssessmentId)) {
      return;
    }
    setExpandedId(requestedAssessmentId);
    document.getElementById(`assessment-${requestedAssessmentId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [assessments, isLoading, requestedAssessmentId]);

  const counts = useMemo(() => {
    const countFor = (value: AssessmentFilter) =>
      assessments.filter((assessment) =>
        assessmentFilterMatch(assessment, value, timedOutIds.has(assessment.id))
      ).length;
    return {
      all: assessments.length,
      ongoing: countFor('ongoing'),
      upcoming: countFor('upcoming'),
      completed: countFor('completed'),
      expired: countFor('expired'),
    };
  }, [assessments, timedOutIds]);

  const visibleAssessments = assessments.filter((assessment) =>
    assessmentFilterMatch(assessment, filter, timedOutIds.has(assessment.id))
  );
  const filters: AssessmentFilter[] = ['all', 'ongoing', 'upcoming', 'completed', 'expired'];
  const filterLabels: Record<AssessmentFilter, string> = {
    all: 'All',
    ongoing: 'Ongoing',
    upcoming: 'Upcoming',
    completed: 'Completed',
    expired: 'Expired',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Assessments</h2>
        <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
          Review assessment instructions, continue active work, and check your results.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {isLoading && <p role="status" className="text-sm text-[var(--text-secondary)]">Loading your assessments...</p>}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter assessments">
        {filters.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              filter === value
                ? 'bg-blue-600 text-white'
                : 'border border-[var(--border-default)] text-[var(--text-secondary)]'
            }`}
          >
            {filterLabels[value]} ({counts[value]})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visibleAssessments.map((assessment) => {
          const timedOut = timedOutIds.has(assessment.id);
          const completed = isAssessmentComplete(assessment);
          const expired = isAssessmentExpired(assessment, timedOut);
          const isExpanded = expandedId === assessment.id;
          const nextQuestionId = assessment.questionIds.find((questionId) =>
            !assessment.submittedQuestionIds.includes(questionId)
          ) || assessment.questionIds[0];
          const badgeLabel = completed ? 'COMPLETED' : timedOut ? 'TIME EXPIRED' : assessment.status;
          const badgeVariant = completed
            ? 'success'
            : timedOut || assessment.status === 'EXPIRED'
              ? 'danger'
              : assessment.status === 'IN_PROGRESS'
                ? 'primary'
                : 'default';
          const proctoring = assessment.settings.proctoring;
          const proctoringFeatures = [
            proctoring.enableWebcam ? 'Webcam' : null,
            proctoring.fullscreenRequired ? 'Fullscreen required' : null,
            proctoring.tabSwitchLimit > 0 ? `${proctoring.tabSwitchLimit} tab switches allowed` : null,
            proctoring.blockCopyPaste ? 'Copy/paste blocked' : null,
            proctoring.trackAudio ? 'Audio monitoring' : null,
          ].filter(Boolean);

          return (
            <Card
              key={assessment.id}
              id={`assessment-${assessment.id}`}
              className={`flex flex-col gap-4 p-5 ${requestedAssessmentId === assessment.id ? 'ring-2 ring-blue-500' : ''}`}
              hoverable
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={badgeVariant} size="sm">{badgeLabel}</Badge>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {assessment.totalPoints} marks
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{assessment.title}</h3>
                  <p className="mt-1 whitespace-pre-line text-xs text-[var(--text-secondary)] line-clamp-3">
                    {assessment.description || 'No description provided.'}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-default)] pt-3 text-xs">
                <p className="flex justify-between gap-3">
                  <span className="text-[var(--text-muted)]">Duration</span>
                  <span className="font-medium text-[var(--text-primary)]">{assessment.durationMinutes} minutes</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[var(--text-muted)]">Coding problems</span>
                  <span className="font-medium text-[var(--text-primary)]">{assessment.questionsCount}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[var(--text-muted)]">Submitted</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {assessment.submittedQuestionIds.length}/{assessment.questionsCount} problems
                  </span>
                </p>
                {assessment.studentProgress !== 'NOT_STARTED' && (
                  <p className="flex justify-between gap-3">
                    <span className="text-[var(--text-muted)]">Marks so far</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {assessment.studentScore}/{assessment.totalPoints}
                    </span>
                  </p>
                )}
                <p className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <CalendarDays size={13} /> Opens
                  </span>
                  <span className="text-right font-medium text-[var(--text-primary)]">
                    {formatDate(assessment.startTime)}
                  </span>
                </p>
                <p className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <Clock3 size={13} /> Closes
                  </span>
                  <span className="text-right font-medium text-[var(--text-primary)]">
                    {formatDate(assessment.endTime)}
                  </span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-[var(--text-muted)]">Proctoring</span>
                  <span className="inline-flex items-center gap-1 text-right font-medium text-[var(--text-primary)]">
                    <Shield size={13} />
                    {proctoringFeatures.length ? proctoringFeatures.join(', ') : 'Standard'}
                  </span>
                </p>
              </div>

              {isExpanded && (
                <div className="space-y-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                  {!assessment.questionsCount && (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      No coding problems are configured for this assessment yet.
                    </p>
                  )}
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">Assessment instructions</h4>
                    <p className="mt-1 whitespace-pre-line text-xs leading-5 text-[var(--text-secondary)]">
                      {assessment.description || 'No additional instructions provided.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                    <span>{assessment.settings.allowedLanguages.length
                      ? `Languages: ${assessment.settings.allowedLanguages.join(', ')}`
                      : 'Use the language options available in the coding workspace.'}</span>
                    <span>{assessment.settings.negativeMarking
                      ? `Negative marking: ${assessment.settings.negativeMarkValue ?? 0} per incorrect answer`
                      : 'No negative marking'}</span>
                    {assessment.settings.proctoring.tabSwitchLimit > 0 && (
                      <span>Tab switch limit: {assessment.settings.proctoring.tabSwitchLimit}</span>
                    )}
                  </div>
                  {completed && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 size={14} />
                      Result: {assessment.studentScore}/{assessment.totalPoints} marks
                    </p>
                  )}
                  {expired && !completed && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">
                      This assessment can no longer be continued. Submitted answers and marks are shown above.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-auto flex gap-2 pt-1">
                {assessment.status === 'IN_PROGRESS' && !completed && !expired && nextQuestionId ? (
                  <Link
                    to={`/student/assessments/${assessment.id}/question/${nextQuestionId}`}
                    className="flex-1"
                  >
                    <Button variant="primary" size="sm" className="w-full">
                      <Play className="mr-1.5 h-3.5 w-3.5" />
                      {assessment.studentProgress === 'IN_PROGRESS' ? 'Continue Assessment' : 'Start Assessment'}
                    </Button>
                  </Link>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => setExpandedId(isExpanded ? null : assessment.id)}
                  >
                    {isExpanded ? 'Hide Details' : completed ? 'View Results' : expired ? 'View Status' : 'Not Yet Available'}
                  </Button>
                )}
                {!completed && !expired && assessment.status === 'IN_PROGRESS' && nextQuestionId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setExpandedId(isExpanded ? null : assessment.id)}
                    aria-label={`${isExpanded ? 'Hide' : 'View'} instructions for ${assessment.title}`}
                  >
                    {isExpanded ? 'Hide' : 'Details'}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
        {!isLoading && !error && !visibleAssessments.length && (
          <p className="text-sm text-[var(--text-secondary)]">
            {assessments.length
              ? `No ${filter} assessments.`
              : 'No assessments are assigned to your batches.'}
          </p>
        )}
      </div>
    </div>
  );
};

export const StudentSubmissionsPage: React.FC = () => {
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [executionLogs, setExecutionLogs] = useState<StudentExecutionLog[]>([]);
  const [activeTab, setActiveTab] = useState<'submissions' | 'executions'>('submissions');
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [executionError, setExecutionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadSubmissions = async () => {
      try {
        const result = await studentService.getSubmissions();
        if (active) {
          setSubmissions(result);
          setSubmissionError(null);
        }
      } catch (loadError) {
        if (active) {
          setSubmissionError(loadError instanceof Error ? loadError.message : 'Unable to load submissions.');
        }
      }
    };
    const loadExecutionLogs = async () => {
      try {
        const result = await studentService.getExecutionLogs();
        if (active) {
          setExecutionLogs(result);
          setExecutionError(null);
        }
      } catch (loadError) {
        if (active) {
          setExecutionError(loadError instanceof Error ? loadError.message : 'Unable to load execution logs.');
        }
      }
    };
    const refresh = () => {
      void loadSubmissions();
      void loadExecutionLogs();
    };

    refresh();
    window.addEventListener('focus', refresh);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">My Code History</h2>
        <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
          Submitted solutions and code runs are recorded separately.
        </p>
      </div>

      <div className="flex gap-2" role="tablist" aria-label="Code history">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'submissions'}
          onClick={() => setActiveTab('submissions')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${activeTab === 'submissions' ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]' : 'bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)]'}`}
        >
          My Submissions ({submissions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'executions'}
          onClick={() => setActiveTab('executions')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${activeTab === 'executions' ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]' : 'bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)]'}`}
        >
          Execution Log ({executionLogs.length})
        </button>
      </div>

      {activeTab === 'submissions' && submissionError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{submissionError}</p>}
      {activeTab === 'executions' && executionError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{executionError}</p>}
      <div className="overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)]">
        <div className="overflow-x-auto">
          {activeTab === 'submissions' ? (
            <table className="w-full text-left text-xs text-[var(--text-secondary)]">
              <thead className="border-b border-[var(--border-default)] bg-[var(--bg-surface-secondary)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Problem Title</th>
                  <th className="px-4 py-3 font-semibold">Attempt</th>
                  <th className="px-4 py-3 font-semibold">Submitted</th>
                  <th className="px-4 py-3 font-semibold">Language</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Tests Passed</th>
                  <th className="px-4 py-3 font-semibold">Runtime</th>
                  <th className="px-4 py-3 font-semibold">Score</th>
                  <th className="px-4 py-3 text-right font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {submissions.map((submission) => (
                  <tr key={submission.id} className="transition hover:bg-[var(--bg-surface-hover)]">
                    <td className="px-4 py-3.5 font-semibold text-[var(--text-primary)]">{submission.questionTitle}</td>
                    <td className="px-4 py-3.5 font-mono text-[var(--text-secondary)]">#{submission.attemptNumber}</td>
                    <td className="px-4 py-3.5 text-[var(--text-secondary)]">{new Date(submission.submittedAt).toLocaleString()}</td>
                    <td className="px-4 py-3.5 font-mono text-[var(--text-primary)]">{submission.language}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={submission.status === 'ACCEPTED' ? 'success' : 'danger'} size="sm">
                        {submission.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[var(--text-primary)]">
                      {submission.testsPassed} / {submission.totalTests}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[var(--text-muted)]">{submission.runtimeMs} ms</td>
                    <td className="px-4 py-3.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">{submission.score} PTS</td>
                    <td className="px-4 py-3.5 text-right">
                      <Link to={`/student/submissions/${submission.id}`}>
                        <Button variant="outline" size="sm">Inspect</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
                {!submissionError && submissions.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      No solutions submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs text-[var(--text-secondary)]">
              <thead className="border-b border-[var(--border-default)] bg-[var(--bg-surface-secondary)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Problem Title</th>
                  <th className="px-4 py-3 font-semibold">Run</th>
                  <th className="px-4 py-3 font-semibold">Executed</th>
                  <th className="px-4 py-3 font-semibold">Language</th>
                  <th className="px-4 py-3 font-semibold">Result</th>
                  <th className="px-4 py-3 font-semibold">Tests Passed</th>
                  <th className="px-4 py-3 font-semibold">Runtime</th>
                  <th className="px-4 py-3 font-semibold">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {executionLogs.map((run) => (
                  <tr key={run.id} className="transition hover:bg-[var(--bg-surface-hover)]">
                    <td className="px-4 py-3.5 font-semibold text-[var(--text-primary)]">{run.questionTitle}</td>
                    <td className="px-4 py-3.5 font-mono">#{run.attemptNumber}</td>
                    <td className="px-4 py-3.5">{new Date(run.executedAt).toLocaleString()}</td>
                    <td className="px-4 py-3.5 font-mono text-[var(--text-primary)]">{run.language}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={run.status === 'ACCEPTED' ? 'success' : 'danger'} size="sm">{run.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5 font-mono">{run.passedTests} / {run.totalTests}</td>
                    <td className="px-4 py-3.5 font-mono">{run.executionTimeMs} ms</td>
                    <td className="px-4 py-3.5 font-mono">{run.score} / {run.maxScore}</td>
                  </tr>
                ))}
                {!executionError && executionLogs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      No code runs recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
