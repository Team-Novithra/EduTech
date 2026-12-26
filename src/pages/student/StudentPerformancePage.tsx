import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  Flame,
  LogOut,
  Lock,
  Mail,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  studentService,
  StudentNotificationPreferences,
  StudentPerformanceData,
  StudentProfileUpdate,
} from '@/services/studentService';
import { useThemeStore } from '@/stores/useThemeStore';
import { formatDate } from '@/lib/utils';
import { supabase } from '@/lib/supabase';

export const StudentPerformancePage: React.FC = () => {
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';
  const [performance, setPerformance] = useState<StudentPerformanceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    studentService.getPerformance().then(setPerformance).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load performance.');
    });
  }, []);

  const recentSubmissions = performance?.submissions.slice(0, 7).reverse() || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Performance & Learning Analytics</h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
          Metrics are calculated from your recorded submissions.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <StatCard
          title="Average Score"
          value={performance?.averageScore === null || performance?.averageScore === undefined ? '—' : `${performance.averageScore}%`}
          change={`${performance?.submissions.length ?? 0} submissions`}
          changeType={performance?.averageScore === null || performance?.averageScore === undefined ? 'neutral' : 'positive'}
          icon={<Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
          subtitle="Score divided by points available"
        />
        <StatCard
          title="Average Runtime"
          value={performance?.averageRuntimeMs === null || performance?.averageRuntimeMs === undefined ? '—' : `${performance.averageRuntimeMs} ms`}
          change="Recorded executions"
          changeType="neutral"
          icon={<Zap className="w-5 h-5 text-amber-500" />}
          subtitle="Across submissions with runtime data"
        />
        <StatCard
          title="Current Streak"
          value={`${performance?.currentStreak ?? 0} Days`}
          change={performance?.currentStreak ? 'Active' : 'No active streak'}
          changeType={performance?.currentStreak ? 'positive' : 'neutral'}
          icon={<Flame className="w-5 h-5 text-orange-500" />}
          subtitle="Consecutive days with a run or submission"
        />
        <StatCard
          title="Active Coding Days"
          value={String(performance?.activeDays ?? 0)}
          change="All-time"
          changeType={performance?.activeDays ? 'positive' : 'neutral'}
          icon={<CalendarDays className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
          subtitle="Days with saved runs or submissions"
        />
        <StatCard
          title="Experience Points"
          value={`${(performance?.xp ?? 0).toLocaleString()} XP`}
          change="Earned"
          changeType={performance?.xp ? 'positive' : 'neutral'}
          icon={<Sparkles className="w-5 h-5 text-amber-500" />}
          subtitle="Best accepted score per question"
        />
        <StatCard
          title="Topics Practiced"
          value={String(performance?.topics.length ?? 0)}
          change="From submitted questions"
          changeType="neutral"
          icon={<Award className="w-5 h-5 text-purple-600 dark:text-purple-400" />}
          subtitle="Topic data provided by question records"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Topic Performance</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Submission scores by question topic</p>
            </div>
          </CardHeader>
          <div className="h-72 w-full">
            {performance?.topics.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={performance.topics}>
                  <PolarGrid stroke={isDark ? '#27272a' : '#e4e4e7'} />
                  <PolarAngleAxis dataKey="topic" stroke="#71717a" fontSize={11} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke={isDark ? '#3f3f46' : '#d4d4d8'} />
                  <Radar name="Average score" dataKey="score" stroke={isDark ? '#fafafa' : '#18181b'} fill={isDark ? '#fafafa' : '#18181b'} fillOpacity={0.25} />
                  <Tooltip
                    formatter={(value) => [`${value}`, 'Average score']}
                    contentStyle={{
                      backgroundColor: isDark ? '#18181b' : '#ffffff',
                      border: `1px solid ${isDark ? '#3f3f46' : '#d4d4d8'}`,
                      borderRadius: '0.75rem',
                    }}
                    labelStyle={{ color: isDark ? '#fafafa' : '#18181b' }}
                    itemStyle={{ color: isDark ? '#fafafa' : '#18181b' }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : <div className="h-full flex items-center justify-center text-sm text-[var(--text-muted)]">No topic performance to show yet.</div>}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Submission Scores</CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Points earned per submission</p>
            </div>
          </CardHeader>
          <div className="h-72 w-full">
            {recentSubmissions.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recentSubmissions}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#e4e4e7'} opacity={0.6} />
                  <XAxis dataKey="submittedAt" tickFormatter={(value: string) => formatDate(value)} stroke="#71717a" fontSize={10} />
                  <YAxis domain={[0, 'dataMax + 10']} stroke="#71717a" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    labelFormatter={(value) => formatDate(String(value))}
                    formatter={(value) => [`${value} points`, 'Score']}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-default)',
                      borderRadius: '0.75rem',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Points"
                    stroke={isDark ? '#fafafa' : '#18181b'}
                    strokeWidth={2}
                    fill={isDark ? '#fafafa' : '#18181b'}
                    fillOpacity={0.06}
                    dot={{ r: 3, fill: isDark ? '#fafafa' : '#18181b', strokeWidth: 0 }}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: isDark ? '#18181b' : '#fafafa' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="h-full flex items-center justify-center text-sm text-[var(--text-muted)]">No submissions recorded yet.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const StudentNotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<Awaited<ReturnType<typeof studentService.getNotifications>>>([]);
  const [assessments, setAssessments] = useState<Awaited<ReturnType<typeof studentService.getAssessments>>>([]);
  const [assignments, setAssignments] = useState<Awaited<ReturnType<typeof studentService.getAssignments>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const unreadCount = useMemo(() => notifications.filter((item) => !item.readAt).length, [notifications]);
  const visibleNotifications = useMemo(
    () => filter === 'unread' ? notifications.filter((item) => !item.readAt) : notifications,
    [filter, notifications]
  );
  const reloadNotifications = useCallback(async () => {
    const items = await studentService.getNotifications();
    setNotifications(items);
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      studentService.getNotifications(),
      studentService.getAssessments(),
      studentService.getAssignments(),
      studentService.getProfile(),
    ]).then(([items, studentAssessments, studentAssignments, profile]) => {
      if (active) {
        setNotifications(items);
        setAssessments(studentAssessments);
        setAssignments(studentAssignments);
        setStudentId(profile.id);
      }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load student notifications.');
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!studentId || !supabase) return;
    const channel = supabase
      .channel(`student-notifications-${studentId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'student_notifications', filter: `student_id=eq.${studentId}` },
        () => {
          reloadNotifications().catch((loadError: unknown) => {
            setError(loadError instanceof Error ? loadError.message : 'Unable to refresh notifications.');
          });
        }
      )
      .subscribe((status, subscriptionError) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError(subscriptionError?.message || `Realtime notification updates ${status.toLowerCase()}.`);
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [reloadNotifications, studentId]);

  useEffect(() => {
    const refreshOnFocus = () => {
      reloadNotifications().catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'Unable to refresh notifications.');
      });
    };
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, [reloadNotifications]);

  const markRead = async (id: string) => {
    setActionError(null);
    try {
      await studentService.markNotificationRead(id);
      setNotifications((current) => current.map((item) =>
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item
      ));
    } catch (actionFailure) {
      setActionError(actionFailure instanceof Error ? actionFailure.message : 'Unable to mark the notification as read.');
    }
  };

  const markAllRead = async () => {
    setActionError(null);
    setIsMarkingAllRead(true);
    try {
      await studentService.markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })));
    } catch (actionFailure) {
      setActionError(actionFailure instanceof Error ? actionFailure.message : 'Unable to mark notifications as read.');
    } finally {
      setIsMarkingAllRead(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Notifications</h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Classes, assessments, assignments, results, and instructor announcements.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0 || isMarkingAllRead}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck size={14} />
          {isMarkingAllRead ? 'Marking…' : `Mark all as read${unreadCount ? ` (${unreadCount})` : ''}`}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {actionError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{actionError}</p>}
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label="Filter notifications">
          {(['all', 'unread'] as const).map((value) => (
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
              {value}{value === 'unread' ? ` (${unreadCount})` : ''}
            </button>
          ))}
        </div>
        <span className="text-xs text-[var(--text-muted)]">{notifications.length} total</span>
      </div>
      <div className="space-y-3">
        {visibleNotifications.map((notification) => {
          const announcementText = `${notification.title} ${notification.message}`.toLocaleLowerCase();
          const relatedLinks = notification.type === 'announcement' ? [
            ...assessments
              .filter((assessment) => assessment.title.trim().length > 2
                && announcementText.includes(assessment.title.trim().toLocaleLowerCase()))
              .map((assessment) => ({
                id: `assessment-${assessment.id}`,
                label: `Open assessment: ${assessment.title}`,
                to: assessment.status === 'IN_PROGRESS' && assessment.questionIds[0]
                  ? `/student/assessments/${assessment.id}/question/${assessment.questionIds[0]}`
                  : `/student/assessments?assessmentId=${encodeURIComponent(assessment.id)}`,
              })),
            ...assignments
              .filter((assignment) => assignment.title.trim().length > 2
                && announcementText.includes(assignment.title.trim().toLocaleLowerCase()))
              .map((assignment) => ({
                id: `assignment-${assignment.id}`,
                label: `Open assignment: ${assignment.title}`,
                to: `/student/assignments?assignmentId=${encodeURIComponent(assignment.id)}`,
              })),
          ] : [];
          const internalActionUrl = notification.actionUrl?.startsWith('/student/')
            ? notification.actionUrl
            : null;
          let externalActionUrl: string | null = null;
          if (notification.actionUrl && !internalActionUrl) {
            try {
              const parsedUrl = new URL(notification.actionUrl);
              if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
                externalActionUrl = parsedUrl.href;
              }
            } catch {
              externalActionUrl = null;
            }
          }

          return (
            <Card
              key={notification.id}
              className={`p-4 ${notification.readAt ? '' : 'border-blue-400/70 bg-blue-50/40 dark:bg-blue-950/10'}`}
            >
              <div className="flex items-start justify-between gap-3">
               <div className="min-w-0">
                 <div className="flex flex-wrap items-center gap-2">
                   <span className="rounded-full bg-[var(--bg-surface-secondary)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                     {notification.type.replaceAll('_', ' ')}
                   </span>
                   {!notification.readAt && <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">NEW</span>}
                 </div>
                 <h4 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">{notification.title}</h4>
                 <p className="text-xs text-[var(--text-secondary)] mt-1">{notification.message}</p>
                 {(internalActionUrl || externalActionUrl || relatedLinks.length > 0) && (
                   <div className="mt-3 flex flex-wrap gap-3">
                     {internalActionUrl && (
                       <Link to={internalActionUrl} className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                         Open related item
                       </Link>
                     )}
                     {externalActionUrl && (
                       <a
                         href={externalActionUrl}
                         target="_blank"
                         rel="noopener noreferrer"
                         className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                       >
                         Open class link
                       </a>
                     )}
                     {relatedLinks.map((item) => (
                       <Link
                         key={item.id}
                         to={item.to}
                         className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                       >
                         {item.label}
                       </Link>
                     ))}
                   </div>
                 )}
                 <time className="block text-[11px] text-[var(--text-muted)] font-mono mt-3">
                   {formatDate(notification.createdAt)}
                 </time>
               </div>
               {!notification.readAt && (
                 <button
                   type="button"
                   onClick={() => markRead(notification.id)}
                   aria-label={`Mark ${notification.title} as read`}
                   className="shrink-0 rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-surface-secondary)] hover:text-[var(--text-primary)]"
                 >
                   <Check size={15} />
                 </button>
               )}
              </div>
            </Card>
          );
        })}
        {!error && visibleNotifications.length === 0 && (
          <p className="text-sm text-[var(--text-muted)]">
            {filter === 'unread' ? 'You are all caught up.' : 'No notifications yet.'}
          </p>
        )}
      </div>
    </div>
  );
};

export const StudentProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof studentService.getProfile>> | null>(null);
  const [form, setForm] = useState<StudentProfileUpdate>({ name: '', avatar: '', phone: '', bio: '' });
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const editSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    studentService.getProfile().then((studentProfile) => {
      if (!active) return;
      setProfile(studentProfile);
      setForm({
        name: studentProfile.name,
        avatar: studentProfile.avatar,
        phone: studentProfile.phone || '',
        bio: studentProfile.bio || '',
      });
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load your profile.');
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isEditing) {
      editSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [isEditing]);

  const beginEditing = () => {
    if (!profile) return;
    setForm({
      name: profile.name,
      avatar: profile.avatar,
      phone: profile.phone || '',
      bio: profile.bio || '',
    });
    setError(null);
    setSaved(false);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    if (profile) {
      setForm({
        name: profile.name,
        avatar: profile.avatar,
        phone: profile.phone || '',
        bio: profile.bio || '',
      });
    }
    setError(null);
    setIsEditing(false);
  };

  const saveProfile = async () => {
    setIsSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updatedProfile = await studentService.updatePersonalProfile(form);
      setProfile(updatedProfile);
      const authState = useAuthStore.getState();
      if (authState.user?.id === updatedProfile.id) {
        authState.setAuthenticatedUser({
          ...authState.user,
          name: updatedProfile.name,
          avatar: updatedProfile.avatar,
          phone: updatedProfile.phone,
          bio: updatedProfile.bio,
        }, authState.token || undefined);
      }
      setForm({
        name: updatedProfile.name,
        avatar: updatedProfile.avatar,
        phone: updatedProfile.phone || '',
        bio: updatedProfile.bio || '',
      });
      setIsEditing(false);
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className={`flex flex-wrap items-start justify-between gap-3 ${isEditing ? 'sticky top-0 z-20 -mx-3 bg-[var(--bg-canvas)] px-3 py-2 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8' : ''}`}>
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Learner Profile</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Your personal and academic profile details.</p>
        </div>
        {profile && (
          <button
            type="button"
            onClick={() => {
              if (!isEditing) beginEditing();
              else editSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            aria-expanded={isEditing}
            aria-controls="student-profile-editor"
            className="rounded-lg border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-secondary)]"
          >
            {isEditing ? 'Editing profile' : 'Edit personal details'}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {saved && <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">Profile changes saved.</p>}
      {profile && (
        <>
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-[var(--border-default)]">
              {profile.avatar ? (
                <img src={profile.avatar} alt={`${profile.name} profile`} className="h-16 w-16 rounded-full border-2 border-emerald-500 object-cover" />
              ) : (
                <div aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-500 text-lg font-bold">
                  {profile.name.trim().slice(0, 1).toUpperCase() || 'S'}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-[var(--text-primary)]">{profile.name}</h3>
                <p className="text-xs text-[var(--text-secondary)]">{profile.email}</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {profile.collegeName || profile.universityName || 'Academic affiliation not set'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">Student ID</span>
                <span className="break-all font-semibold text-[var(--text-primary)]">{profile.id}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">Email</span>
                <span className="break-all font-semibold text-[var(--text-primary)]">{profile.email}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">Contact phone</span>
                <span className="font-semibold text-[var(--text-primary)]">{profile.phone || 'Not provided'}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">University</span>
                <span className="font-semibold text-[var(--text-primary)]">{profile.universityName || 'Not set'}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">College</span>
                <span className="font-semibold text-[var(--text-primary)]">{profile.collegeName || 'Not set'}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">Department</span>
                <span className="font-semibold text-[var(--text-primary)]">{profile.departmentName || 'Not set'}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">Account joined</span>
                <span className="font-semibold text-[var(--text-primary)]">{formatDate(profile.joinedDate)}</span>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                <span className="mb-1 block text-[var(--text-muted)]">Account status</span>
                <span className="font-semibold text-[var(--text-primary)]">{profile.status}</span>
              </div>
            </div>
            {profile.bio && <p className="whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{profile.bio}</p>}
          </Card>

          <Card className="p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Batch & Enrollment Details</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Enrollment assignments are managed by your institution.</p>
            </div>
            {profile.enrollments.length ? (
              <div className="space-y-3">
                {profile.enrollments.map((enrollment) => (
                  <div key={enrollment.batchId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{enrollment.batchName}</p>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">Batch ID: {enrollment.batchId}</p>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">Enrolled {formatDate(enrollment.enrolledAt)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No batch enrollment found.</p>
            )}
          </Card>

          {isEditing && (
            <div id="student-profile-editor" ref={editSectionRef} className="scroll-mt-4">
            <Card className="p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Edit Personal Details</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Email and academic enrollment details are managed by your account or institution.
                </p>
              </div>
              <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                <span>Student name</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                <span>Profile photo URL</span>
                <input
                  type="url"
                  maxLength={2048}
                  placeholder="https://example.com/photo.jpg"
                  value={form.avatar}
                  onChange={(event) => setForm((current) => ({ ...current, avatar: event.target.value }))}
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
                <span className="block text-[11px] text-[var(--text-muted)]">Use a public HTTPS image URL.</span>
              </label>
              <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                <span>Contact phone</span>
                <input
                  type="tel"
                  maxLength={40}
                  value={form.phone}
                  onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                  className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                <span>Bio</span>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={form.bio}
                  onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
                  className="w-full resize-y rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
                <span className="block text-right text-[11px] text-[var(--text-muted)]">{form.bio.length}/500</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={isSaving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {isSaving ? 'Saving…' : 'Save profile'}
                </button>
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={isSaving}
                  className="rounded-lg border border-[var(--border-default)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const StudentSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { theme, preference: themePreference, setTheme } = useThemeStore();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [preferences, setPreferences] = useState<Awaited<ReturnType<typeof studentService.getPreferences>> | null>(null);
  const [notificationPreferences, setNotificationPreferences] = useState<StudentNotificationPreferences | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notificationPreferencesSaved, setNotificationPreferencesSaved] = useState(false);
  const [isSavingNotificationPreferences, setIsSavingNotificationPreferences] = useState(false);
  const [emailPreferencesSaved, setEmailPreferencesSaved] = useState(false);
  const [isSavingEmailPreferences, setIsSavingEmailPreferences] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isSigningOutOtherSessions, setIsSigningOutOtherSessions] = useState(false);
  const [isLoadingSecurity, setIsLoadingSecurity] = useState(true);
  const [securityDetails, setSecurityDetails] = useState<{
    emailVerifiedAt: string | null;
    lastSignInAt: string | null;
    sessionExpiresAt: string | null;
  } | null>(null);

  const loadSecurityDetails = useCallback(async () => {
    if (!supabase) {
      setIsLoadingSecurity(false);
      throw new Error('Account security requires a configured Supabase Auth session.');
    }
    setIsLoadingSecurity(true);
    try {
      const [
        { data: userData, error: userError },
        { data: sessionData, error: sessionError },
      ] = await Promise.all([supabase.auth.getUser(), supabase.auth.getSession()]);
      if (userError) throw new Error(userError.message);
      if (sessionError) throw new Error(sessionError.message);
      if (!userData.user || !sessionData.session) {
        throw new Error('Sign in with your student account to manage account security.');
      }

      setSecurityDetails({
        emailVerifiedAt: userData.user.email_confirmed_at || null,
        lastSignInAt: userData.user.last_sign_in_at || null,
        sessionExpiresAt: sessionData.session.expires_at
          ? new Date(sessionData.session.expires_at * 1000).toISOString()
          : null,
      });
    } finally {
      setIsLoadingSecurity(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    studentService.getPreferences().then((value) => {
      if (active) setPreferences(value);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load IDE preferences.');
    });
    studentService.getNotificationPreferences().then((value) => {
      if (active) setNotificationPreferences(value);
    }).catch((loadError: unknown) => {
      if (active) setNotificationError(loadError instanceof Error ? loadError.message : 'Unable to load notification preferences.');
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadSecurityDetails().catch((loadError: unknown) => {
      if (active) setSecurityError(loadError instanceof Error ? loadError.message : 'Unable to load account security details.');
    });
    return () => {
      active = false;
    };
  }, [loadSecurityDetails]);

  const updatePreference = (key: keyof NonNullable<typeof preferences>, value: string | boolean) => {
    setPreferences((current) => current ? { ...current, [key]: value } : current);
    setSaved(false);
  };

  const save = async () => {
    if (!preferences) return;
    setIsSaving(true);
    setError(null);
    setSaved(false);
    try {
      await studentService.updatePreferences(preferences);
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save preferences.');
    } finally {
      setIsSaving(false);
    }
  };

  function updateNotificationPreference<K extends keyof StudentNotificationPreferences>(
    key: K,
    value: StudentNotificationPreferences[K]
  ) {
    setNotificationPreferences((current) => current ? { ...current, [key]: value } : current);
    setNotificationPreferencesSaved(false);
    setEmailPreferencesSaved(false);
  }

  const saveNotificationPreferences = async () => {
    if (!notificationPreferences) return;
    setIsSavingNotificationPreferences(true);
    setNotificationError(null);
    setNotificationPreferencesSaved(false);
    try {
      await studentService.updateNotificationPreferences(notificationPreferences);
      setNotificationPreferencesSaved(true);
    } catch (saveError) {
      setNotificationError(saveError instanceof Error ? saveError.message : 'Unable to save notification preferences.');
    } finally {
      setIsSavingNotificationPreferences(false);
    }
  };

  const saveEmailPreferences = async () => {
    if (!notificationPreferences) return;
    setIsSavingEmailPreferences(true);
    setNotificationError(null);
    setEmailPreferencesSaved(false);
    try {
      await studentService.updateNotificationPreferences(notificationPreferences);
      setEmailPreferencesSaved(true);
    } catch (saveError) {
      setNotificationError(saveError instanceof Error ? saveError.message : 'Unable to save email preferences.');
    } finally {
      setIsSavingEmailPreferences(false);
    }
  };

  const updatePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSecurityError(null);
    setSecurityNotice(null);
    if (newPassword.length < 8) {
      setSecurityError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError('The new passwords do not match.');
      return;
    }
    if (!supabase) {
      setSecurityError('Password updates require a configured Supabase Auth session.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw new Error(sessionError.message);
      if (!sessionData.session) throw new Error('Sign in with your student account to update your password.');
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw new Error(updateError.message);
      setNewPassword('');
      setConfirmPassword('');
      setSecurityNotice('Password updated successfully.');
      loadSecurityDetails().catch((loadError: unknown) => {
        setSecurityError(loadError instanceof Error ? loadError.message : 'Unable to refresh account security details.');
      });
    } catch (passwordError) {
      setSecurityError(passwordError instanceof Error ? passwordError.message : 'Unable to update password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const signOutOtherSessions = async () => {
    if (!supabase) {
      setSecurityError('Session management requires a configured Supabase Auth session.');
      return;
    }
    setIsSigningOutOtherSessions(true);
    setSecurityError(null);
    setSecurityNotice(null);
    try {
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' });
      if (signOutError) throw new Error(signOutError.message);
      setSecurityNotice('Other active sessions have been signed out.');
      loadSecurityDetails().catch((loadError: unknown) => {
        setSecurityError(loadError instanceof Error ? loadError.message : 'Unable to refresh session details.');
      });
    } catch (sessionError) {
      setSecurityError(sessionError instanceof Error ? sessionError.message : 'Unable to sign out other sessions.');
    } finally {
      setIsSigningOutOtherSessions(false);
    }
  };

  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const notificationCategories: {
    key: keyof Pick<StudentNotificationPreferences,
      'liveClassEnabled' | 'assessmentUpcomingEnabled' | 'assignmentDeadlineEnabled'
      | 'assessmentResultsEnabled' | 'assignmentEvaluationEnabled' | 'instructorAnnouncementsEnabled'>;
    label: string;
  }[] = [
    { key: 'liveClassEnabled', label: 'Live class alerts' },
    { key: 'assessmentUpcomingEnabled', label: 'Upcoming assessments' },
    { key: 'assignmentDeadlineEnabled', label: 'Assignment deadlines' },
    { key: 'assessmentResultsEnabled', label: 'Assessment results' },
    { key: 'assignmentEvaluationEnabled', label: 'Assignment evaluations' },
    { key: 'instructorAnnouncementsEnabled', label: 'Instructor announcements' },
  ];

  const emailCategories: {
    key: keyof Pick<StudentNotificationPreferences,
      'emailClassAlertsEnabled' | 'emailAssessmentAlertsEnabled' | 'emailAssignmentAlertsEnabled'
      | 'emailResultsEnabled' | 'emailAnnouncementsEnabled'>;
    label: string;
  }[] = [
    { key: 'emailClassAlertsEnabled', label: 'Live class alerts' },
    { key: 'emailAssessmentAlertsEnabled', label: 'Upcoming assessments' },
    { key: 'emailAssignmentAlertsEnabled', label: 'Assignment deadlines and evaluations' },
    { key: 'emailResultsEnabled', label: 'Assessment results' },
    { key: 'emailAnnouncementsEnabled', label: 'Instructor announcements' },
  ];

  const reminderIntervals: {
    key: keyof Pick<StudentNotificationPreferences,
      'classReminderHours' | 'assessmentReminderHours' | 'assignmentReminderHours'>;
    label: string;
  }[] = [
    { key: 'classReminderHours', label: 'Class reminder window (hours; date-based)' },
    { key: 'assessmentReminderHours', label: 'Assessment reminder (hours before)' },
    { key: 'assignmentReminderHours', label: 'Assignment reminder (hours before)' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Student Settings</h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">Manage appearance, notifications, and account security.</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {notificationError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{notificationError}</p>}
      {securityError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{securityError}</p>}
      {securityNotice && <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{securityNotice}</p>}
      <Card className="p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Appearance</h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Choose a theme or follow your device setting.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            { value: 'light', label: 'Light', description: 'Bright interface', icon: <Sun size={18} className="text-amber-500" /> },
            { value: 'dark', label: 'Dark', description: 'Low-light interface', icon: <Moon size={18} className="text-indigo-400" /> },
            { value: 'system', label: 'System', description: `Follow device (${theme})`, icon: <Monitor size={18} className="text-blue-500" /> },
          ] as const).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setTheme(option.value)}
              aria-pressed={themePreference === option.value}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                themePreference === option.value
                  ? 'border-[var(--border-focus)] bg-[var(--bg-surface-secondary)] ring-1 ring-[var(--border-focus)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)]'
              }`}
            >
              {option.icon}
              <span>
                <span className="block text-sm font-semibold text-[var(--text-primary)]">{option.label}</span>
                <span className="block text-xs text-[var(--text-muted)]">{option.description}</span>
              </span>
            </button>
          ))}
        </div>
      </Card>
      {preferences && (
        <Card className="p-6 space-y-5 text-sm text-[var(--text-secondary)]">
          <label className="block space-y-2 text-[var(--text-primary)]">
            <span>Preferred coding language</span>
            <select
              value={preferences.preferredLanguage}
              onChange={(event) => updatePreference('preferredLanguage', event.target.value)}
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2"
            >
              {['typescript', 'javascript', 'python', 'java', 'cpp'].map((language) => (
                <option key={language} value={language}>{language}</option>
              ))}
            </select>
          </label>
          {([
            ['autocompleteEnabled', 'Enable automatic code completion'],
            ['bracketGuidesEnabled', 'Highlight matching brackets and indent guides'],
            ['successSoundEnabled', 'Play sound on successful test acceptance'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={preferences[key]}
                onChange={(event) => updatePreference(key, event.target.checked)}
                className="rounded accent-current"
              />
              {label}
            </label>
          ))}
          <button type="button" onClick={save} disabled={isSaving} className="rounded-lg bg-[var(--text-primary)] px-4 py-2 text-[var(--bg-canvas)] disabled:opacity-50">
            {isSaving ? 'Saving...' : 'Save preferences'}
          </button>
          {saved && <p role="status" className="text-emerald-600 dark:text-emerald-400">Preferences saved.</p>}
        </Card>
      )}
      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Bell size={17} className="text-blue-500" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Notification Preferences</h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Choose which student alerts you receive and when reminders are generated.
            </p>
          </div>
        </div>
        {notificationPreferences && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {notificationCategories.map(({ key, label }) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={notificationPreferences[key]}
                    onChange={(event) => updateNotificationPreference(key, event.target.checked)}
                    className="accent-blue-600"
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {reminderIntervals.map(({ key, label }) => (
                <label key={key} className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <span>{label}</span>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    step={1}
                    value={notificationPreferences[key]}
                    onChange={(event) => updateNotificationPreference(key, Number(event.target.value))}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-[var(--text-primary)]"
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Reminder intervals: 1–168 hours. Reminders are synchronized when Notifications loads or regains focus; class timing uses the scheduled date.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={saveNotificationPreferences}
                disabled={isSavingNotificationPreferences}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {isSavingNotificationPreferences ? 'Saving…' : 'Save notification preferences'}
              </button>
              {notificationPreferencesSaved && (
                <span role="status" className="inline-flex items-center gap-1 text-xs text-emerald-600">
                  <Check size={13} /> Notification preferences saved.
                </span>
              )}
            </div>
          </>
        )}
      </Card>
      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Mail size={17} className="text-blue-500" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Email Preferences</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Choose the categories you would like to receive by email.
            </p>
          </div>
        </div>
        {notificationPreferences && (
          <>
            <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={notificationPreferences.emailNotificationsEnabled}
                onChange={(event) => updateNotificationPreference('emailNotificationsEnabled', event.target.checked)}
                className="mt-0.5 accent-blue-600"
              />
              <span>
                Enable email notifications
                <span className="mt-0.5 block text-xs text-[var(--text-muted)]">Master switch for all email categories.</span>
              </span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              {emailCategories.map(({ key, label }) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={notificationPreferences[key]}
                    disabled={!notificationPreferences.emailNotificationsEnabled}
                    onChange={(event) => updateNotificationPreference(key, event.target.checked)}
                    className="accent-blue-600 disabled:opacity-50"
                  />
                  {label}
                </label>
              ))}
            </div>
            <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-[var(--text-secondary)]">
              Email delivery is not configured in this deployment. These choices are saved, but email alerts will not be sent until a delivery service is connected.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={saveEmailPreferences}
                disabled={isSavingEmailPreferences}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {isSavingEmailPreferences ? 'Saving…' : 'Save email preferences'}
              </button>
              {emailPreferencesSaved && <span role="status" className="text-xs text-emerald-600">Email preferences saved.</span>}
            </div>
          </>
        )}
      </Card>
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock size={17} className="text-blue-500" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Password Management</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">Update the password for your student account.</p>
          </div>
        </div>
        <form onSubmit={updatePassword} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <span>New password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <span>Confirm new password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={isUpdatingPassword || !supabase}
            className="rounded-lg border border-[var(--border-default)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
          >
            {isUpdatingPassword ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </Card>
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-emerald-500" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Account Security</h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Authentication and active session details.</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-600">
            {securityDetails ? 'Session active' : isLoadingSecurity ? 'Checking…' : 'Unavailable'}
          </span>
        </div>
        {securityDetails && (
          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
              <span className="mb-1 block text-[var(--text-muted)]">Account email</span>
              <span className="font-semibold text-[var(--text-primary)]">{user?.email || 'Unavailable'}</span>
            </div>
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
              <span className="mb-1 block text-[var(--text-muted)]">Email verification</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {securityDetails.emailVerifiedAt ? `Verified ${new Date(securityDetails.emailVerifiedAt).toLocaleDateString()}` : 'Not verified'}
              </span>
            </div>
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
              <span className="mb-1 block text-[var(--text-muted)]">Last sign-in</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {securityDetails.lastSignInAt ? new Date(securityDetails.lastSignInAt).toLocaleString() : 'Not available'}
              </span>
            </div>
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-secondary)] p-3">
              <span className="mb-1 block text-[var(--text-muted)]">Current session expires</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {securityDetails.sessionExpiresAt ? new Date(securityDetails.sessionExpiresAt).toLocaleString() : 'Not available'}
              </span>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2 border-t border-[var(--border-default)] pt-4">
          <button
            type="button"
            onClick={signOutOtherSessions}
            disabled={isSigningOutOtherSessions || !securityDetails}
            className="rounded-lg border border-[var(--border-default)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
          >
            {isSigningOutOtherSessions ? 'Signing out…' : 'Sign out other sessions'}
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </Card>
    </div>
  );
};
