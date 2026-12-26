import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CalendarClock,
  Check,
  Edit3,
  Layers,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  InstructorAnnouncement,
  instructorService,
} from '@/services/instructorService';
import { Batch } from '@/types';
import { formatDate } from '@/lib/utils';

export const InstructorAnnouncementsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [announcements, setAnnouncements] = useState<InstructorAnnouncement[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED'>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<InstructorAnnouncement | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [publishMode, setPublishMode] = useState<'PUBLISHED' | 'SCHEDULED'>('PUBLISHED');
  const [publishAt, setPublishAt] = useState(new Date().toISOString().slice(0, 16));
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await instructorService.getAnnouncements(user);
      setAnnouncements(res.announcements);
      setBatches(res.batches);
    } catch (err: any) {
      setError(err?.message || 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return announcements.filter((a) => {
      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchesSearch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q) ||
        a.batchNames.some((b) => b.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [announcements, statusFilter, search]);

  const openCreateModal = () => {
    setEditing(null);
    setActionError(null);
    setTitle('');
    setMessage('');
    setSelectedBatchIds(batches[0] ? [batches[0].id] : []);
    setPublishMode('PUBLISHED');
    setPublishAt(new Date().toISOString().slice(0, 16));
    setNotifyStudents(true);
    setIsModalOpen(true);
  };

  const openEditModal = (ann: InstructorAnnouncement) => {
    setEditing(ann);
    setActionError(null);
    setTitle(ann.title);
    setMessage(ann.message);
    setSelectedBatchIds(ann.batchIds);
    setPublishMode(ann.status === 'SCHEDULED' ? 'SCHEDULED' : 'PUBLISHED');
    setPublishAt(ann.publishAt.slice(0, 16));
    setIsModalOpen(true);
  };

  const toggleBatch = (id: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title.trim() || !message.trim() || selectedBatchIds.length === 0) {
      setActionError('Please enter title, message, and select at least one assigned batch.');
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      if (editing) {
        await instructorService.updateAnnouncement(user, editing.id, {
          title: title.trim(),
          message: message.trim(),
          batchIds: selectedBatchIds,
          batchNames: selectedBatchIds.map(
            (bid) => batches.find((b) => b.id === bid)?.name || bid
          ),
          status: publishMode,
          publishAt: new Date(publishAt).toISOString(),
        });
      } else {
        await instructorService.createAnnouncement(user, {
          title: title.trim(),
          message: message.trim(),
          batchIds: selectedBatchIds,
          status: publishMode,
          publishAt: publishMode === 'SCHEDULED' ? publishAt : undefined,
          notifyStudents,
        });
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to save announcement.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (ann: InstructorAnnouncement) => {
    if (!user) return;
    const nextStatus = ann.status === 'ARCHIVED' ? 'PUBLISHED' : 'ARCHIVED';
    try {
      await instructorService.updateAnnouncement(user, ann.id, { status: nextStatus });
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Unable to update announcement status.');
    }
  };

  const handleDelete = async (ann: InstructorAnnouncement) => {
    if (!user) return;
    if (!window.confirm(`Delete announcement "${ann.title}"?`)) return;
    try {
      await instructorService.deleteAnnouncement(user, ann.id);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Unable to delete announcement.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Announcements & Communication
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Broadcast immediate or scheduled notices exclusively to your assigned batches.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal} disabled={batches.length === 0}>
          <Plus className="w-4 h-4" />
          New Announcement
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs">
          <Input
            placeholder="Search announcements..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED'] as const).map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </Button>
          ))}
          <Button variant="ghost" size="icon" onClick={loadData} title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
          <Button variant="primary" size="sm" onClick={loadData}>
            Retry
          </Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Megaphone className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No announcements yet</p>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {batches.length === 0
              ? 'No batches are assigned to your faculty account yet.'
              : 'Create an announcement to notify students in one or more of your assigned batches.'}
          </p>
          {batches.length > 0 && (
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              Post Announcement
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((ann) => (
            <Card key={ann.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        ann.status === 'PUBLISHED'
                          ? 'success'
                          : ann.status === 'SCHEDULED'
                          ? 'primary'
                          : 'outline'
                      }
                      size="sm"
                    >
                      {ann.status === 'SCHEDULED' && <CalendarClock className="w-3 h-3" />}
                      {ann.status}
                    </Badge>
                    {ann.batchNames.map((name) => (
                      <Badge key={name} variant="outline" size="sm">
                        <Layers className="w-3 h-3" />
                        {name}
                      </Badge>
                    ))}
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{ann.title}</h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => openEditModal(ann)}>
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleArchiveToggle(ann)}>
                    <Archive className="w-3.5 h-3.5" />
                    {ann.status === 'ARCHIVED' ? 'Restore' : 'Archive'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(ann)}
                    className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                    title="Delete announcement"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                {ann.message}
              </p>

              <div className="pt-2 border-t border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-mono">
                <span>Posted by {ann.authorName}</span>
                <span>
                  {ann.status === 'SCHEDULED' ? 'Scheduled for ' : 'Published '}
                  {formatDate(ann.publishAt)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Create Batch Announcement'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {actionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400">
              {actionError}
            </div>
          )}

          <Input
            label="Announcement Title"
            placeholder="E.g., Live Doubt Session & Lab Deadline Reminder"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Target Assigned Batches
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {batches.map((b) => {
                const active = selectedBatchIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBatch(b.id)}
                    className={`p-2.5 rounded-xl border text-left text-xs flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface-secondary)] border-[var(--border-focus)] ring-1 ring-[var(--border-focus)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-default)]'
                    }`}
                  >
                    <span className="font-semibold text-[var(--text-primary)] truncate">
                      {b.code} — {b.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Message
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your announcement for students..."
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Delivery Timing
              </label>
              <select
                value={publishMode}
                onChange={(e) => setPublishMode(e.target.value as 'PUBLISHED' | 'SCHEDULED')}
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="PUBLISHED">Publish Immediately</option>
                <option value="SCHEDULED">Schedule for Later</option>
              </select>
            </div>

            {publishMode === 'SCHEDULED' && (
              <Input
                label="Publish Date & Time"
                type="datetime-local"
                value={publishAt}
                onChange={(e) => setPublishAt(e.target.value)}
                required
              />
            )}
          </div>

          {!editing && (
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={notifyStudents}
                onChange={(e) => setNotifyStudents(e.target.checked)}
              />
              Send in-app notification to students immediately upon publish
            </label>
          )}

          <div className="pt-3 flex justify-end gap-2 border-t border-[var(--border-default)]">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={saving}>
              <Send className="w-3.5 h-3.5" />
              {editing ? 'Save Changes' : publishMode === 'SCHEDULED' ? 'Schedule Notice' : 'Publish Now'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
