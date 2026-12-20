import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Batch, Question } from '@/types';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';

const SUPPORTED_LANGUAGES = [
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
];

export const InstructorAssessmentBuilderPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [currentStep, setCurrentStep] = useState(1);
  const [loadingInit, setLoadingInit] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Scoped assigned batches
  const [assignedBatches, setAssignedBatches] = useState<Batch[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [dataSource, setDataSource] = useState<'supabase' | 'local'>('local');

  // Step 1: Details & Scheduling
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [passPercentage, setPassPercentage] = useState(70);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [publishMode, setPublishMode] = useState<'UPCOMING' | 'IN_PROGRESS'>('UPCOMING');

  // Step 2: Question Bank
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [questionSearch, setQuestionSearch] = useState('');

  // Step 3: Languages & Proctoring
  const [allowedLanguages, setAllowedLanguages] = useState<string[]>([
    'typescript',
    'javascript',
    'python',
    'cpp',
    'java',
  ]);
  const [enableWebcam, setEnableWebcam] = useState(true);
  const [enforceFullscreen, setEnforceFullscreen] = useState(true);
  const [maxTabSwitches, setMaxTabSwitches] = useState(3);
  const [disableCopyPaste, setDisableCopyPaste] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoadingInit(false);
      return;
    }
    Promise.all([
      instructorService.getScopedQuestions(user),
      instructorService.getAssignedBatches(user),
    ])
      .then(([qRes, batchRes]) => {
        setAvailableQuestions(qRes.questions);
        setAssignedBatches(batchRes.batches);
        setDataSource(batchRes.dataSource);
        if (batchRes.batches.length > 0) {
          setSelectedBatchIds([batchRes.batches[0].id]);
        }
      })
      .catch((err) => {
        setSubmitError(err?.message || 'Unable to load batches and question bank.');
      })
      .finally(() => setLoadingInit(false));
  }, [user]);

  const filteredQuestions = useMemo(() => {
    const q = questionSearch.trim().toLowerCase();
    if (!q) return availableQuestions;
    return availableQuestions.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.difficulty.toLowerCase().includes(q)
    );
  }, [availableQuestions, questionSearch]);

  const totalPoints = useMemo(
    () =>
      selectedQuestionIds.reduce((sum, qid) => {
        const q = availableQuestions.find((item) => item.id === qid);
        return sum + (q?.points || 0);
      }, 0),
    [selectedQuestionIds, availableQuestions]
  );

  const toggleBatch = (batchId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(batchId) ? prev.filter((id) => id !== batchId) : [...prev, batchId]
    );
  };

  const toggleSelectQuestion = (id: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((qid) => qid !== id) : [...prev, id]
    );
  };

  const toggleLanguage = (langId: string) => {
    setAllowedLanguages((prev) => {
      if (prev.includes(langId)) {
        return prev.length > 1 ? prev.filter((l) => l !== langId) : prev;
      }
      return [...prev, langId];
    });
  };

  const handlePublish = async () => {
    if (!user) return;
    if (!title.trim()) {
      setSubmitError('Please enter an assessment title.');
      setCurrentStep(1);
      return;
    }
    if (selectedBatchIds.length === 0) {
      setSubmitError('Select at least one assigned batch.');
      setCurrentStep(1);
      return;
    }

    setPublishing(true);
    setSubmitError(null);
    try {
      const startIso = startDate
        ? new Date(`${startDate}T00:00:00`).toISOString()
        : new Date().toISOString();
      const endIso = endDate
        ? new Date(`${endDate}T23:59:59.999`).toISOString()
        : new Date(Date.now() + 7 * 86400000).toISOString();

      await instructorService.createScopedAssessment(user, {
        title: title.trim(),
        description: description.trim(),
        durationMinutes: Number(durationMinutes) || 60,
        maxAttempts: Number(maxAttempts) || 1,
        passPercentage: Number(passPercentage) || 70,
        batchIds: selectedBatchIds,
        totalPoints: totalPoints || 100,
        questionsCount: selectedQuestionIds.length,
        questionIds: selectedQuestionIds,
        status: publishMode,
        startTime: startIso,
        endTime: endIso,
        submissionsCount: 0,
        settings: {
          shuffleQuestions,
          shuffleOptions: true,
          negativeMarking: false,
          sectionTiming: false,
          allowedLanguages,
          proctoring: {
            enableWebcam,
            fullscreenRequired: enforceFullscreen,
            tabSwitchLimit: maxTabSwitches,
            blockCopyPaste: disableCopyPaste,
            trackAudio: false,
          },
        },
      });
      navigate('/instructor/assessments');
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to publish assessment.');
    } finally {
      setPublishing(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={() => navigate('/instructor/assessments')}>
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Back to Assessments
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant={dataSource === 'supabase' ? 'success' : 'warning'} size="sm">
            {dataSource === 'supabase' ? 'Live Supabase Sync' : 'Local Demo Only'}
          </Badge>
          <span className="text-xs text-[var(--text-muted)] font-mono">Step {currentStep} of 4</span>
        </div>
      </div>

      {dataSource === 'local' && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-300">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-500" />
            <span>
              <strong>Local Demo Session:</strong> Publishing now saves only in this browser. Sign in with a real Supabase Instructor account on Login to make this assessment visible to students on other laptops.
            </span>
          </div>
          <Link to="/login" className="shrink-0">
            <Button variant="outline" size="sm">
              Sign In Live
            </Button>
          </Link>
        </div>
      )}

      {submitError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-semibold">
        {[
          { step: 1, label: '1. Details & Batches' },
          { step: 2, label: `2. Questions (${selectedQuestionIds.length})` },
          { step: 3, label: '3. Languages & Rules' },
          { step: 4, label: '4. Review & Publish' },
        ].map((item) => (
          <button
            key={item.step}
            type="button"
            onClick={() => setCurrentStep(item.step)}
            className={`p-2.5 rounded-lg border transition cursor-pointer ${
              currentStep === item.step
                ? 'bg-[var(--bg-surface)] border-[var(--border-hover)] text-[var(--text-primary)] shadow-xs'
                : currentStep > item.step
                ? 'bg-[var(--bg-surface-secondary)] border-[var(--border-default)] text-emerald-600 dark:text-emerald-400'
                : 'bg-[var(--bg-surface-secondary)]/50 border-[var(--border-default)] text-[var(--text-muted)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Step 1: Details, Scheduling & Assigned Batches */}
      {currentStep === 1 && (
        <Card className="p-6 space-y-5">
          <CardTitle>Assessment Details & Batch Assignment</CardTitle>
          <Input
            label="Assessment Title"
            placeholder="E.g., Algorithms & Data Structures Mid-Term"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Description & Student Instructions
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Instructions regarding timing, allowed languages, and integrity policies..."
              className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg p-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-hover)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Duration (Minutes)"
              type="number"
              min={10}
              max={360}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
            <Input
              label="Max Attempts"
              type="number"
              min={1}
              max={10}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
            />
            <Input
              label="Pass Percentage (%)"
              type="number"
              min={1}
              max={100}
              value={passPercentage}
              onChange={(e) => setPassPercentage(Number(e.target.value))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Launch Mode
              </label>
              <select
                value={publishMode}
                onChange={(e) => setPublishMode(e.target.value as 'UPCOMING' | 'IN_PROGRESS')}
                className="w-full bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--border-focus)]"
              >
                <option value="UPCOMING">Schedule (UPCOMING)</option>
                <option value="IN_PROGRESS">Publish Live Now (IN_PROGRESS)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Assign to Your Batches
            </label>
            {assignedBatches.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[var(--border-default)] text-xs text-[var(--text-secondary)]">
                No batches assigned to your faculty account.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {assignedBatches.map((b) => {
                  const active = selectedBatchIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => toggleBatch(b.id)}
                      className={`p-3 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[var(--bg-surface-secondary)] border-[var(--border-focus)] ring-1 ring-[var(--border-focus)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-hover)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--text-primary)] truncate">{b.name}</p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)]">
                          {b.code} · {b.studentCount} students
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 ${
                          active
                            ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                            : 'border-[var(--border-default)]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Step 2: Question Bank Selection */}
      {currentStep === 2 && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Select Questions from Bank</CardTitle>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {selectedQuestionIds.length} Selected · {totalPoints} Total Marks
              </p>
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Search Question Bank..."
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
              />
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--border-default)] rounded-xl space-y-2.5 text-xs text-[var(--text-secondary)]">
              <p>
                {availableQuestions.length === 0
                  ? 'No questions exist in your live Question Bank yet.'
                  : `No questions found in the Question Bank matching "${questionSearch}".`}
              </p>
              {availableQuestions.length === 0 && (
                <Link to="/instructor/question-bank" className="inline-block">
                  <Button variant="outline" size="sm">
                    Go to Question Bank
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {filteredQuestions.map((q) => {
                const isSelected = selectedQuestionIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    onClick={() => toggleSelectQuestion(q.id)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-[var(--bg-surface-secondary)] border-[var(--border-focus)] ring-1 ring-[var(--border-focus)] shadow-xs'
                        : 'bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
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
                        <h4 className="font-semibold text-sm text-[var(--text-primary)]">{q.title}</h4>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Topic: <span className="text-[var(--text-primary)]">{q.topic}</span> ·{' '}
                        {q.testCases?.length || 0} Test cases
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                        {q.points} PTS
                      </span>
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          isSelected
                            ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-surface)]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Step 3: Programming Languages & Security */}
      {currentStep === 3 && (
        <Card className="p-6 space-y-6">
          <div className="space-y-3">
            <CardTitle>Allowed Programming Languages</CardTitle>
            <div className="flex flex-wrap gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const enabled = allowedLanguages.includes(lang.id);
                return (
                  <Button
                    key={lang.id}
                    type="button"
                    variant={enabled ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => toggleLanguage(lang.id)}
                  >
                    {enabled && <Check className="w-3.5 h-3.5" />}
                    {lang.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 text-xs pt-4 border-t border-[var(--border-default)]">
            <CardTitle>Proctoring & Assessment Rules</CardTitle>
            <div className="p-4 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="font-semibold text-[var(--text-primary)] text-sm">Shuffle Question Order</p>
                  <p className="text-[var(--text-muted)]">Randomize question sequence per student</p>
                </div>
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                  className="w-4 h-4 accent-neutral-600"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-3 border-t border-[var(--border-default)]">
                <div>
                  <p className="font-semibold text-[var(--text-primary)] text-sm">Enforce Fullscreen Mode</p>
                  <p className="text-[var(--text-muted)]">Exiting fullscreen triggers a violation flag</p>
                </div>
                <input
                  type="checkbox"
                  checked={enforceFullscreen}
                  onChange={(e) => setEnforceFullscreen(e.target.checked)}
                  className="w-4 h-4 accent-neutral-600"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-3 border-t border-[var(--border-default)]">
                <div>
                  <p className="font-semibold text-[var(--text-primary)] text-sm">Disable Copy/Paste</p>
                  <p className="text-[var(--text-muted)]">Prevents pasting external code snippets</p>
                </div>
                <input
                  type="checkbox"
                  checked={disableCopyPaste}
                  onChange={(e) => setDisableCopyPaste(e.target.checked)}
                  className="w-4 h-4 accent-neutral-600"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-3 border-t border-[var(--border-default)]">
                <div>
                  <p className="font-semibold text-[var(--text-primary)] text-sm">Webcam Proctor Snapshots</p>
                  <p className="text-[var(--text-muted)]">Periodic proctor snapshots for faculty review</p>
                </div>
                <input
                  type="checkbox"
                  checked={enableWebcam}
                  onChange={(e) => setEnableWebcam(e.target.checked)}
                  className="w-4 h-4 accent-neutral-600"
                />
              </label>
            </div>

            <div className="p-4 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-2">
              <p className="font-semibold text-[var(--text-primary)]">Tab Switch Tolerance</p>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={maxTabSwitches}
                  onChange={(e) => setMaxTabSwitches(Number(e.target.value))}
                  className="flex-1 accent-neutral-600 cursor-pointer"
                />
                <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                  {maxTabSwitches} Warnings Allowed
                </span>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Step 4: Review & Publish */}
      {currentStep === 4 && (
        <Card className="p-6 space-y-5">
          <CardTitle>Assessment Summary Review</CardTitle>

          <div className="p-4 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Assessment Title:</span>
              <span className="font-bold text-[var(--text-primary)]">{title || 'Untitled Assessment'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Assigned Batches:</span>
              <span className="font-mono text-[var(--text-primary)]">{selectedBatchIds.length} batch(es)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Schedule:</span>
              <span className="font-mono text-[var(--text-primary)]">
                {startDate} → {endDate} ({publishMode})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Duration & Attempt Limit:</span>
              <span className="font-mono text-[var(--text-primary)]">
                {durationMinutes} mins · {maxAttempts} attempt(s)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Questions & Total Score:</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">
                {selectedQuestionIds.length} tasks · {totalPoints || 100} pts (Pass {passPercentage}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Allowed Languages:</span>
              <span className="font-mono text-[var(--text-primary)]">{allowedLanguages.join(', ')}</span>
            </div>
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-[var(--border-default)]">
        <Button
          variant="outline"
          disabled={currentStep === 1}
          onClick={() => setCurrentStep((s) => s - 1)}
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Previous Step
        </Button>

        {currentStep < 4 ? (
          <Button variant="primary" onClick={() => setCurrentStep((s) => s + 1)}>
            Next Step
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        ) : (
          <Button variant="success" onClick={handlePublish} isLoading={publishing}>
            <Check className="w-4 h-4 mr-1.5" />
            Publish Assessment
          </Button>
        )}
      </div>
    </div>
  );
};
