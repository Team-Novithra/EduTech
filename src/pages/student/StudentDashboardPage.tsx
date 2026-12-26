import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Code2,
  CheckCircle2,
  ExternalLink,
  Flame,
  Award,
  ArrowUpRight,
  Play,
  ChevronRight,
  TrendingUp,
  Sparkles,
  KeyRound,
  UserPlus,
  Video,
} from 'lucide-react';
import { Input } from '@/components/ui/Input';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { studentService } from '@/services/studentService';
import type {
  StudentActivityDay,
  StudentAssignment,
  StudentClassSession,
  StudentProfile,
  StudentAssessment,
  StudentSubmission,
  StudentSummary,
} from '@/services/studentService';
import { useThemeStore } from '@/stores/useThemeStore';
import { formatDate } from '@/lib/utils';

export const StudentDashboardPage: React.FC = () => {
  const [assessments, setAssessments] = useState<StudentAssessment[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [classSessions, setClassSessions] = useState<StudentClassSession[]>([]);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [summary, setSummary] = useState<StudentSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showJoinBox, setShowJoinBox] = useState(false);
  const [batchCodeInput, setBatchCodeInput] = useState('');
  const [joiningBatch, setJoiningBatch] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  const loadDashboard = async (isActiveCheck = () => true) => {
    try {
      const [student, as, ag, studentSubmissions, classes] = await Promise.all([
        studentService.getProfile(),
        studentService.getAssessments(),
        studentService.getAssignments(),
        studentService.getSubmissions(),
        studentService.getClassSessions(),
      ]);
      const stats = await studentService.getSummary(studentSubmissions);
      if (!isActiveCheck()) return;
      setProfile(student);
      setAssessments(as);
      setAssignments(ag);
      setClassSessions(classes);
      setSubmissions(studentSubmissions);
      setSummary(stats);
    } catch (loadError) {
      if (isActiveCheck()) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load your dashboard.');
      }
    } finally {
      if (isActiveCheck()) setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void loadDashboard(() => active);
    return () => {
      active = false;
    };
  }, []);

  const handleJoinBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCodeInput.trim()) return;
    setJoiningBatch(true);
    setJoinFeedback(null);
    try {
      const joined = await studentService.joinBatchByCode(batchCodeInput);
      setBatchCodeInput('');
      setShowJoinBox(false);
      setJoinFeedback({
        type: 'success',
        message: `Joined ${joined.batchName} (${joined.batchCode}). Your assessments are now synced.`,
      });
      await loadDashboard();
    } catch (err) {
      setJoinFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to join batch.',
      });
    } finally {
      setJoiningBatch(false);
    }
  };

  const progressData: StudentActivityDay[] = summary?.activity || [];
  const weekProblems = progressData.reduce((total, day) => total + day.problems, 0);
  const availableAssessment = assessments.find((item) => item.status === 'IN_PROGRESS' && item.questionIds[0]);

  return (
    <div className="space-y-8">
      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {isLoading && <p className="text-sm text-[var(--text-secondary)]">Loading your student data...</p>}
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl shadow-[var(--card-shadow)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Welcome Back</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium font-mono bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-default)]">
              {profile?.batchName || 'No batch enrollment'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {profile ? `Welcome, ${profile.name}` : 'Student Dashboard'}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            {assessments.filter((item) => item.status === 'IN_PROGRESS').length} assessments are currently available.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setShowJoinBox((prev) => !prev);
              setJoinFeedback(null);
            }}
          >
            <KeyRound className="w-4 h-4 mr-1.5" />
            Join Batch
          </Button>
          {availableAssessment && (
            <Link to={`/student/assessments/${availableAssessment.id}/question/${availableAssessment.questionIds[0]}`}>
              <Button variant="primary" size="lg" className="shadow-none">
                <Play className="w-4 h-4 mr-2" />
                Enter Live Test IDE
              </Button>
            </Link>
          )}
        </div>
      </div>

      {joinFeedback && (
        <div
          role={joinFeedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border p-3.5 text-xs flex items-center justify-between gap-3 ${
            joinFeedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{joinFeedback.message}</span>
          <button
            type="button"
            onClick={() => setJoinFeedback(null)}
            className="text-[11px] font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {((profile && profile.batchIds.length === 0) || showJoinBox) && (
        <Card className="p-5">
          <form onSubmit={handleJoinBatch} className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {profile && profile.batchIds.length === 0
                    ? 'Join Your First Batch to See Assessments'
                    : 'Join Another Batch with Code'}
                </h3>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Ask your instructor for the batch code (for example <span className="font-mono font-semibold">LIVE-26A</span>) and enter it below.
              </p>
            </div>
            <div className="flex items-center gap-2 sm:w-80">
              <Input
                placeholder="Enter batch code (e.g. LIVE-26A)"
                value={batchCodeInput}
                onChange={(e) => setBatchCodeInput(e.target.value.toUpperCase())}
                required
              />
              <Button type="submit" variant="primary" size="sm" isLoading={joiningBatch} className="shrink-0">
                Join
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4 items-stretch">
        <StatCard
          compact
          title="Problems Solved"
          value={String(summary?.problemsSolved ?? 0)}
          change={`${weekProblems} this week`}
          changeType={weekProblems ? 'positive' : 'neutral'}
          icon={<Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
          subtitle="Accepted coding problems"
        />
        <StatCard
          compact
          title="Avg Assessment Score"
          value={summary?.averageScore === null || summary?.averageScore === undefined ? '—' : `${Math.round(summary.averageScore)}%`}
          change={summary?.averageScore === null || summary?.averageScore === undefined ? 'No assessment submissions yet' : 'Based on latest question submissions'}
          changeType={summary?.averageScore === null || summary?.averageScore === undefined ? 'neutral' : 'positive'}
          icon={<Award className="w-4 h-4 text-[var(--text-muted)]" />}
          subtitle="Average recorded submission score"
        />
        <StatCard
          compact
          title="Daily Streak"
          value={`${summary?.currentStreak ?? 0} Days`}
          change={summary?.currentStreak ? 'Current streak' : 'No active streak'}
          changeType={summary?.currentStreak ? 'positive' : 'neutral'}
          icon={<Flame className="w-4 h-4 text-orange-500 fill-orange-500" />}
          subtitle="Consecutive days with a run or submission"
        />
        <StatCard
          compact
          title="Active Coding Days"
          value={String(summary?.activeDays ?? 0)}
          change="All-time"
          changeType={summary?.activeDays ? 'positive' : 'neutral'}
          icon={<CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
          subtitle="Days with saved runs or submissions"
        />
        <StatCard
          compact
          title="Experience Points"
          value={`${(summary?.xp ?? 0).toLocaleString()} XP`}
          change="Earned"
          changeType={summary?.xp ? 'positive' : 'neutral'}
          icon={<Sparkles className="w-4 h-4 text-amber-500" />}
          subtitle="Best accepted score per question"
        />
        <StatCard
          compact
          title="Acceptance Rate"
          value={`${summary?.acceptanceRate ?? 0}%`}
          change={`${summary?.acceptedSubmissions ?? 0} accepted`}
          changeType={(summary?.acceptanceRate ?? 0) > 0 ? 'positive' : 'neutral'}
          icon={<CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />}
          subtitle={`${summary?.submissions ?? 0} total submissions`}
        />
      </div>

      {/* Weekly Progress Chart & Live Tests */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Weekly Coding Activity</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Accepted problems by submission date</p>
            </div>
            <Badge variant="success" size="sm">
              <TrendingUp className="w-3 h-3 mr-1" />
              {weekProblems} Solved this week
            </Badge>
          </CardHeader>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={progressData}>
                <defs>
                  <linearGradient id="studentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={isDark ? '#fafafa' : '#18181b'} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={isDark ? '#fafafa' : '#18181b'} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#e4e4e7'} opacity={0.6} />
                <XAxis dataKey="day" stroke="#71717a" fontSize={11} />
                <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    borderColor: isDark ? '#27272a' : '#e4e4e7',
                    borderRadius: '12px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  }}
                  itemStyle={{ color: isDark ? '#fafafa' : '#18181b', fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="problems"
                  name="Problems Solved"
                  stroke={isDark ? '#fafafa' : '#18181b'}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#studentGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Live / Upcoming Assessments */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Assessments</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Active & upcoming exams</p>
            </div>
            <Link to="/student/assessments" className="text-xs text-[var(--text-primary)] hover:underline flex items-center font-medium">
              All <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </CardHeader>

          <div className="space-y-3">
            {assessments.slice(0, 3).map((as) => (
              <div
                key={as.id}
                className="p-3.5 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-[var(--text-primary)]">{as.title}</span>
                  <Badge
                    variant={
                      as.status === 'IN_PROGRESS'
                        ? 'success'
                        : as.status === 'UPCOMING'
                        ? 'primary'
                        : 'default'
                    }
                    size="sm"
                  >
                    {as.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {as.durationMinutes} mins • {as.questionsCount} Coding Tasks • {as.totalPoints} PTS
                </p>
                {as.status === 'IN_PROGRESS' && as.questionIds[0] ? (
                  <Link to={`/student/assessments/${as.id}/question/${as.questionIds[0]}`} className="block mt-1">
                    <Button variant="primary" size="sm" className="w-full">
                      Start Assessment
                    </Button>
                  </Link>
                ) : as.status === 'UPCOMING' ? (
                  <Link to={`/student/assessments?assessmentId=${encodeURIComponent(as.id)}`} className="block mt-1">
                    <Button variant="outline" size="sm" className="w-full">
                      View Assessment Details
                    </Button>
                  </Link>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {as.questionIds.length ? as.status : 'No available questions.'}
                  </p>
                )}
              </div>
            ))}
            {!isLoading && !assessments.length && <p className="text-xs text-[var(--text-muted)]">No assessments assigned to your batches.</p>}
          </div>
        </Card>
      </div>

      {/* Recent Submissions & Homework Labs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Submissions */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Submitted Solutions</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Your latest submitted attempts</p>
            </div>
            <Link to="/student/submissions" className="text-xs text-[var(--text-primary)] hover:underline flex items-center font-medium">
              History <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </CardHeader>
          <div className="space-y-2.5">
            {submissions.slice(0, 5).map((sub) => (
              <Link
                key={sub.id}
                to={`/student/submissions/${sub.id}`}
                className="p-3 bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-default)] hover:border-[var(--border-hover)] rounded-xl flex items-center justify-between transition block"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-[var(--text-primary)]">{sub.questionTitle}</span>
                    <Badge variant={sub.status === 'ACCEPTED' ? 'success' : 'danger'} size="sm">
                      {sub.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {sub.testsPassed} / {sub.totalTests} tests passed • {sub.runtimeMs}ms • {sub.language}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">{sub.score} PTS</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] ml-auto mt-1" />
                </div>
              </Link>
            ))}
            {!isLoading && !submissions.length && (
              <p className="text-xs text-[var(--text-muted)]">No submissions yet.</p>
            )}
          </div>
        </Card>

        {/* Course Assignments */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Course Assignments</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Lab deadlines and homework</p>
            </div>
            <Link to="/student/assignments" className="text-xs text-[var(--text-primary)] hover:underline flex items-center font-medium">
              All <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </CardHeader>
          <div className="space-y-3">
            {assignments.map((ag) => (
              <div
                key={ag.id}
                className="p-3.5 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl flex items-center justify-between"
              >
                <div>
                  <h4 className="font-semibold text-xs text-[var(--text-primary)]">{ag.title}</h4>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Due: {formatDate(ag.dueDate)} • {ag.totalPoints} Points • {ag.studentSubmission ? ag.studentSubmission.status : 'Not submitted'}
                  </p>
                </div>
                <Link to={`/student/assignments?assignmentId=${encodeURIComponent(ag.id)}`}>
                  <Button variant="outline" size="sm">
                    Open Lab
                  </Button>
                </Link>
              </div>
            ))}
            {!isLoading && !assignments.length && <p className="text-xs text-[var(--text-muted)]">No assignments assigned to your batches.</p>}
          </div>
        </Card>
      </div>

      {/* Scheduled & Live Classes */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Class Schedule</CardTitle>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Live and upcoming classes scheduled by your instructors
            </p>
          </div>
          <Badge variant="outline" size="sm">
            <Video className="w-3 h-3 mr-1 text-emerald-500" />
            {classSessions.length} Session{classSessions.length === 1 ? '' : 's'}
          </Badge>
        </CardHeader>

        {classSessions.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            {!isLoading ? 'No classes scheduled for your batches yet.' : 'Loading scheduled classes...'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {classSessions.map((cls) => (
              <div
                key={cls.id}
                className="p-3.5 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        cls.status === 'LIVE'
                          ? 'success'
                          : cls.status === 'SCHEDULED'
                          ? 'primary'
                          : 'default'
                      }
                      size="sm"
                    >
                      {cls.status}
                    </Badge>
                    {cls.batchName && (
                      <span className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                        {cls.batchName}
                      </span>
                    )}
                  </div>
                  <h4 className="font-semibold text-xs text-[var(--text-primary)]">{cls.title}</h4>
                  {cls.topic && (
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">{cls.topic}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)] pt-1">
                    <span className="flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" />
                      {formatDate(cls.scheduledDate)}
                    </span>
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {cls.scheduledTime} ({cls.durationMinutes}m)
                    </span>
                  </div>
                </div>

                {(cls.meetUrl || cls.recordingUrl) && (
                  <a
                    href={cls.status === 'COMPLETED' && cls.recordingUrl ? cls.recordingUrl : cls.meetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block pt-1"
                  >
                    <Button variant={cls.status === 'LIVE' ? 'primary' : 'outline'} size="sm" className="w-full">
                      {cls.status === 'COMPLETED' && cls.recordingUrl ? 'Watch Recording' : 'Join Class'}
                      <ExternalLink className="w-3 h-3 ml-1.5" />
                    </Button>
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
