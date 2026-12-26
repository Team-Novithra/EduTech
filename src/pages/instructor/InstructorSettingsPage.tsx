import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Lock,
  LogOut,
  Mail,
  Moon,
  Save,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  InstructorPreferences,
  instructorService,
} from '@/services/instructorService';

export const InstructorSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  const [prefs, setPrefs] = useState<InstructorPreferences>({
    emailOnSubmission: true,
    proctorChime: true,
    announcementDigest: true,
  });
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    instructorService
      .getPreferences(user)
      .then(setPrefs)
      .finally(() => setLoadingPrefs(false));
  }, [user]);

  const handleSavePreferences = async () => {
    if (!user) return;
    setSavingPrefs(true);
    setError(null);
    setNotice(null);
    try {
      await instructorService.savePreferences(user, prefs);
      setNotice('Notification and email preferences saved.');
      setTimeout(() => setNotice(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Unable to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setError('Password updates require an active Supabase Auth session.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setError('Sign in with your email account to update your password.');
        return;
      }
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) throw new Error(updateErr.message);
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Account password updated successfully.');
    } catch (err: any) {
      setError(err?.message || 'Unable to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
          Instructor Settings & Security
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
          Manage theme appearance, notification & email preferences, account security, and session access.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Theme Preferences */}
      <Card className="p-6 space-y-4">
        <CardHeader className="pb-2">
          <CardTitle>Appearance (Dark & Light Theme)</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-4 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
              theme === 'light'
                ? 'bg-[var(--bg-surface-secondary)] border-[var(--border-focus)] ring-1 ring-[var(--border-focus)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-hover)]'
            }`}
          >
            <Sun className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">Light Mode</p>
              <p className="text-xs text-[var(--text-muted)]">High-contrast daylight workspace</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
              theme === 'dark'
                ? 'bg-[var(--bg-surface-secondary)] border-[var(--border-focus)] ring-1 ring-[var(--border-focus)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-hover)]'
            }`}
          >
            <Moon className="w-5 h-5 text-indigo-400" />
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">Dark Mode</p>
              <p className="text-xs text-[var(--text-muted)]">Low-glare coding & proctoring UI</p>
            </div>
          </button>
        </div>
      </Card>

      {/* Notification & Email Preferences */}
      <Card className="p-6 space-y-4">
        <CardHeader className="pb-2">
          <CardTitle>Notifications & Email Preferences</CardTitle>
        </CardHeader>

        {loadingPrefs ? (
          <Skeleton className="h-28 rounded-xl" />
        ) : (
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] cursor-pointer">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[var(--text-secondary)] mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    Email alerts on student assessment & assignment submissions
                  </p>
                  <p className="text-[var(--text-muted)]">Receive instant notification emails when turn-ins arrive</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.emailOnSubmission}
                onChange={(e) => setPrefs({ ...prefs, emailOnSubmission: e.target.checked })}
                className="w-4 h-4 accent-neutral-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] cursor-pointer">
              <div className="flex items-start gap-2.5">
                <Bell className="w-4 h-4 text-[var(--text-secondary)] mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    Real-time audible chime on proctoring violation
                  </p>
                  <p className="text-[var(--text-muted)]">Sound cue during live monitored exams</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.proctorChime}
                onChange={(e) => setPrefs({ ...prefs, proctorChime: e.target.checked })}
                className="w-4 h-4 accent-neutral-600"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] cursor-pointer">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[var(--text-secondary)] mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    Weekly batch summary & announcement digest
                  </p>
                  <p className="text-[var(--text-muted)]">Weekly digest of cohort attendance & pass rates</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.announcementDigest}
                onChange={(e) => setPrefs({ ...prefs, announcementDigest: e.target.checked })}
                className="w-4 h-4 accent-neutral-600"
              />
            </label>

            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={handleSavePreferences} isLoading={savingPrefs}>
                <Save className="w-4 h-4" />
                Save Preferences
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Account Security */}
      <Card className="p-6 space-y-4">
        <CardHeader className="pb-2">
          <CardTitle>Account Security</CardTitle>
        </CardHeader>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="New Password"
              type="password"
              placeholder="Minimum 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              icon={<Lock className="w-4 h-4 text-[var(--text-muted)]" />}
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              icon={<Lock className="w-4 h-4 text-[var(--text-muted)]" />}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="outline" size="sm" isLoading={updatingPassword}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {/* Session Management & Logout */}
      <Card className="p-6 space-y-4">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle>Session Management</CardTitle>
          <Badge variant="success" size="sm">
            <ShieldCheck className="w-3 h-3" /> Active Session
          </Badge>
        </CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] text-xs">
          <div className="space-y-0.5">
            <p className="font-bold text-[var(--text-primary)]">{user?.name}</p>
            <p className="text-[var(--text-muted)]">
              {user?.email} · Role: <span className="font-mono">{user?.role}</span>
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={handleLogout}>
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
};
