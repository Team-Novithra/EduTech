import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Assignment, AssignmentSubmission, Batch } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';

interface AssignmentFormState {
  batchId: string;
  title: string;
  description: string;
  dueDate: string;
  totalPoints: number;
  status: 'ACTIVE' | 'DRAFT' | 'CLOSED';
  tagsStr: string;
}

const DEFAULT_ASG_FORM: AssignmentFormState = {
  batchId: '',
  title: '',
  description: '',
  dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  totalPoints: 100,
  status: 'ACTIVE',
  tagsStr: 'Coding Lab, Algorithms',
};

export const InstructorAssignmentsPage: React.FC = () => {
  const { user } = useAuthStore();

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DRAFT' | 'CLOSED'>('ALL');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingAsg, setEditingAsg] = useState<Assignment | null>(null);
  const [form, setForm] = useState<AssignmentFormState>(DEFAULT_ASG_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [evaluatingSubId, setEvaluatingSubId] = useState<string | null>(null);
  const [gradeInput, setGradeInput] = useState<number>(0);
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [grading, setGrading] = useState(false);

  const loadAssignments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await instructorService.getScopedAssignments(user);
      setAssignments(res.assignments);
      setSubmissions(res.submissions);
      setBatches(res.batches);
    } catch (err: any) {
      setError(err?.message || 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      const matchesBatch = batchFilter === 'ALL' || a.batchId === batchFilter;
      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchesSearch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.batchName.toLowerCase().includes(q);
      return matchesBatch && matchesStatus && matchesSearch;
    });
  }, [assignments, batchFilter, statusFilter, search]);

  const submissionsByAssignment = useMemo(() => {
    const map = new Map<string, AssignmentSubmission[]>();
    submissions.forEach((s) => {
      const existing = map.get(s.assignmentId) || [];
      existing.push(s);
      map.set(s.assignmentId, existing);
    });
    return map;
  }, [submissions]);

  const openCreateModal = () => {
    setEditingAsg(null);
    setActionError(null);
    setForm({
      ...DEFAULT_ASG_FORM,
      batchId: batches[0]?.id || '',
    });
    setIsCreateOpen(true);
  };

  const openEditModal = (asg: Assignment) => {
    setEditingAsg(asg);
    setActionError(null);
    setForm({
      batchId: asg.batchId,
      title: asg.title,
      description: asg.description,
      dueDate: asg.dueDate.split('T')[0],
      totalPoints: asg.totalPoints,
      status: asg.status,
      tagsStr: asg.tags.join(', '),
    });
    setIsCreateOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.batchId || !form.title.trim()) {
      setActionError('Please select an assigned batch and enter an assignment title.');
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      const tags = form.tagsStr
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (editingAsg) {
        const targetBatch = batches.find((b) => b.id === form.batchId);
        await instructorService.updateScopedAssignment(user, editingAsg.id, {
          batchId: form.batchId,
          batchName: targetBatch?.name || editingAsg.batchName,
          title: form.title.trim(),
          description: form.description.trim(),
          dueDate: form.dueDate,
          totalPoints: Number(form.totalPoints) || 100,
          status: form.status,
          tags,
        });
      } else {
        await instructorService.createScopedAssignment(user, {
          batchId: form.batchId,
          title: form.title.trim(),
          description: form.description.trim(),
          dueDate: form.dueDate,
          totalPoints: Number(form.totalPoints) || 100,
          status: form.status,
          tags,
        });
      }
      setIsCreateOpen(false);
      await loadAssignments();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to save assignment.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (asg: Assignment) => {
    if (!user) return;
    if (!window.confirm(`Delete assignment "${asg.title}"?`)) return;
    try {
      await instructorService.deleteScopedAssignment(user, asg.id);
      await loadAssignments();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete assignment.');
    }
  };

  const startEvaluating = (sub: AssignmentSubmission) => {
    setEvaluatingSubId(sub.id);
    setGradeInput(typeof sub.grade === 'number' ? sub.grade : sub.maxGrade);
    setFeedbackInput(sub.feedback || '');
  };

  const handleEvaluateSubmit = async (e: React.FormEvent, sub: AssignmentSubmission) => {
    e.preventDefault();
    if (!user) return;
    setGrading(true);
    try {
      await instructorService.evaluateAssignmentSubmission(
        user,
        sub.id,
        Math.min(Math.max(0, Number(gradeInput) || 0), sub.maxGrade),
        feedbackInput
      );
      setEvaluatingSubId(null);
      await loadAssignments();
    } catch (err: any) {
      setError(err?.message || 'Failed to evaluate submission.');
    } finally {
      setGrading(false);
    }
  };

  const activeSubmissions = selectedAssignment
    ? submissionsByAssignment.get(selectedAssignment.id) || []
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Assignment Management
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Create coding assignments for your assigned batches, inspect turn-ins, and award marks & feedback.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal} disabled={batches.length === 0}>
          <Plus className="w-4 h-4" />
          Create Assignment
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs">
          <Input
            placeholder="Search assignments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            aria-label="Filter assignments by batch"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
          >
            <option value="ALL">All Assigned Batches ({batches.length})</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          {(['ALL', 'ACTIVE', 'DRAFT', 'CLOSED'] as const).map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </Button>
          ))}

          <Button variant="ghost" size="icon" onClick={loadAssignments} title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </Button>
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
          <Button variant="primary" size="sm" onClick={loadAssignments}>
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
        </Card>
      ) : filteredAssignments.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <FileText className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No assignments found</p>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {batches.length === 0
              ? 'No batches are assigned to your account yet.'
              : 'Publish a coding assignment for one of your assigned batches to begin collecting submissions.'}
          </p>
          {batches.length > 0 && (
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              Create Assignment
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAssignments.map((asg) => {
            const asgSubs = submissionsByAssignment.get(asg.id) || [];
            const pendingCount = asgSubs.filter((s) => s.status !== 'GRADED').length;
            return (
              <Card key={asg.id} className="p-5 flex flex-col justify-between space-y-4" hoverable>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge
                      variant={
                        asg.status === 'ACTIVE'
                          ? 'success'
                          : asg.status === 'DRAFT'
                          ? 'warning'
                          : 'outline'
                      }
                      size="sm"
                    >
                      {asg.status}
                    </Badge>
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {asg.totalPoints} PTS
                    </span>
                  </div>
                  <div>
                    <h3 className="font-bold text-[var(--text-primary)] text-sm">{asg.title}</h3>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                      <Layers className="w-3 h-3 text-[var(--text-muted)]" />
                      {asg.batchName}
                    </p>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] line-clamp-2">{asg.description}</p>
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--border-default)] text-xs">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Due Date:
                    </span>
                    <span className="font-mono">{formatDate(asg.dueDate)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Submissions:</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {asgSubs.length || asg.submissionsCount}
                      {asg.totalStudents ? ` / ${asg.totalStudents}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">Pending Review:</span>
                    <Badge variant={pendingCount > 0 ? 'warning' : 'success'} size="sm">
                      {pendingCount}
                    </Badge>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setSelectedAssignment(asg)}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    Evaluate ({asgSubs.length})
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => openEditModal(asg)} title="Edit assignment">
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleDelete(asg)}
                    title="Delete assignment"
                    className="text-rose-600 hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title={editingAsg ? 'Edit Assignment' : 'Create Scoped Assignment'}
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
              Assign to Batch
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
            label="Assignment Title"
            placeholder="E.g., Graph Dijkstra & Shortest Paths Lab"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Description & Rubric
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Deliverables, constraints, and grading criteria..."
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Due Date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              required
            />
            <Input
              label="Total Marks"
              type="number"
              min={10}
              max={1000}
              value={form.totalPoints}
              onChange={(e) => setForm({ ...form, totalPoints: Number(e.target.value) })}
              required
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'DRAFT' | 'CLOSED' })}
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="DRAFT">DRAFT</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          </div>

          <Input
            label="Tags (Comma separated)"
            placeholder="Algorithms, Graphs, TypeScript"
            value={form.tagsStr}
            onChange={(e) => setForm({ ...form, tagsStr: e.target.value })}
          />

          <div className="pt-3 flex justify-end gap-2 border-t border-[var(--border-default)]">
            <Button variant="outline" type="button" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" isLoading={saving}>
              {editingAsg ? 'Save Changes' : 'Publish Assignment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submissions & Evaluation Modal */}
      <Modal
        isOpen={Boolean(selectedAssignment)}
        onClose={() => {
          setSelectedAssignment(null);
          setEvaluatingSubId(null);
        }}
        title={selectedAssignment ? `Submissions — ${selectedAssignment.title}` : 'Submissions'}
        maxWidth="3xl"
      >
        {selectedAssignment && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] text-xs">
              <span className="text-[var(--text-secondary)]">
                Batch: <strong className="text-[var(--text-primary)]">{selectedAssignment.batchName}</strong>
              </span>
              <span className="font-mono text-[var(--text-primary)]">
                Max Grade: {selectedAssignment.totalPoints} pts
              </span>
            </div>

            {activeSubmissions.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-[var(--border-default)] rounded-xl space-y-1.5">
                <FileText className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
                <p className="text-sm font-semibold text-[var(--text-primary)]">No student submissions yet</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Submissions from enrolled students in {selectedAssignment.batchName} will appear here for grading.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {activeSubmissions.map((sub) => {
                  const isEditingThis = evaluatingSubId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className="p-4 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[var(--text-primary)]">{sub.studentName}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {sub.studentEmail} · Submitted {formatDate(sub.submittedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={sub.status === 'GRADED' ? 'success' : 'warning'}
                            size="sm"
                          >
                            {sub.status}
                          </Badge>
                          {typeof sub.grade === 'number' && (
                            <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                              {sub.grade} / {sub.maxGrade}
                            </span>
                          )}
                        </div>
                      </div>

                      {sub.fileName && (
                        <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                          Attachment: {sub.fileName}
                        </p>
                      )}

                      <pre className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] whitespace-pre-wrap overflow-x-auto">
                        {sub.content || 'No submission body provided.'}
                      </pre>

                      {sub.feedback && !isEditingThis && (
                        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            <strong>Feedback:</strong> {sub.feedback}
                          </span>
                        </div>
                      )}

                      {isEditingThis ? (
                        <form
                          onSubmit={(e) => handleEvaluateSubmit(e, sub)}
                          className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] space-y-3"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <Input
                              label={`Marks (0 - ${sub.maxGrade})`}
                              type="number"
                              min={0}
                              max={sub.maxGrade}
                              value={gradeInput}
                              onChange={(e) => setGradeInput(Number(e.target.value))}
                              required
                            />
                            <div className="sm:col-span-2 space-y-1.5">
                              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                Instructor Feedback
                              </label>
                              <input
                                type="text"
                                value={feedbackInput}
                                onChange={(e) => setFeedbackInput(e.target.value)}
                                placeholder="Provide constructive rubric feedback..."
                                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
                                required
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setEvaluatingSubId(null)}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" variant="primary" size="sm" isLoading={grading}>
                              Save Grade & Feedback
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex justify-end">
                          <Button variant="outline" size="sm" onClick={() => startEvaluating(sub)}>
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            {sub.status === 'GRADED' ? 'Update Grade' : 'Grade Submission'}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export const InstructorAttendancePage: React.FC = () => {
  const { user } = useAuthStore();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      import('@/services/attendanceService').then((m) => m.attendanceService.getAttendanceRecords()),
      user ? instructorService.getAssignedBatches(user) : Promise.resolve({ batches: [] }),
    ])
      .then(([allRecords, assigned]) => {
        const assignedBatchIds = new Set(assigned.batches.map((b) => b.id));
        const batchNameMap = new Map(assigned.batches.map((b) => [b.id, b.name]));
        const scoped =
          assignedBatchIds.size > 0
            ? allRecords
                .filter((r) => assignedBatchIds.has(r.batchId))
                .map((r) => ({ ...r, batchName: batchNameMap.get(r.batchId) || r.batchId }))
            : [];
        setRecords(scoped);
      })
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Class Attendance & Session Ledger
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Attendance records strictly scoped to students in your assigned batches.
          </p>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-52 rounded-2xl" />
      ) : records.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[var(--text-primary)]">No attendance logs yet</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Attendance records for your scheduled and live sessions will appear here.
          </p>
        </Card>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs text-[var(--text-secondary)]">
            <thead className="bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="py-3 px-4 font-semibold">Student</th>
                <th className="py-3 px-4 font-semibold">Cohort</th>
                <th className="py-3 px-4 font-semibold">Session Topic</th>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-[var(--bg-surface-hover)] transition">
                  <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">{rec.studentName}</td>
                  <td className="py-3.5 px-4 text-[var(--text-secondary)]">{rec.batchName || rec.batchId}</td>
                  <td className="py-3.5 px-4 text-[var(--text-secondary)]">{rec.classTitle || rec.sessionTitle}</td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-muted)]">{formatDate(rec.date)}</td>
                  <td className="py-3.5 px-4">
                    <Badge variant={rec.status === 'PRESENT' ? 'success' : 'danger'} size="sm">
                      {rec.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
