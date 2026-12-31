import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Shield,
  Maximize2,
  Minimize2,
  ChevronLeft,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useThemeStore } from '@/stores/useThemeStore';
import { executionService, CodeExecutionResponse } from '@/services/executionService';
import { studentService, StudentSubmission } from '@/services/studentService';
import { Question } from '@/types';
import { StudentAssessment } from '@/services/studentService';
import { getAssessmentDeadline, getAssessmentTimerStorageKey } from '@/lib/studentAssessmentProgress';

type SupportedLanguage = 'javascript' | 'typescript' | 'python' | 'cpp' | 'java';
const supportedLanguages: SupportedLanguage[] = ['javascript', 'typescript', 'python', 'cpp', 'java'];

function getSupportedLanguage(language: string): SupportedLanguage {
  return supportedLanguages.includes(language as SupportedLanguage)
    ? (language as SupportedLanguage)
    : 'javascript';
}

export const StudentAssessmentIDEPage: React.FC = () => {
  const { assessmentId, questionId } = useParams<{ assessmentId: string; questionId: string }>();
  const navigate = useNavigate();
  const { theme } = useThemeStore();

  const [assessment, setAssessment] = useState<StudentAssessment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentSubmissions, setStudentSubmissions] = useState<StudentSubmission[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // Editor State
  const [language, setLanguage] = useState<SupportedLanguage>('javascript');
  const [code, setCode] = useState('');

  // Execution & Test State
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState<'tests' | 'results' | 'console'>('tests');
  const [selectedTestCaseIndex, setSelectedTestCaseIndex] = useState(0);
  const [executionResult, setExecutionResult] = useState<CodeExecutionResponse | null>(null);

  // Timer & Proctoring State
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [tabSwitches, setTabSwitches] = useState(0);
  const hasLostFocus = useRef(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'tests'>('problem');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Load Assessment & Questions
  useEffect(() => {
    let active = true;
    async function load() {
      if (!assessmentId) {
        setLoadError('Assessment was not specified.');
        return;
      }
      try {
        const [
          { assessment: currentAssessment, questions: assessmentQuestions },
          preferences,
          submissions,
          profile,
        ] = await Promise.all([
          studentService.getAssessmentQuestions(assessmentId),
          studentService.getPreferences(),
          studentService.getSubmissions(),
          studentService.getProfile(),
        ]);
        if (!active) return;
        setAssessment(currentAssessment);
        setQuestions(assessmentQuestions);
        setStudentId(profile.id);
        setStudentSubmissions(submissions.filter((submission) => submission.assessmentId === assessmentId));
        setLanguage(getSupportedLanguage(preferences.preferredLanguage));
        const foundIndex = assessmentQuestions.findIndex((question) => question.id === questionId);
        if (foundIndex >= 0) setCurrentQuestionIndex(foundIndex);
        else if (questionId) setLoadError('This question is not part of the selected assessment.');
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load this assessment.');
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [assessmentId, questionId]);

  const currentQuestion = questions[currentQuestionIndex];

  // Set initial template when question or language changes
  useEffect(() => {
    if (!currentQuestion || !assessmentId || !studentId) return;
    const savedSubmission = studentSubmissions.find((submission) =>
      submission.questionId === currentQuestion.id
    );
    const draftKey = `student-assessment-draft:${studentId}:${assessmentId}:${currentQuestion.id}`;
    let draft: string | null = null;
    try {
      draft = localStorage.getItem(draftKey);
    } catch (storageError) {
      setActionError(storageError instanceof Error ? storageError.message : 'Unable to restore your saved code.');
    }
    setCode(draft ?? savedSubmission?.code ?? currentQuestion.starterCode[language] ?? '');
    setExecutionResult(null);
  }, [currentQuestion, assessmentId, studentId, studentSubmissions, language]);

  // Countdown Timer Hook
  useEffect(() => {
    if (!assessment || !assessmentId || !studentId || !hasStarted) return;
    const storageKey = getAssessmentTimerStorageKey(studentId, assessmentId);
    let startedAt: number;
    try {
      const savedStartValue = localStorage.getItem(storageKey);
      const savedStart = Number(savedStartValue);
      if (Number.isFinite(savedStart) && savedStart > 0) {
        startedAt = savedStart;
      } else {
        startedAt = Date.now();
        localStorage.setItem(storageKey, String(startedAt));
      }
    } catch (storageError) {
      setActionError(storageError instanceof Error ? storageError.message : 'Unable to save the assessment timer.');
      startedAt = Date.now();
    }
    const deadline = getAssessmentDeadline(startedAt, assessment.durationMinutes, assessment.endTime);
    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsRemaining(remaining);
      if (remaining === 0) {
        window.clearInterval(timer);
        navigate('/student/assessments');
      }
    };
    const timer = window.setInterval(updateTimer, 1000);
    updateTimer();
    return () => window.clearInterval(timer);
  }, [assessment, assessmentId, studentId, hasStarted, navigate]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Proctoring: detect hidden tabs and focus moving to another window.
  useEffect(() => {
    const recordFocusLoss = () => {
      if (hasLostFocus.current) return;
      hasLostFocus.current = true;
      setTabSwitches((prev) => prev + 1);
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordFocusLoss();
      } else if (document.hasFocus()) {
        hasLostFocus.current = false;
      }
    };
    const handleWindowBlur = () => recordFocusLoss();
    const handleWindowFocus = () => {
      if (document.visibilityState === 'visible') {
        hasLostFocus.current = false;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleRunCode = async () => {
    if (!currentQuestion) return;
    setIsRunning(true);
    setActionError(null);
    setActiveBottomTab('results');
    let result: CodeExecutionResponse;
    try {
      result = await executionService.executeWithTestCases(
        code,
        language,
        currentQuestion.testCases.filter((tc) => !tc.isHidden)
      );
    } catch (err: unknown) {
      result = {
        stdout: '',
        error: err instanceof Error ? err.message : 'Execution error',
        status: 'RUNTIME_ERROR',
        score: 0,
        maxScore: currentQuestion.points,
        passedTests: 0,
        totalTests: currentQuestion.testCases.filter((tc) => !tc.isHidden).length,
        executionTimeMs: 0,
        memoryUsedMb: 0,
        testCaseResults: [],
      };
    }

    setExecutionResult(result);
    try {
      await studentService.createExecutionLog({
        assessmentId: assessment?.id,
        questionId: currentQuestion.id,
        language,
        code,
        status: result.status,
        score: result.totalTests
          ? Math.round((result.passedTests / result.totalTests) * currentQuestion.points)
          : 0,
        maxScore: currentQuestion.points,
        totalTests: result.totalTests,
        passedTests: result.passedTests,
        executionTimeMs: result.executionTimeMs,
        memoryUsedMb: result.memoryUsedMb,
        testCaseResults: result.testCaseResults,
        errorMessage: result.error || result.compilerMessage || result.runtimeError,
      });
    } catch (logError) {
      setActionError(logError instanceof Error ? logError.message : 'Unable to save this run to your execution log.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!currentQuestion) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const res = await executionService.executeWithTestCases(
        code,
        language,
        currentQuestion.testCases
      );
      setExecutionResult(res);
      const savedSubmission = await studentService.createSubmission({
        assessmentId: assessment?.id,
        assessmentTitle: assessment?.title,
        questionId: currentQuestion.id,
        questionTitle: currentQuestion.title,
        code,
        language,
        status: res.status,
        score: res.totalTests
          ? Math.round((res.passedTests / res.totalTests) * currentQuestion.points)
          : 0,
        maxScore: currentQuestion.points,
        totalTests: res.totalTests,
        passedTests: res.passedTests,
        executionTimeMs: res.executionTimeMs,
        memoryUsedMb: res.memoryUsedMb,
        testCaseResults: res.testCaseResults,
      });
      setStudentSubmissions((current) => [savedSubmission, ...current]);

      // Move to next question if exists
      if (currentQuestionIndex < questions.length - 1) {
        setCurrentQuestionIndex((prev) => prev + 1);
      } else {
        setIsSubmitModalOpen(true);
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save your submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  async function handleSubmitAssessment() {
    setIsSubmitModalOpen(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to exit fullscreen.');
      return;
    }
    navigate('/student/assessments');
  }

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    if (!assessmentId || !studentId || !currentQuestion) return;
    try {
      localStorage.setItem(
        `student-assessment-draft:${studentId}:${assessmentId}:${currentQuestion.id}`,
        nextCode
      );
    } catch (storageError) {
      setActionError(storageError instanceof Error ? storageError.message : 'Unable to save your code draft.');
    }
  };

  const enterFullscreen = async () => {
    setActionError(null);
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } catch (error: unknown) {
      setActionError(
        error instanceof Error
          ? `Fullscreen could not be enabled: ${error.message}`
          : 'Fullscreen could not be enabled. Allow fullscreen in your browser and try again.'
      );
    }
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch((error: unknown) => {
        setActionError(error instanceof Error ? error.message : 'Unable to exit fullscreen.');
      });
    } else {
      void enterFullscreen();
    }
  };

  const handleStartAssessment = async () => {
    await enterFullscreen();
    if (document.fullscreenElement) setHasStarted(true);
  };

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-[var(--text-primary)]">
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">{loadError}</p>
        <Button variant="outline" onClick={() => navigate('/student/assessments')}>Back to assessments</Button>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center">
        {questions.length === 0 && assessment ? (
          <p>No published questions are available for this assessment.</p>
        ) : <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-[var(--text-primary)]" />}
      </div>
    );
  }

  if (!hasStarted) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center space-y-4">
          <Shield className="w-8 h-8 mx-auto text-emerald-500" />
          <h1 className="text-xl font-bold">{assessment?.title || 'Coding Assessment'}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Start in fullscreen mode. Leaving fullscreen will pause code editing until you return to fullscreen.
          </p>
          {actionError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{actionError}</p>}
          <Button variant="primary" onClick={handleStartAssessment}>
            Begin Assessment in Fullscreen
          </Button>
          <Button variant="ghost" onClick={() => navigate('/student/assessments')}>
            Back to assessments
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col overflow-hidden select-none">
      {/* Top Header Bar */}
      <header className="h-14 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-3 sm:px-4 flex items-center justify-between shrink-0 z-20 gap-2">
        {/* Left: Exit + Question Navigator */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleSubmitAssessment()}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 sm:px-3 text-xs shrink-0"
          >
            <ChevronLeft className="w-4 h-4 mr-0.5 sm:mr-1" />
            <span className="hidden xs:inline">Exit</span>
          </Button>

          <div className="hidden md:block border-l border-[var(--border-default)] pl-4">
            <h1 className="text-xs font-bold text-[var(--text-primary)] truncate max-w-[150px] lg:max-w-xs">
              {assessment?.title || 'Coding Assessment'}
            </h1>
          </div>

          {/* Question Nav Pills */}
          <div className="flex items-center gap-1 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] p-0.5 sm:p-1 rounded-lg shrink-0">
            {questions.map((q, idx) => {
              const isActive = idx === currentQuestionIndex;
              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentQuestionIndex(idx)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold font-mono transition cursor-pointer ${
                    isActive
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <span>Q{idx + 1}</span>
                  {idx === 0 && <CheckCircle2 className="w-3 h-3 text-emerald-500 hidden sm:inline" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Timer, Proctor status, Submit button */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Countdown Clock */}
          <div
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 rounded-lg border font-mono text-xs font-bold ${
              secondsRemaining < 600
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400 animate-pulse'
                : 'bg-[var(--bg-surface-secondary)] border-[var(--border-default)] text-[var(--text-primary)]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{formatTime(secondsRemaining)}</span>
          </div>

          {/* Tab Switch warning badge */}
          {tabSwitches > 0 && assessment?.settings.proctoring.tabSwitchLimit > 0 && (
            <Badge variant="warning" size="sm" className="hidden sm:inline-flex">
              <Shield className="w-3 h-3 mr-1" />
              {tabSwitches}/{assessment.settings.proctoring.tabSwitchLimit} tab switches
            </Badge>
          )}

          {/* Fullscreen Toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (document.fullscreenElement) {
                void document.exitFullscreen().catch((error: unknown) => {
                  setActionError(error instanceof Error ? error.message : 'Unable to exit fullscreen.');
                });
              } else {
                void enterFullscreen();
              }
            }}
            className="text-[var(--text-secondary)] hidden sm:flex"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>

          {/* Final Submit Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsSubmitModalOpen(true)}
            className="font-semibold text-xs px-2.5 sm:px-3"
          >
            <Send className="w-3.5 h-3.5 mr-1" />
            <span className="hidden sm:inline">Finish Test</span>
            <span className="sm:hidden">Finish</span>
          </Button>
        </div>
      </header>

      {/* Mobile View Switcher (Visible on < lg) */}
      <div className="lg:hidden flex items-center justify-around bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] p-1 shrink-0">
        <button
          onClick={() => setMobileTab('problem')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md text-center transition ${
            mobileTab === 'problem' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-bold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Problem
        </button>
        <button
          onClick={() => setMobileTab('code')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md text-center transition ${
            mobileTab === 'code' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-bold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Code Editor
        </button>
        <button
          onClick={() => setMobileTab('tests')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md text-center transition ${
            mobileTab === 'tests' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-bold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Test Cases
        </button>
      </div>

      {/* Main Two-Pane IDE Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Problem Description Panel (5 cols on lg, toggled on mobile) */}
        <div
          className={`lg:col-span-5 border-r border-[var(--border-default)] flex flex-col h-full bg-[var(--bg-surface)] overflow-hidden ${
            mobileTab === 'problem' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Problem Header */}
          <div className="p-4 border-b border-[var(--border-default)] shrink-0 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    currentQuestion.difficulty === 'EASY'
                      ? 'success'
                      : currentQuestion.difficulty === 'MEDIUM'
                      ? 'warning'
                      : 'danger'
                  }
                  size="sm"
                >
                  {currentQuestion.difficulty}
                </Badge>
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                  {currentQuestion.points} Points
                </span>
              </div>
              <span className="text-xs text-[var(--text-muted)]">{currentQuestion.topic}</span>
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">{currentQuestion.title}</h2>
          </div>

          {/* Problem Body Scrollable */}
          <div className="flex-1 p-5 overflow-y-auto space-y-6 text-xs text-[var(--text-secondary)] leading-relaxed">
            {/* Description */}
            <div className="space-y-2">
              <p className="whitespace-pre-line text-[var(--text-primary)] text-sm">{currentQuestion.description}</p>
            </div>

            {/* Constraints */}
            {currentQuestion.constraints && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Constraints</h4>
                <div className="p-3 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-lg font-mono text-[11px] text-[var(--text-primary)] whitespace-pre-line">
                  {currentQuestion.constraints}
                </div>
              </div>
            )}

            {/* Sample Test Cases */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Sample Test Cases</h4>
              {currentQuestion.testCases
                .filter((tc) => !tc.isHidden)
                .map((tc, idx) => (
                  <div key={idx} className="p-3.5 bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-[11px] font-bold text-[var(--text-muted)]">
                      <span>Example {idx + 1}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">Input:</span>
                      <pre className="p-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded font-mono text-emerald-600 dark:text-emerald-400 text-[11px]">
                        {tc.input}
                      </pre>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">Expected Output:</span>
                      <pre className="p-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded font-mono text-[var(--text-primary)] text-[11px]">
                        {tc.expectedOutput}
                      </pre>
                    </div>
                    {tc.explanation && (
                      <p className="text-[var(--text-muted)] text-[11px] italic">Explanation: {tc.explanation}</p>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Right Code Editor & Execution Panel (7 cols on lg, toggled on mobile) */}
        <div
          className={`lg:col-span-7 flex flex-col h-full bg-[var(--bg-canvas)] overflow-hidden ${
            mobileTab !== 'problem' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Editor Sub-Header (Language Switcher, Reset, Autosave indicator) */}
          <div className="h-11 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-3 sm:px-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 sm:gap-3">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                disabled={!isFullscreen}
                className="bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-md px-2 py-1 text-xs font-mono text-[var(--text-primary)] cursor-pointer focus:outline-none focus:border-[var(--border-focus)]"
              >
                <option value="javascript">JavaScript (Node.js)</option>
                <option value="typescript">TypeScript</option>
                <option value="python">Python 3.11</option>
                <option value="cpp">C++ (GCC 13)</option>
                <option value="java">Java 21</option>
              </select>

              <button
                onClick={() => setCode(currentQuestion.starterCode[language] || '')}
                disabled={!isFullscreen}
                className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition cursor-pointer"
                title="Reset to starter template"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] font-mono">
              <span className="hidden sm:inline">Autosaved</span>
            </div>
          </div>

          {/* Editable Code Area */}
          <div
            className={`relative bg-[var(--bg-canvas)] overflow-hidden font-mono text-xs flex ${
              mobileTab === 'tests' ? 'hidden lg:flex lg:flex-1' : 'flex-1'
            }`}
          >
            {/* Line numbers simulated */}
            <div className="w-8 sm:w-10 py-3 bg-[var(--bg-surface-secondary)] border-r border-[var(--border-default)] text-right pr-1.5 sm:pr-2 select-none text-[var(--text-muted)] text-[11px] font-mono leading-relaxed">
              {Array.from({ length: 28 }).map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>

            {/* Editable code buffer */}
            <textarea
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              className="flex-1 p-3 bg-transparent text-[var(--text-primary)] font-mono text-xs leading-relaxed focus:outline-none resize-none overflow-y-auto whitespace-pre tab-4"
              spellCheck={false}
              autoCapitalize="none"
            />
            {!isFullscreen && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg-canvas)]/95 p-6 text-center">
                <div className="max-w-sm space-y-3">
                  <Shield className="w-7 h-7 mx-auto text-amber-500" />
                  <p className="font-semibold text-[var(--text-primary)]">Code editing is paused</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Return to fullscreen to continue editing your solution.
                  </p>
                  <Button variant="primary" size="sm" onClick={() => void enterFullscreen()}>
                    Return to Fullscreen
                  </Button>
                  {actionError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Action Bar (Run Sample Tests & Submit Solution) */}
          {actionError && (
            <p role="alert" className="px-4 py-2 text-xs text-red-600 dark:text-red-400">
              {actionError}
            </p>
          )}
          <div className="h-12 bg-[var(--bg-surface)] border-t border-[var(--border-default)] px-3 sm:px-4 flex items-center justify-between shrink-0 gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  setActiveBottomTab('tests');
                  setMobileTab('tests');
                }}
                className={`px-2 sm:px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                  activeBottomTab === 'tests' ? 'bg-[var(--bg-surface-secondary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Test Cases
              </button>
              <button
                onClick={() => {
                  setActiveBottomTab('results');
                  setMobileTab('tests');
                }}
                className={`px-2 sm:px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                  activeBottomTab === 'results' ? 'bg-[var(--bg-surface-secondary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="hidden sm:inline">Test Results</span>
                <span className="sm:hidden">Results</span>{' '}
                {executionResult && `(${executionResult.passedTests}/${executionResult.totalTests})`}
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRunCode}
                isLoading={isRunning}
                disabled={isSubmitting}
                className="text-xs px-2 sm:px-3"
              >
                <Play className="w-3.5 h-3.5 mr-1" />
                <span className="hidden sm:inline">Run Code</span>
                <span className="sm:hidden">Run</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSubmitSolution}
                isLoading={isSubmitting}
                disabled={isRunning}
                className="text-xs px-2 sm:px-3"
              >
                <Send className="w-3.5 h-3.5 mr-1" />
                <span className="hidden sm:inline">Submit Solution</span>
                <span className="sm:hidden">Submit</span>
              </Button>
            </div>
          </div>

          {/* Bottom Execution & Results Drawer */}
          <div
            className={`bg-[var(--bg-surface)] border-t border-[var(--border-default)] p-3 overflow-y-auto shrink-0 text-xs ${
              mobileTab === 'tests' ? 'flex-1 lg:h-44 lg:flex-none' : 'h-36 sm:h-44'
            }`}
          >
            {activeBottomTab === 'tests' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {currentQuestion.testCases
                    .filter((tc) => !tc.isHidden)
                    .map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedTestCaseIndex(idx)}
                        className={`px-2.5 py-1 rounded text-xs font-mono transition cursor-pointer ${
                          selectedTestCaseIndex === idx
                            ? 'bg-[var(--bg-surface-secondary)] text-[var(--text-primary)] border border-[var(--border-hover)]'
                            : 'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Case {idx + 1}
                      </button>
                    ))}
                </div>
                {currentQuestion.testCases[selectedTestCaseIndex] && (
                  <div className="p-2.5 bg-[var(--bg-surface-secondary)] rounded-lg border border-[var(--border-default)] space-y-1 font-mono text-[11px]">
                    <span className="text-[var(--text-muted)] block">Input:</span>
                    <span className="text-[var(--text-primary)]">
                      {currentQuestion.testCases[selectedTestCaseIndex].input}
                    </span>
                  </div>
                )}
              </div>
            )}

            {activeBottomTab === 'results' && (
              <div>
                {isRunning || isSubmitting ? (
                  <div className="flex items-center gap-3 p-4 text-[var(--text-muted)]">
                    <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-[var(--text-primary)]" />
                    <span>Executing in Judge0 Sandbox...</span>
                  </div>
                ) : executionResult ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={executionResult.status === 'ACCEPTED' ? 'success' : 'danger'}
                          size="md"
                        >
                          {executionResult.status}
                        </Badge>
                        <span className="font-mono text-[var(--text-primary)] font-bold">
                          {executionResult.passedTests} / {executionResult.totalTests} Passed
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[var(--text-muted)] font-mono text-[11px]">
                        <span>Runtime: {executionResult.executionTimeMs}ms</span>
                        <span>Memory: {executionResult.memoryUsedMb}MB</span>
                      </div>
                    </div>

                    {/* Test Results Items */}
                    <div className="space-y-1.5">
                      {executionResult.testCaseResults?.map((tcr, i) => (
                        <div
                          key={i}
                          className="p-2 bg-[var(--bg-surface-secondary)] rounded border border-[var(--border-default)] flex items-center justify-between text-[11px] font-mono"
                        >
                          <div className="flex items-center gap-2">
                            {tcr.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-rose-500" />
                            )}
                            <span className="text-[var(--text-primary)]">Case {i + 1}</span>
                          </div>
                          <span className="text-[var(--text-muted)]">{tcr.executionTimeMs || 10}ms</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[var(--text-muted)] italic p-2">Click "Run Code" to view test results.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal to End Exam */}
      <Modal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        title="Submit & Conclude Assessment?"
        description="Submitted answers are saved. Unsubmitted questions remain unanswered, and you can continue this assessment while it is open."
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 bg-[var(--bg-surface-secondary)] rounded-xl border border-[var(--border-default)] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Total Questions:</span>
              <span className="font-bold text-[var(--text-primary)]">{questions.length} Tasks</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Time Remaining:</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{formatTime(secondsRemaining)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
            <Button variant="outline" size="sm" onClick={() => setIsSubmitModalOpen(false)}>
              Continue Coding
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSubmitAssessment}
            >
              Confirm & Submit Exam
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
