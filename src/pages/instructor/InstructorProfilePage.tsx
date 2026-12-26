import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Building2,
  CheckCircle2,
  GraduationCap,
  Layers,
  Mail,
  Phone,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLiveClassStore } from '@/stores/useLiveClassStore';
import {
  InstructorBatchDetails,
  instructorService,
} from '@/services/instructorService';

export const InstructorProfilePage: React.FC = () => {
  const { user, updateUserProfile } = useAuthStore();
  const { classes } = useLiveClassStore();

  const [batches, setBatches] = useState<InstructorBatchDetails[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [designation, setDesignation] = useState(
    (user as { designation?: string } | null)?.designation || 'Faculty Instructor'
  );
  const [bio, setBio] = useState(user?.bio || '');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setAvatar(user.avatar || '');
    setDesignation((user as { designation?: string })?.designation || 'Faculty Instructor');
    setBio(user.bio || '');

    instructorService
      .getAssignedBatches(user, classes)
      .then((res) => setBatches(res.batches))
      .finally(() => setLoadingBatches(false));
  }, [user, classes]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      await instructorService.updateInstructorProfile(user, {
        name,
        phone,
        bio,
        avatar,
        designation,
      });
      updateUserProfile({
        name: name.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        avatar: avatar.trim(),
        ...(designation.trim() ? ({ designation: designation.trim() } as any) : {}),
      });
      setSavedNotice('Profile changes saved successfully.');
      setTimeout(() => setSavedNotice(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Unable to update instructor profile.');
    } finally {
      setSaving(false);
    }
  };

  const avatarPreview =
    avatar ||
    `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || 'Faculty')}`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={avatarPreview}
              alt={name || 'Instructor'}
              className="w-16 h-16 rounded-2xl border border-[var(--border-default)] object-cover bg-[var(--bg-surface-secondary)]"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-[var(--text-primary)]">{name || 'Instructor'}</h2>
                <Badge variant="primary" size="sm">
                  {user?.role || 'INSTRUCTOR'}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {designation}
                {user?.departmentName ? ` · ${user.departmentName}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  {user?.email}
                </span>
                {user?.collegeName && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    {user.collegeName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Link to="/instructor/settings">
            <Button variant="outline" size="sm">
              Security & Settings
            </Button>
          </Link>
        </div>
      </Card>

      {savedNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editable Personal Info */}
        <Card className="p-6 lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle>Personal & Contact Information</CardTitle>
          </CardHeader>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                icon={<UserIcon className="w-4 h-4 text-[var(--text-muted)]" />}
                required
              />
              <Input
                label="Designation"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                icon={<Award className="w-4 h-4 text-[var(--text-muted)]" />}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Contact Phone"
                placeholder="+1 (555) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                icon={<Phone className="w-4 h-4 text-[var(--text-muted)]" />}
              />
              <Input
                label="Profile Photo URL"
                placeholder="https://..."
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Academic Bio & Research Focus
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Brief biography and core subjects taught..."
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                <Save className="w-4 h-4" />
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        {/* Read-Only Institutional Affiliation */}
        <Card className="p-6 space-y-4">
          <CardHeader className="pb-2">
            <CardTitle>Department & Institution</CardTitle>
          </CardHeader>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5" /> Faculty ID
              </span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">{user?.id}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" /> Institutional Email
              </span>
              <span className="font-semibold text-[var(--text-primary)] truncate max-w-[160px]">
                {user?.email}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5" /> Department
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {user?.departmentName || 'Assigned by Admin'}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--border-default)]">
              <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> College
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {user?.collegeName || 'Assigned by Admin'}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-[var(--text-muted)]">Joined Date</span>
              <span className="font-mono text-[var(--text-primary)]">{user?.joinedDate || '—'}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Assigned Courses & Batches */}
      <Card className="p-6 space-y-4">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle>Assigned Courses & Batches</CardTitle>
          <Link to="/instructor/batches">
            <Button variant="ghost" size="sm">
              Manage Batches <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </CardHeader>

        {loadingBatches ? (
          <div className="space-y-3">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        ) : batches.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-[var(--border-default)] rounded-xl">
            <Layers className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-2" />
            <p className="text-xs text-[var(--text-secondary)]">No batches assigned to this profile.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {batches.map((batch) => (
              <div
                key={batch.id}
                className="p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)] truncate">{batch.name}</span>
                    <Badge variant="outline" size="sm" className="font-mono shrink-0">
                      {batch.code}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {batch.programTrack} · {batch.academicTerm}
                  </p>
                </div>
                <Badge variant={batch.status === 'ACTIVE' ? 'success' : 'outline'} size="sm">
                  {batch.enrolledStudents.length || batch.studentCount} students
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
