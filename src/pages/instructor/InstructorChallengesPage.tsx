import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';
import { Difficulty, Question, Submission, TestCase } from '@/types';
import { formatDate } from '@/lib/utils';

interface ChallengeFormState {
  title: string;
  topic: string;
  difficulty: Difficulty;
  points: number;
  status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  description: string;
  constraintsStr: string;
  testCases: TestCase[];
}

const DEFAULT_FORM: ChallengeFormState = {
  title: '',
  topic: 'Algorithms & Problem Solving',
  difficulty: 'MEDIUM',
  points: 150,
  status: 'PUBLISHED',
  description: '',
  constraintsStr: '1 <= n <= 10^5',
  testCases: [
    { id: 'tc_pub_1', input: '', expectedOutput: '', isHidden: false },
    { id: 'tc_hid_1', input: '', expectedOutput: '', isHidden: true },
  ],
};

export const InstructorChallengesPage: React.FC = () => {
  const { user } = useAuthStore();

  const [challenges, setChallenges] = useState<Question[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | Difficulty>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT' | 'ARCHIVED'>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState<Question | null>(null);
  const [form, setForm] = useState<ChallengeFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedResultsChallenge, setSelectedResultsChallenge] = useState<Question | null>(null);

  const loadChallenges = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [qRes, subRes] = await Promise.all([
        instructorService.getScopedQuestions(user, { isChallenge: true }),
        instructorService.getScopedSubmissions(user),
      ]);
      setChallenges(qRes.questions);
      setSubmissions(subRes.submissions);
    } catch (err: any) {
      setError(err?.message || 'Unable to load coding challenges.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadChallenges();
  }, [loadChallenges]);

  const filteredChallenges = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challenges.filter((c) => {
      const matchesDiff = difficultyFilter === 'ALL' || c.difficulty === difficultyFilter;
      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
      const matchesSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.topic.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q);
      return matchesDiff && matchesStatus && matchesSearch;
    });
  }, [challenges, difficultyFilter, statusFilter, search]);

  const openCreateModal = () => {
    setEditingChallenge(null);
    setActionError(null);
    setForm(DEFAULT_FORM);
    setIsModalOpen(true);
  };

  const openEditModal = (challenge: Question) => {
    setEditingChallenge(challenge);
    setActionError(null);
    setForm({
      title: challenge.title,
      topic: challenge.topic,
      difficulty: challenge.difficulty,
      points: challenge.points,
      status: challenge.status,
      description: challenge.description,
      constraintsStr: (challenge.constraints || []).join('\n'),
      testCases:
        challenge.testCases && challenge.testCases.length > 0
          ? challenge.testCases
          : DEFAULT_FORM.testCases,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.title.trim() || !form.description.trim()) {
      setActionError('Please enter a challenge title and problem prompt.');
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      const payload: Partial<Question> = {
        title: form.title.trim(),
        topic: form.topic.trim() || 'Algorithms',
        difficulty: form.difficulty,
        points: Number(form.points) || 100,
        status: form.status,
        isChallenge: true,
        type: 'CODING',
        description: form.description.trim(),
        constraints: form.constraintsStr
          .split('\n')
          .map((c) => c.trim())
          .filter(Boolean),
        testCases: form.testCases.filter((tc) => tc.input.trim() || tc.expectedOutput.trim()),
        languages: ['typescript', 'javascript', 'python', 'cpp', 'java'],
      };

      if (editingChallenge) {
        await instructorService.updateScopedQuestion(user, editingChallenge.id, payload);
      } else {
        await instructorService.createScopedQuestion(user, payload);
      }
      setIsModalOpen(false);
      await loadChallenges();
    } catch (err: any) {
      setActionError(err?.message || 'Unable to save coding challenge.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (challenge: Question) => {
    if (!user) return;
    if (!window.confirm(`Delete coding challenge "${challenge.title}"?`)) return;
    try {
      await instructorService.deleteScopedQuestion(user, challenge.id);
      await loadChallenges();
    } catch (err: any) {
      setError(err?.message || 'Unable to delete challenge.');
    }
  };

  const toggleChallengeStatus = async (challenge: Question) => {
    if (!user) return;
    const nextStatus = challenge.status === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    try {
      await instructorService.updateScopedQuestion(user, challenge.id, { status: nextStatus });
      await loadChallenges();
    } catch (err: any) {
      setError(err?.message || 'Unable to update challenge status.');
    }
  };

  const resultsForSelected = useMemo(() => {
    if (!selectedResultsChallenge) return [];
    return submissions.filter((s) => s.questionId === selectedResultsChallenge.id);
  }, [selectedResultsChallenge, submissions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Coding Challenge Management
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Create timed/scored coding challenges, configure public & hidden test cases, and monitor student participation.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="w-4 h-4" />
          Create Challenge
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs">
          <Input
            placeholder="Search challenges by title or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            aria-label="Filter challenges by status"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="DRAFT">DRAFT</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>

          <Button variant="ghost" size="icon" onClick={loadChallenges} title="Refresh">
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
          <Button variant="primary" size="sm" onClick={loadChallenges}>
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
        </Card>
      ) : filteredChallenges.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Trophy className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">No coding challenges published</p>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            Publish your first coding challenge with points, category tags, and automated test cases.
          </p>
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            Create Challenge
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredChallenges.map((ch) => {
            const attempts = submissions.filter((s) => s.questionId === ch.id);
            const accepted = attempts.filter((s) => s.status === 'ACCEPTED').length;
            const hiddenCount = (ch.testCases || []).filter((t) => t.isHidden).length;
            const publicCount = (ch.testCases || []).length - hiddenCount;

            return (
              <Card key={ch.id} className="p-5 flex flex-col justify-between space-y-4" hoverable>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          ch.difficulty === 'EASY'
                            ? 'success'
                            : ch.difficulty === 'MEDIUM'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {ch.difficulty}
                      </Badge>
                      <Badge variant={ch.status === 'PUBLISHED' ? 'primary' : 'outline'} size="sm">
                        {ch.status}
                      </Badge>
                    </div>
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      {ch.points} PTS
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-[var(--text-primary)] text-sm">{ch.title}</h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{ch.topic}</p>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{ch.description}</p>
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--border-default)] text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Test Cases:</span>
                    <span className="font-mono text-[var(--text-primary)]">
                      {publicCount} Public · {hiddenCount} Hidden
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Participants / Solved:</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {attempts.length} attempts ({accepted} AC)
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setSelectedResultsChallenge(ch)}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Results ({attempts.length})
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => openEditModal(ch)} title="Edit">
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleChallengeStatus(ch)}
                  >
                    {ch.status === 'PUBLISHED' ? 'Archive' : 'Publish'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(ch)}
                    className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                    title="Delete challenge"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Challenge Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingChallenge ? 'Edit Coding Challenge' : 'Create Coding Challenge'}
        maxWidth="2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {actionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400">
              {actionError}
            </div>
          )}

          <Input
            label="Challenge Title"
            placeholder="E.g., Weekly Sprint: Shortest Path in Weighted Grid"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input
              label="Category"
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              required
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Difficulty
              </label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
            <Input
              label="Points"
              type="number"
              min={10}
              max={1000}
              value={form.points}
              onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
              required
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Challenge Statement
            </label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Problem specification, input format, and output expectations..."
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)] font-mono"
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Test Cases (Public & Hidden)
              </label>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm({
                      ...form,
                      testCases: [
                        ...form.testCases,
                        { id: `tc_${Date.now()}`, input: '', expectedOutput: '', isHidden: false },
                      ],
                    })
                  }
                >
                  + Public
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setForm({
                      ...form,
                      testCases: [
                        ...form.testCases,
                        { id: `tc_${Date.now()}`, input: '', expectedOutput: '', isHidden: true },
                      ],
                    })
                  }
                >
                  + Hidden
                </Button>
              </div>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {form.testCases.map((tc, idx) => (
                <div
                  key={tc.id || idx}
                  className="p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant={tc.isHidden ? 'warning' : 'success'} size="sm">
                      {tc.isHidden ? (
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="w-3 h-3" /> Hidden #{idx + 1}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3 h-3" /> Public #{idx + 1}
                        </span>
                      )}
                    </Badge>
                    {form.testCases.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            testCases: form.testCases.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={tc.input}
                      onChange={(e) => {
                        const next = [...form.testCases];
                        next[idx] = { ...next[idx], input: e.target.value };
                        setForm({ ...form, testCases: next });
                      }}
                      placeholder="Input..."
                      className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={tc.expectedOutput}
                      onChange={(e) => {
                        const next = [...form.testCases];
                        next[idx] = { ...next[idx], expectedOutput: e.target.value };
                        setForm({ ...form, testCases: next });
                      }}
                      placeholder="Expected output..."
                      className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-[var(--border-default)]">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={saving}>
              {editingChallenge ? 'Save Challenge' : 'Publish Challenge'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Participation & Student Results Modal */}
      <Modal
        isOpen={Boolean(selectedResultsChallenge)}
        onClose={() => setSelectedResultsChallenge(null)}
        title={
          selectedResultsChallenge
            ? `Participation & Results — ${selectedResultsChallenge.title}`
            : 'Challenge Results'
        }
        maxWidth="2xl"
      >
        {selectedResultsChallenge && (
          <div className="space-y-4">
            {resultsForSelected.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-[var(--border-default)] rounded-xl space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No student attempts yet
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Attempts from students in your assigned batches will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[var(--border-default)] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Language</th>
                      <th className="py-2.5 px-3">Tests</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3">Submitted</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {resultsForSelected.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[var(--bg-surface-hover)]">
                        <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                          {sub.studentName}
                        </td>
                        <td className="py-2.5 px-3 font-mono uppercase text-[var(--text-secondary)]">
                          {sub.language}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {sub.passedTests}/{sub.totalTests}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold">
                          {sub.score}/{sub.maxScore}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">
                          {formatDate(sub.submittedAt)}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant={sub.status === 'ACCEPTED' ? 'success' : 'warning'}
                            size="sm"
                          >
                            {sub.status.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
