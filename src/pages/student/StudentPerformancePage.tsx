import React, { useEffect, useState } from 'react';
import { Award, CalendarDays, Flame, Sparkles, Zap } from 'lucide-react';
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
import { studentService, StudentPerformanceData } from '@/services/studentService';
import { useThemeStore } from '@/stores/useThemeStore';
import { formatDate } from '@/lib/utils';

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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    studentService.getNotifications().then(setNotifications).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load announcements.');
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Notifications & Announcements</h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
          Published announcements for your enrolled batches.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="space-y-3">
        {notifications.map((notification) => (
          <Card key={notification.id} className="p-4">
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{notification.title}</h4>
            <p className="text-xs text-[var(--text-secondary)] mt-1">{notification.message}</p>
            <time className="block text-[11px] text-[var(--text-muted)] font-mono mt-3">
              {formatDate(notification.createdAt)}
            </time>
          </Card>
        ))}
        {!error && notifications.length === 0 && (
          <p className="text-sm text-[var(--text-muted)]">There are no published announcements for your batches.</p>
        )}
      </div>
    </div>
  );
};

export const StudentProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof studentService.getProfile>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    studentService.getProfile().then(setProfile).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your profile.');
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Learner Profile</h2>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {profile && (
        <Card className="p-6 space-y-5">
          <div className="flex items-center gap-4 pb-4 border-b border-[var(--border-default)]">
            {profile.avatar ? (
              <img src={profile.avatar} alt="" className="w-16 h-16 rounded-full object-cover border-2 border-emerald-500" />
            ) : (
              <div aria-hidden="true" className="w-16 h-16 rounded-full border-2 border-emerald-500 flex items-center justify-center text-lg font-bold">
                {profile.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">{profile.name}</h3>
              <p className="text-xs text-[var(--text-secondary)]">{profile.email}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">{profile.collegeName || profile.universityName || 'Academic affiliation not set'}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-lg border border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] block mb-1">Department</span>
              <span className="font-semibold text-[var(--text-primary)]">{profile.departmentName || 'Not set'}</span>
            </div>
            <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-lg border border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] block mb-1">Enrolled batches</span>
              <span className="font-semibold text-[var(--text-primary)]">{profile.batchName || 'No batch enrollment'}</span>
            </div>
            <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-lg border border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] block mb-1">Joined</span>
              <span className="font-semibold text-[var(--text-primary)]">{formatDate(profile.joinedDate)}</span>
            </div>
            <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-lg border border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] block mb-1">Status</span>
              <span className="font-semibold text-[var(--text-primary)]">{profile.status}</span>
            </div>
          </div>
          {profile.bio && <p className="text-sm text-[var(--text-secondary)]">{profile.bio}</p>}
        </Card>
      )}
    </div>
  );
};

export const StudentSettingsPage: React.FC = () => {
  const [preferences, setPreferences] = useState<Awaited<ReturnType<typeof studentService.getPreferences>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    studentService.getPreferences().then(setPreferences).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load preferences.');
    });
  }, []);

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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">IDE & Account Preferences</h2>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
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
    </div>
  );
};
