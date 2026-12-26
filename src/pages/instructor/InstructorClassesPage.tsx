import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  Clock,
  Edit3,
  Layers,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Video,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLiveClassStore } from '@/stores/useLiveClassStore';
import { instructorService } from '@/services/instructorService';
import { Batch, ClassSession } from '@/types';

interface ClassFormState {
  batchId: string;
  title: string;
  topic: string;
  description: string;
  date: string;
  time: string;
  durationMinutes: number;
  meetUrl: string;
}

const DEFAULT_FORM: ClassFormState = {
  batchId: '',
  title: '',
  topic: '',
  description: '',
  date: new Date().toISOString().split('T')[0],
  time: '10:00 AM',
  durationMinutes: 60,
  meetUrl: '',
};

export const InstructorClassesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { classes: liveRooms, startLiveClass } = useLiveClassStore();

  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED'
  >('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSession | null>(null);
  const [form, setForm] = useState<ClassFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const loadSchedule = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const result = await instructorService.getClassSessions(user, liveRooms);
      setSessions(result.sessions);
      setBatches(result.batches);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your class schedule.');
    } finally {
      setLoading(false);
    }
  }, [user, liveRooms]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const matchesBatch = batchFilter === 'ALL' || s.batchId === batchFilter;
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.batchName.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q));
      return matchesStatus && matchesBatch && matchesSearch;
    });
  }, [sessions, statusFilter, batchFilter, search]);

  const openCreateModal = () => {
    setEditingSession(null);
    setActionError(null);
    setForm({
      ...DEFAULT_FORM,
      batchId: batches[0]?.id || '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (cls: ClassSession) => {
    setEditingSession(cls);
    setActionError(null);
    setForm({
      batchId: cls.batchId,
      title: cls.title,
      topic: '',
      description: cls.description || '',
      date: cls.date,
      time: cls.time,
      durationMinutes: cls.durationMinutes,
      meetUrl: cls.meetUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.batchId || !form.title.trim()) {
      setActionError('Please select an assigned batch and enter a class title.');
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      if (editingSession) {
        const targetBatch = batches.find((b) => b.id === form.batchId);
        await instructorService.updateClassSession(user, editingSession.id, {
          batchId: form.batchId,
          batchName: targetBatch?.name || editingSession.batchName,
          title: form.title.trim(),
          topic: form.topic.trim(),
          description: form.description.trim(),
          date: form.date,
          time: form.time.trim(),
          durationMinutes: Number(form.durationMinutes) || 60,
          meetUrl: form.meetUrl.trim() || undefined,
        });
      } else {
        await instructorService.createClassSession(user, {
          ...form,
          durationMinutes: Number(form.durationMinutes) || 60,
        });
      }
      setIsModalOpen(false);
      await loadSchedule();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to save class session.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSession = async (cls: ClassSession) => {
    if (!user) return;
    if (!window.confirm(`Cancel "${cls.title}" scheduled for ${formatDate(cls.date)}?`)) return;
    try {
      await instructorService.updateClassSession(user, cls.id, { status: 'CANCELLED' });
      await loadSchedule();
    } catch (err: any) {
      setError(err?.message || 'Failed to cancel class session.');
    }
  };

  const handleMarkCompleted = async (cls: ClassSession) => {
    if (!user) return;
    try {
      await instructorService.updateClassSession(user, cls.id, { status: 'COMPLETED' });
      await loadSchedule();
    } catch (err: any) {
      setError(err?.message || 'Failed to update class status.');
    }
  };

  const handleLaunchLive = (cls: ClassSession) => {
    const existingRoom = liveRooms.find((r) => r.id === cls.id);
    if (existingRoom) {
      navigate(`/instructor/live-classroom/${existingRoom.id}`);
      return;
    }
    const createdRoom = startLiveClass({
      id: cls.id,
      batchId: cls.batchId,
      batchName: cls.batchName,
      title: cls.title,
      topic: cls.description || cls.title,
      description: cls.description || '',
      instructorId: user?.id || '',
      instructorName: user?.name || 'Instructor',
      instructorAvatar: user?.avatar || '',
      durationMinutes: cls.durationMinutes,
    });
    navigate(`/instructor/live-classroom/${createdRoom.id}`);
  };

  const upcomingCount = sessions.filter((s) => s.status === 'SCHEDULED' || s.status === 'LIVE').length;
  const completedCount = sessions.filter((s) => s.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Class Schedule Management
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Schedule, edit, cancel, and launch live sessions exclusively for your assigned batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/instructor/attendance">
            <Button variant="outline" size="sm">
              <CalendarCheck className="w-4 h-4" />
              Attendance Ledger
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={openCreateModal} disabled={batches.length === 0}>
            <Plus className="w-4 h-4" />
            Schedule Class
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="w-full md:max-w-xs">
            <Input
              placeholder="Search sessions by title or batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              aria-label="Filter by assigned batch"
              className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
            >
              <option value="ALL">All Assigned Batches ({batches.length})</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>

            <Button variant="ghost" size="icon" onClick={loadSchedule} title="Refresh schedule">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED'] as const).map((status) => (
              <Button
                key={status}
                variant={statusFilter === status ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </Button>
            ))}
          </div>
          <div className="text-xs text-[var(--text-muted)] font-mono">
            {upcomingCount} upcoming · {completedCount} completed
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
          <Button variant="primary" size="sm" onClick={loadSchedule}>
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
        </Card>
      ) : filteredSessions.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Calendar className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No classes match your filters</p>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {batches.length === 0
              ? 'You do not have any assigned batches yet. Once assigned, you can schedule sessions here.'
              : 'Create a new scheduled class for one of your assigned batches or clear your current filters.'}
          </p>
          {batches.length > 0 && (
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              Schedule Class
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSessions.map((cls) => (
            <Card key={cls.id} className="p-5 flex flex-col justify-between gap-4" hoverable>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant={
                      cls.status === 'LIVE'
                        ? 'success'
                        : cls.status === 'SCHEDULED'
                        ? 'primary'
                        : cls.status === 'CANCELLED'
                        ? 'danger'
                        : 'outline'
                    }
                    size="sm"
                  >
                    {cls.status === 'LIVE' && <Radio className="w-3 h-3 animate-pulse" />}
                    {cls.status}
                  </Badge>
                  <span className="text-xs font-mono text-[var(--text-muted)]">
                    {cls.durationMinutes} mins
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{cls.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    {cls.batchName}
                  </p>
                </div>

                {cls.description && (
                  <p className="text-xs text-[var(--text-muted)] line-clamp-2">{cls.description}</p>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-[var(--border-default)]">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)] font-mono">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDate(cls.date)} · {cls.time}
                  </span>
                  {typeof cls.attendanceCount === 'number' && cls.totalStudents ? (
                    <span>
                      {cls.attendanceCount}/{cls.totalStudents} attended
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(cls.status === 'SCHEDULED' || cls.status === 'LIVE') && (
                    <Button variant="primary" size="sm" onClick={() => handleLaunchLive(cls)}>
                      <Video className="w-3.5 h-3.5" />
                      {cls.status === 'LIVE' ? 'Rejoin Live' : 'Launch Live'}
                    </Button>
                  )}

                  {cls.status === 'SCHEDULED' && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openEditModal(cls)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleMarkCompleted(cls)}>
                        Complete
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCancelSession(cls)}
                        className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Class Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSession ? 'Edit Class Session' : 'Schedule New Class Session'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {actionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400">
              {actionError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Assigned Batch
            </label>
            <select
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              required
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
            >
              <option value="" disabled>
                Select assigned batch
              </option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Session Title"
            placeholder="E.g., Dynamic Programming & Memoization Workshop"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Agenda / Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Topics covered, prerequisites, and exercises..."
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Date"
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
            <Input
              label="Start Time"
              placeholder="10:00 AM"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              required
            />
            <Input
              label="Duration (mins)"
              type="number"
              min={15}
              max={300}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              required
            />
          </div>

          <Input
            label="Meeting Link (Optional)"
            placeholder="https://meet.jit.si/..."
            value={form.meetUrl}
            onChange={(e) => setForm({ ...form, meetUrl: e.target.value })}
          />

          <div className="pt-3 flex justify-end gap-2 border-t border-[var(--border-default)]">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" isLoading={saving}>
              {editingSession ? 'Save Changes' : 'Schedule Session'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
