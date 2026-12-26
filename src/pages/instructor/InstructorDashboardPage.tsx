import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Edit3,
  EyeOff,
  FileCode2,
  FileText,
  Layers,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Video,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useThemeStore } from '@/stores/useThemeStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLiveClassStore } from '@/stores/useLiveClassStore';
import {
  InstructorDashboardSnapshot,
  instructorService,
} from '@/services/instructorService';
import { questionService } from '@/services/questionService';
import { Question } from '@/types';
import { formatDate } from '@/lib/utils';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const InstructorDashboardPage: React.FC = () => {
  const { theme } = useThemeStore();
  const { user } = useAuthStore();
  const { classes } = useLiveClassStore();

  const [snapshot, setSnapshot] = useState<InstructorDashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await instructorService.getDashboardSnapshot(user, classes);
      setSnapshot(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load instructor dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user, classes]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#27272A' : '#E4E4E7';
  const textFill = isDark ? '#A1A1AA' : '#52525B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#18181B' : '#FFFFFF',
    borderColor: isDark ? '#27272A' : '#E4E4E7',
    borderRadius: '10px',
    fontSize: '12px',
    color: isDark ? '#F4F4F5' : '#18181B',
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[var(--text-primary)]">Failed to load Teaching Dashboard</h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            {error || 'An unexpected error occurred while assembling your assigned batches and metrics.'}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={loadDashboard}>
          <RefreshCw className="w-4 h-4 mr-1.5" />
          Retry
        </Button>
      </Card>
    );
  }

  const instructorFirstName = user?.name?.split(' ').slice(0, 2).join(' ') || 'Instructor';
  const scheduleToDisplay =
    snapshot.todaysSchedule.length > 0 ? snapshot.todaysSchedule : snapshot.upcomingClasses.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Personalized Welcome & Quick Actions Header */}
      <Card className="p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" size="sm">
                <Sparkles className="w-3 h-3" />
                {(user as { designation?: string } | null)?.designation || 'Faculty Instructor'}
              </Badge>
              {user?.departmentName && (
                <Badge variant="outline" size="sm">
                  {user.departmentName}
                </Badge>
              )}
              <Badge variant={snapshot.dataSource === 'supabase' ? 'success' : 'warning'} size="sm">
                {snapshot.dataSource === 'supabase' ? 'Live Sync' : 'Local Demo Mode'}
              </Badge>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              {getTimeGreeting()}, {instructorFirstName}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl">
              Manage your{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {snapshot.assignedBatchesCount} assigned{' '}
                {snapshot.assignedBatchesCount === 1 ? 'batch' : 'batches'}
              </span>{' '}
              and{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {snapshot.totalStudentsCount} enrolled{' '}
                {snapshot.totalStudentsCount === 1 ? 'student' : 'students'}
              </span>
              . Everything shown here is strictly scoped to cohorts assigned to your faculty account.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/instructor/assessments/new">
              <Button variant="primary" size="sm">
                <Plus className="w-4 h-4" />
                Create Assessment
              </Button>
            </Link>
            <Link to="/instructor/assignments">
              <Button variant="secondary" size="sm">
                <FileText className="w-4 h-4" />
                Create Assignment
              </Button>
            </Link>
            <Link to="/instructor/live-classroom">
              <Button variant="outline" size="sm">
                <Video className="w-4 h-4 text-emerald-500" />
                Start Live Class
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={loadDashboard}
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>

      {snapshot.dataSource === 'local' && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-300">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-500" />
            <span>
              <strong>Local Demo Mode:</strong> Assessments and assignments created in this session stay only in this browser and will not appear on other devices. Sign in with your Supabase Instructor email &amp; password to sync live.
            </span>
          </div>
          <Link to="/login" className="shrink-0">
            <Button variant="outline" size="sm">
              Sign In with Supabase
            </Button>
          </Link>
        </div>
      )}

      {/* 5 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <Link to="/instructor/batches" className="block group">
          <StatCard
            title="Assigned Batches"
            value={snapshot.assignedBatchesCount}
            change={`${snapshot.avgBatchScore}% avg`}
            changeType="positive"
            icon={<Layers className="w-5 h-5" />}
            subtitle="Active & scheduled cohorts"
          />
        </Link>
        <Link to="/instructor/students" className="block group">
          <StatCard
            title="Total Students"
            value={snapshot.totalStudentsCount}
            change="Scoped"
            changeType="neutral"
            icon={<Users className="w-5 h-5" />}
            subtitle="Across your assigned batches"
          />
        </Link>
        <Link to="/instructor/classes" className="block group">
          <StatCard
            title="Upcoming Classes"
            value={snapshot.upcomingClassesCount}
            change={`${snapshot.todaysSchedule.length} today`}
            changeType={snapshot.todaysSchedule.length > 0 ? 'positive' : 'neutral'}
            icon={<CalendarCheck className="w-5 h-5" />}
            subtitle="Live rooms & sessions"
          />
        </Link>
        <Link to="/instructor/assessments" className="block group">
          <StatCard
            title="Active Assessments"
            value={snapshot.activeAssessmentsCount}
            change="Live / Scheduled"
            changeType="positive"
            icon={<ShieldCheck className="w-5 h-5" />}
            subtitle="Assigned to your batches"
          />
        </Link>
        <Link to="/instructor/evaluations" className="block group">
          <StatCard
            title="Pending Evaluations"
            value={snapshot.pendingEvaluationsCount}
            change={snapshot.pendingEvaluationsCount > 0 ? 'Action needed' : 'Caught up'}
            changeType={snapshot.pendingEvaluationsCount > 0 ? 'negative' : 'positive'}
            icon={<ClipboardCheck className="w-5 h-5" />}
            subtitle="Assignment submissions queued"
          />
        </Link>
      </div>

      {/* Main Content: Batch Performance Chart + Today's Teaching Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Batch-wise Performance Chart */}
        <Card className="lg:col-span-2 p-6 flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div>
              <CardTitle>Assigned Batch Performance</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Average student score and curriculum completion across your batches
              </p>
            </div>
            <Link to="/instructor/batches">
              <Button variant="ghost" size="sm">
                View All Batches
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>

          {snapshot.batchPerformanceSeries.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-default)] rounded-xl p-6">
              <Layers className="w-8 h-8 text-[var(--text-muted)] mb-2" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">No assigned batches yet</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm">
                Once an administrator assigns batches to your faculty profile, performance trends will appear here.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={snapshot.batchPerformanceSeries} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke={textFill}
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke={textFill}
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="avgScore" name="Avg Score (%)" fill="#6366F1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="progress" name="Course Progress (%)" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Today's Teaching Schedule */}
        <Card className="p-6 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div>
              <CardTitle>
                {snapshot.todaysSchedule.length > 0 ? "Today's Teaching Schedule" : 'Upcoming Classes'}
              </CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {snapshot.todaysSchedule.length > 0
                  ? 'Scheduled sessions for today'
                  : 'Next sessions across your batches'}
              </p>
            </div>
            <Link to="/instructor/classes">
              <Button variant="ghost" size="sm">
                Schedule
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>

          {scheduleToDisplay.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-default)] rounded-xl p-6 min-h-[220px]">
              <Calendar className="w-8 h-8 text-[var(--text-muted)] mb-2" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">No classes scheduled</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Start an instant live coding session or schedule a class.
              </p>
              <Link to="/instructor/live-classroom" className="mt-4">
                <Button variant="outline" size="sm">
                  <Video className="w-3.5 h-3.5" />
                  Launch Live Classroom
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {scheduleToDisplay.map((item) => (
                <Link
                  key={item.id}
                  to={item.targetRoute}
                  className="block p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] hover:border-[var(--border-hover)] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate">{item.title}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">
                        {item.batchName}
                      </p>
                    </div>
                    <Badge
                      variant={item.status === 'LIVE' ? 'success' : 'primary'}
                      size="sm"
                    >
                      {item.status === 'LIVE' && <Radio className="w-3 h-3 animate-pulse" />}
                      {item.status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-2.5 pt-2 border-t border-[var(--border-default)] font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(item.date)} · {item.time}
                    </span>
                    <span>{item.durationMinutes}m</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Row: Assigned Batches Overview + Recent Student Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* My Assigned Batches Snapshot */}
        <Card className="p-6">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div>
              <CardTitle>My Batches Snapshot</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Quick overview of your assigned student cohorts
              </p>
            </div>
            <Link to="/instructor/batches">
              <Button variant="ghost" size="sm">
                Manage Batches
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>

          {snapshot.assignedBatches.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--border-default)] rounded-xl">
              <BookOpen className="w-7 h-7 text-[var(--text-muted)] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">No assigned cohorts found</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Contact your university coordinator if your batch assignments are missing.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {snapshot.assignedBatches.map((batch) => (
                <div
                  key={batch.id}
                  className="p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {batch.name}
                      </span>
                      <Badge variant="outline" size="sm" className="font-mono">
                        {batch.code}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {batch.departmentName} · {batch.enrolledStudents.length || batch.studentCount} students ·{' '}
                      {batch.schedule || 'Schedule TBA'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                        Avg Score
                      </p>
                      <p className="text-sm font-mono font-bold text-[var(--text-primary)]">
                        {batch.avgPerformanceScore}%
                      </p>
                    </div>
                    <Link to="/instructor/students">
                      <Button variant="outline" size="sm">
                        Students
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Student Activities */}
        <Card className="p-6">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div>
              <CardTitle>Recent Student Activities</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Latest code & assignment submissions from your batches
              </p>
            </div>
            <Link to="/instructor/submissions">
              <Button variant="ghost" size="sm">
                View Submissions
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>

          {snapshot.recentActivities.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--border-default)] rounded-xl">
              <Activity className="w-7 h-7 text-[var(--text-muted)] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">No recent submissions</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Student code executions and assignment turn-ins will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {snapshot.recentActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] shrink-0">
                      {activity.type === 'CODE_SUBMISSION' ? (
                        <FileCode2 className="w-4 h-4" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {activity.studentName}{' '}
                        <span className="font-normal text-[var(--text-secondary)]">
                          submitted {activity.title}
                        </span>
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                        {activity.batchName} · {formatDate(activity.timestamp)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge
                      variant={
                        activity.status === 'ACCEPTED' || activity.status === 'GRADED'
                          ? 'success'
                          : activity.status === 'SUBMITTED'
                          ? 'warning'
                          : 'danger'
                      }
                      size="sm"
                    >
                      {activity.status.replace(/_/g, ' ')}
                    </Badge>
                    {activity.scoreLabel && (
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {activity.scoreLabel}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Active Assessments Strip */}
      <Card className="p-6">
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <div>
            <CardTitle>Active Assessments</CardTitle>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Ongoing and upcoming proctored tests for your assigned batches
            </p>
          </div>
          <Link to="/instructor/assessments">
            <Button variant="outline" size="sm">
              All Assessments
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </CardHeader>

        {snapshot.activeAssessments.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-[var(--border-default)] rounded-xl">
            <TrendingUp className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">No active assessments</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Create a coding or MCQ assessment and assign it to one of your batches.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {snapshot.activeAssessments.slice(0, 3).map((asm) => (
              <div
                key={asm.id}
                className="p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={asm.status === 'IN_PROGRESS' ? 'success' : 'primary'} size="sm">
                      {asm.status.replace('_', ' ')}
                    </Badge>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {asm.durationMinutes} mins · {asm.totalPoints} pts
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)] line-clamp-1">
                    {asm.title}
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {asm.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-default)] text-xs">
                  <span className="text-[var(--text-muted)]">{asm.submissionsCount} submissions</span>
                  <Link
                    to={`/instructor/assessments/${asm.id}/monitor`}
                    className="font-semibold text-[var(--text-primary)] hover:underline inline-flex items-center gap-1"
                  >
                    Monitor <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const InstructorQuestionsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | 'EASY' | 'MEDIUM' | 'HARD'>('ALL');
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [ownerFilter, setOwnerFilter] = useState<'ALL' | 'MINE'>('ALL');

  const loadQuestions = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await instructorService.getScopedQuestions(user);
      setQuestions(res.questions);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Question Bank.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const topics = useMemo(
    () => Array.from(new Set(questions.map((q) => q.topic).filter(Boolean))).sort(),
    [questions]
  );

  const isOwnedByMe = useCallback(
    (q: Question) =>
      Boolean(
        user &&
          ((q.authorId && q.authorId === user.id) ||
            (q.authorName && q.authorName.toLowerCase() === user.name.toLowerCase()))
      ),
    [user]
  );

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return questions.filter((q) => {
      const matchesDiff = difficultyFilter === 'ALL' || q.difficulty === difficultyFilter;
      const matchesTopic = topicFilter === 'ALL' || q.topic === topicFilter;
      const matchesOwner = ownerFilter === 'ALL' || isOwnedByMe(q);
      const matchesSearch =
        !query ||
        q.title.toLowerCase().includes(query) ||
        q.topic.toLowerCase().includes(query) ||
        q.description.toLowerCase().includes(query);
      return matchesDiff && matchesTopic && matchesOwner && matchesSearch;
    });
  }, [questions, difficultyFilter, topicFilter, ownerFilter, search, isOwnedByMe]);

  const handleDuplicate = async (q: Question) => {
    if (!user) return;
    try {
      await instructorService.createScopedQuestion(user, {
        ...q,
        id: undefined,
        title: `${q.title} (Copy)`,
        status: 'DRAFT',
      });
      await loadQuestions();
    } catch (err: any) {
      setError(err?.message || 'Unable to duplicate question.');
    }
  };

  const handleDeleteQuestion = async (question: Question) => {
    if (!user) return;
    if (!window.confirm(`Delete "${question.title}" from the question bank? This cannot be undone.`)) {
      return;
    }
    try {
      await instructorService.deleteScopedQuestion(user, question.id);
      setQuestions((current) => current.filter((item) => item.id !== question.id));
    } catch (err: any) {
      setError(err?.message || 'Unable to delete question.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Question Bank Management
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Create & edit programming questions, public examples, protected hidden test cases, and reuse across assessments.
          </p>
        </div>
        <Link to="/instructor/questions/new">
          <Button variant="primary" size="sm">
            <Plus className="w-4 h-4 mr-1.5" />
            Create Problem
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="w-full md:max-w-xs">
            <Input
              placeholder="Search questions by title, topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={ownerFilter === 'ALL' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setOwnerFilter('ALL')}
            >
              All Questions ({questions.length})
            </Button>
            <Button
              variant={ownerFilter === 'MINE' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setOwnerFilter('MINE')}
            >
              Created by Me ({questions.filter(isOwnedByMe).length})
            </Button>
            <Button variant="ghost" size="icon" onClick={loadQuestions} title="Refresh">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-default)]">
          {(['ALL', 'EASY', 'MEDIUM', 'HARD'] as const).map((diff) => (
            <Button
              key={diff}
              variant={difficultyFilter === diff ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setDifficultyFilter(diff)}
            >
              {diff}
            </Button>
          ))}

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            aria-label="Filter by topic"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All Categories</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
          <Button variant="primary" size="sm" onClick={loadQuestions}>
            Retry
          </Button>
        </Card>
      ) : filteredQuestions.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <FileCode2 className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No questions match your filters</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Create a new programming question with public examples and hidden test cases.
          </p>
          <Link to="/instructor/questions/new">
            <Button variant="primary" size="sm">
              <Plus className="w-4 h-4 mr-1.5" />
              Create Problem
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredQuestions.map((q) => {
            const hiddenCount = (q.testCases || []).filter((t) => t.isHidden).length;
            const publicCount = (q.testCases || []).length - hiddenCount;
            const mine = isOwnedByMe(q);

            return (
              <Card key={q.id} className="p-5 flex flex-col justify-between space-y-4" hoverable>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          q.difficulty === 'EASY'
                            ? 'success'
                            : q.difficulty === 'MEDIUM'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {q.difficulty}
                      </Badge>
                      {mine && (
                        <Badge variant="primary" size="sm">
                          Mine
                        </Badge>
                      )}
                      {q.isChallenge && (
                        <Badge variant="purple" size="sm">
                          Challenge
                        </Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {q.points} PTS
                    </span>
                  </div>
                  <h3 className="font-bold text-[var(--text-primary)] text-sm">{q.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{q.description}</p>
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--border-default)] text-xs">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Category:</span>
                    <span className="text-[var(--text-primary)]">{q.topic}</span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Test Cases:</span>
                    <span className="font-mono font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                      {publicCount} Public ·{' '}
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        <EyeOff className="w-3 h-3" /> {hiddenCount} Hidden
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Limits:</span>
                    <span className="font-mono text-[var(--text-primary)]">
                      {q.timeLimitMs ?? 2000}ms · {q.memoryLimitMb ?? 256}MB
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex gap-2">
                  <Link to={`/instructor/questions/${q.id}/edit`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      <Edit3 className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDuplicate(q)}
                    title="Duplicate problem"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteQuestion(q)}
                    aria-label={`Delete ${q.title}`}
                    title="Delete problem"
                    className="text-rose-600 hover:text-white hover:bg-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
