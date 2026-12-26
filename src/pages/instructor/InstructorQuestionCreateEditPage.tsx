import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';
import { Difficulty, Question, TestCase } from '@/types';

type StarterLanguage = 'typescript' | 'javascript' | 'python' | 'cpp' | 'java';

const STARTER_LANGUAGES: { id: StarterLanguage; label: string }[] = [
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
];

const TOPIC_OPTIONS = [
  'Arrays & HashMaps',
  'Two Pointers',
  'Trees & Graphs',
  'Dynamic Programming',
  'Greedy Algorithms',
  'Stacks & Queues',
  'Recursion & Backtracking',
  'System Design',
];

export const InstructorQuestionCreateEditPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Arrays & HashMaps');
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM');
  const [points, setPoints] = useState(100);
  const [isChallenge, setIsChallenge] = useState(false);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT' | 'ARCHIVED'>('PUBLISHED');
  const [timeLimitMs, setTimeLimitMs] = useState(2000);
  const [memoryLimitMb, setMemoryLimitMb] = useState(256);
  const [description, setDescription] = useState('');
  const [constraints, setConstraints] = useState('1 <= n <= 10^5');

  const [examples, setExamples] = useState<{ input: string; output: string; explanation?: string }[]>([
    { input: '', output: '', explanation: '' },
  ]);

  const [testCases, setTestCases] = useState<TestCase[]>([
    { id: 'tc_1', input: '', expectedOutput: '', isHidden: false },
    { id: 'tc_2', input: '', expectedOutput: '', isHidden: true },
  ]);

  const [activeTemplateLanguage, setActiveTemplateLanguage] = useState<StarterLanguage>('typescript');
  const [codeTemplates, setCodeTemplates] = useState<Record<StarterLanguage, string>>({
    typescript: `function solve(input: unknown) {\n  // Write your solution here\n}`,
    javascript: `function solve(input) {\n  // Write your solution here\n}`,
    python: `def solve():\n    # Write your solution here\n    pass`,
    cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}`,
    java: `class Solution {\n    public static void main(String[] args) {\n        \n    }\n}`,
  });

  useEffect(() => {
    if (!id || !user) return;
    setLoading(true);
    instructorService
      .getScopedQuestions(user)
      .then((res) => {
        const q: Question | undefined = res.questions.find((item) => item.id === id);
        if (!q) {
          setError('Question not found.');
          return;
        }
        setTitle(q.title);
        setTopic(q.topic || 'Arrays & HashMaps');
        setDifficulty(q.difficulty);
        setPoints(q.points);
        setIsChallenge(Boolean(q.isChallenge));
        setStatus(q.status);
        setTimeLimitMs(q.timeLimitMs ?? 2000);
        setMemoryLimitMb(q.memoryLimitMb ?? 256);
        setDescription(q.description);
        setConstraints((q.constraints || []).join('\n'));
        setExamples(
          q.examples && q.examples.length > 0
            ? q.examples
            : [{ input: '', output: '', explanation: '' }]
        );
        setTestCases(
          q.testCases && q.testCases.length > 0
            ? q.testCases
            : [{ id: `tc_${Date.now()}`, input: '', expectedOutput: '', isHidden: false }]
        );
        setCodeTemplates((prev) => ({
          typescript: q.starterCode?.typescript ?? prev.typescript,
          javascript: q.starterCode?.javascript ?? prev.javascript,
          python: q.starterCode?.python ?? prev.python,
          cpp: q.starterCode?.cpp ?? prev.cpp,
          java: q.starterCode?.java ?? prev.java,
        }));
      })
      .catch((err: any) => setError(err?.message || 'Unable to load question details.'))
      .finally(() => setLoading(false));
  }, [id, user]);

  const handleAddExample = () => {
    setExamples([...examples, { input: '', output: '', explanation: '' }]);
  };

  const handleUpdateExample = (
    idx: number,
    field: 'input' | 'output' | 'explanation',
    value: string
  ) => {
    const next = [...examples];
    next[idx] = { ...next[idx], [field]: value };
    setExamples(next);
  };

  const handleRemoveExample = (idx: number) => {
    setExamples(examples.filter((_, i) => i !== idx));
  };

  const handleAddTestCase = (isHidden = false) => {
    setTestCases([
      ...testCases,
      { id: `tc_${Date.now()}_${testCases.length}`, input: '', expectedOutput: '', isHidden },
    ]);
  };

  const handleRemoveTestCase = (index: number) => {
    setTestCases(testCases.filter((_, i) => i !== index));
  };

  const handleUpdateTestCase = (index: number, field: keyof TestCase, value: any) => {
    const updated = [...testCases];
    updated[index] = { ...updated[index], [field]: value };
    setTestCases(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title.trim() || !description.trim()) {
      setError('Please enter both a problem title and statement.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const cleanExamples = examples.filter((ex) => ex.input.trim() || ex.output.trim());
      const cleanTestCases = testCases.filter((tc) => tc.input.trim() || tc.expectedOutput.trim());
      const payload: Partial<Question> = {
        title: title.trim(),
        topic,
        difficulty,
        points: Number(points) || 100,
        isChallenge,
        status,
        timeLimitMs: Number(timeLimitMs) || 2000,
        memoryLimitMb: Number(memoryLimitMb) || 256,
        description: description.trim(),
        constraints: constraints
          .split('\n')
          .map((c) => c.trim())
          .filter(Boolean),
        examples: cleanExamples,
        testCases: cleanTestCases,
        starterCode: codeTemplates,
        languages: Object.keys(codeTemplates),
        type: 'CODING',
      };

      if (isEditing && id) {
        await instructorService.updateScopedQuestion(user, id, payload);
      } else {
        await instructorService.createScopedQuestion(user, payload);
      }

      navigate(isChallenge ? '/instructor/challenges' : '/instructor/questions');
    } catch (err: any) {
      setError(err?.message || 'Unable to save programming question.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 rounded-xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  const publicCount = testCases.filter((tc) => !tc.isHidden).length;
  const hiddenCount = testCases.filter((tc) => tc.isHidden).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/instructor/questions')}
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Back to Bank
          </Button>
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
              {isEditing ? 'Edit Programming Question' : 'Create Programming Question'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Configure problem statement, constraints, public examples, hidden test cases, and execution limits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/instructor/questions')}
          >
            Discard
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={saving}>
            <Save className="w-4 h-4 mr-1.5" />
            {isEditing ? 'Save Changes' : 'Publish Question'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Statement, Constraints, Public Examples */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-5 space-y-4">
            <CardHeader className="pb-2">
              <CardTitle>Problem Metadata & Statement</CardTitle>
            </CardHeader>

            <Input
              label="Problem Title"
              placeholder="E.g., Two Sum & Hash Map Lookup"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Category / Topic
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {TOPIC_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="EASY">EASY</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HARD">HARD</option>
                </select>
              </div>

              <Input
                label="Points"
                type="number"
                min={5}
                max={1000}
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
              />

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT' | 'ARCHIVED')}
                  className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] cursor-pointer text-xs">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Publish as Coding Challenge</p>
                <p className="text-[var(--text-muted)]">
                  Makes this problem appear inside Coding Challenges alongside the Question Bank.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isChallenge}
                onChange={(e) => setIsChallenge(e.target.checked)}
                className="w-4 h-4 accent-neutral-600"
              />
            </label>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Problem Statement (Markdown Supported)
              </label>
              <textarea
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the problem input, expected output, and edge cases..."
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--border-focus)]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Constraints (One per line)
              </label>
              <textarea
                rows={3}
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--border-focus)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[var(--border-default)] text-xs">
              <Input
                label="Time Limit (ms)"
                type="number"
                min={250}
                max={30000}
                step={250}
                value={timeLimitMs}
                onChange={(e) => setTimeLimitMs(Number(e.target.value))}
              />
              <Input
                label="Memory Limit (MB)"
                type="number"
                min={32}
                max={2048}
                step={32}
                value={memoryLimitMb}
                onChange={(e) => setMemoryLimitMb(Number(e.target.value))}
              />
            </div>
          </Card>

          {/* Public Examples */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Public Examples</CardTitle>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Visible to students in the problem prompt.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleAddExample}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Example
              </Button>
            </div>

            <div className="space-y-3">
              {examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--text-primary)]">Example #{idx + 1}</span>
                    {examples.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveExample(idx)}
                        className="text-[var(--text-muted)] hover:text-rose-500 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={ex.input}
                      onChange={(e) => handleUpdateExample(idx, 'input', e.target.value)}
                      placeholder="Input: e.g. nums = [2,7,11], target = 9"
                      className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={ex.output}
                      onChange={(e) => handleUpdateExample(idx, 'output', e.target.value)}
                      placeholder="Output: e.g. [0, 1]"
                      className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                    />
                  </div>
                  <input
                    type="text"
                    value={ex.explanation || ''}
                    onChange={(e) => handleUpdateExample(idx, 'explanation', e.target.value)}
                    placeholder="Optional explanation..."
                    className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Column: Public & Hidden Test Cases + Starter Code */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Test Case Suite</CardTitle>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {publicCount} Public · {hiddenCount} Hidden (protected via RLS)
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button type="button" variant="outline" size="sm" onClick={() => handleAddTestCase(false)}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Public
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => handleAddTestCase(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Hidden
                </Button>
              </div>
            </div>

            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {testCases.map((tc, idx) => (
                <div
                  key={tc.id || idx}
                  className="p-3 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[var(--text-primary)]">Case #{idx + 1}</span>
                      <Badge variant={tc.isHidden ? 'warning' : 'success'} size="sm">
                        {tc.isHidden ? (
                          <span className="inline-flex items-center gap-1">
                            <EyeOff className="w-3 h-3" /> Hidden
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3 h-3" /> Public
                          </span>
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={tc.isHidden}
                          onChange={(e) => handleUpdateTestCase(idx, 'isHidden', e.target.checked)}
                        />
                        Hide
                      </label>
                      {testCases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTestCase(idx)}
                          className="text-[var(--text-muted)] hover:text-rose-500 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={tc.input}
                    onChange={(e) => handleUpdateTestCase(idx, 'input', e.target.value)}
                    placeholder="stdin / input args..."
                    className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />

                  <input
                    type="text"
                    value={tc.expectedOutput}
                    onChange={(e) => handleUpdateTestCase(idx, 'expectedOutput', e.target.value)}
                    placeholder="Expected stdout / output..."
                    className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <CardTitle>Starter Code by Language</CardTitle>
            <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-default)] pb-2">
              {STARTER_LANGUAGES.map((language) => (
                <button
                  key={language.id}
                  type="button"
                  onClick={() => setActiveTemplateLanguage(language.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    activeTemplateLanguage === language.id
                      ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  {language.label}
                </button>
              ))}
            </div>
            <textarea
              rows={10}
              aria-label={`${activeTemplateLanguage} starter code`}
              value={codeTemplates[activeTemplateLanguage]}
              onChange={(e) =>
                setCodeTemplates({ ...codeTemplates, [activeTemplateLanguage]: e.target.value })
              }
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-focus)]"
            />
          </Card>
        </div>
      </div>
    </form>
  );
};
