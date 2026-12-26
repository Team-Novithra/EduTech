import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { ArrowLeft, ChevronLeft, ChevronRight, RotateCcw, Send, Play } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { executionService, CodeExecutionResponse } from '@/services/executionService';
import { questionService } from '@/services/questionService';
import { studentService } from '@/services/studentService';
import { useThemeStore } from '@/stores/useThemeStore';
import { Question } from '@/types';

interface ProblemWorkspacePageProps {
  role: 'INSTRUCTOR' | 'STUDENT';
}

export const ProblemWorkspacePage: React.FC<ProblemWorkspacePageProps> = ({ role }) => {
  const { problemId } = useParams<{ problemId: string }>();
  const navigate = useNavigate();
  const { theme } = useThemeStore();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoaded, setQuestionsLoaded] = useState(false);
  const [language, setLanguage] = useState('javascript');
  const [codeByLanguage, setCodeByLanguage] = useState<Record<string, string>>({});
  const [result, setResult] = useState<CodeExecutionResponse | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadQuestions = role === 'STUDENT'
      ? studentService.getPublishedQuestions()
      : questionService.getQuestions({ status: 'PUBLISHED' });

    loadQuestions.then((publishedQuestions) => {
      if (active) setQuestions(publishedQuestions);
    }).catch((loadError: unknown) => {
      if (active) {
        setActionError(loadError instanceof Error ? loadError.message : 'Unable to load problems.');
      }
    }).finally(() => {
      if (active) setQuestionsLoaded(true);
    });

    return () => {
      active = false;
    };
  }, [role]);

  const problem = useMemo(
    () => questions.find((item) => item.id === problemId || item.slug === problemId),
    [questions, problemId]
  );
  const problemIndex = problem ? questions.findIndex((item) => item.id === problem.id) : -1;
  const languages = useMemo(
    () => problem
      ? Object.keys(problem.starterCode).filter((item) => role === 'STUDENT' || item !== 'typescript')
      : [],
    [problem, role]
  );
  const activeCode =
    codeByLanguage[language] ??
    problem?.starterCode[language] ??
    '// Select a language and write your solution here';

  useEffect(() => {
    if (!problem) return;
    if (!languages.includes(language)) {
      setLanguage(languages[0] || 'javascript');
    }
  }, [problem, language, languages]);

  if (!problem) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        {actionError ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">{actionError}</p>
        ) : questionsLoaded ? (
          <div className="text-center">
            <p className="text-sm text-[var(--text-secondary)]">Problem not found in the published library.</p>
            <Link to={role === 'STUDENT' ? '/student/problem-library' : '/instructor/problem-library'} className="mt-2 inline-block text-sm underline">
              Back to Problem Library
            </Link>
          </div>
        ) : <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-[var(--text-primary)]" />}
      </div>
    );
  }

  const basePath = role === 'INSTRUCTOR' ? '/instructor/problem-library' : '/student/problem-library';
  const navigateTo = (nextIndex: number) => {
    if (nextIndex >= 0 && nextIndex < questions.length) {
      navigate(`${basePath}/${questions[nextIndex].id}`);
      setResult(null);
    }
  };

  const runCode = async (submit: boolean) => {
    setIsRunning(true);
    setResult(null);
    setActionError(null);
    try {
      const visibleTests = submit
        ? problem.testCases
        : problem.testCases.filter((testCase) => !testCase.isHidden);
      const response = await executionService.executeCode({
        code: activeCode,
        language,
        questionId: problem.id,
        testCases: visibleTests,
      });
      setResult(response);

      if (role === 'STUDENT') {
        const score = Math.round(
          (response.passedTests / Math.max(response.totalTests, 1)) * problem.points
        );
        if (submit) {
          await studentService.createSubmission({
            questionId: problem.id,
            questionTitle: problem.title,
            language,
            code: activeCode,
            status: response.status,
            score,
            maxScore: problem.points,
            totalTests: response.totalTests,
            passedTests: response.passedTests,
            executionTimeMs: response.executionTimeMs,
            memoryUsedMb: response.memoryUsedMb,
            testCaseResults: response.testCaseResults,
          });
        } else {
          await studentService.createExecutionLog({
            questionId: problem.id,
            language,
            code: activeCode,
            status: response.status,
            score,
            maxScore: problem.points,
            totalTests: response.totalTests,
            passedTests: response.passedTests,
            executionTimeMs: response.executionTimeMs,
            memoryUsedMb: response.memoryUsedMb,
            testCaseResults: response.testCaseResults,
            errorMessage: response.error || response.compilerMessage || response.runtimeError,
          });
        }
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save this activity.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="h-[calc(100vh-150px)] min-h-[620px] flex flex-col">
      <div className="h-12 flex items-center justify-between border-b border-[var(--border-default)] mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <Link
            to={basePath}
            className="flex items-center gap-1.5 px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Problem Library
          </Link>
          <span className="h-4 w-px bg-[var(--border-default)]" />
          <button
            disabled={problemIndex <= 0}
            onClick={() => navigateTo(problemIndex - 1)}
            className="p-1 disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <select
            value={problem.id}
            onChange={(event) => navigate(`${basePath}/${event.target.value}`)}
            className="max-w-[220px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)]"
          >
            {questions.map((item) => (
              <option key={item.id} value={item.id}>{item.title}</option>
            ))}
          </select>
          <button
            disabled={problemIndex >= questions.length - 1}
            onClick={() => navigateTo(problemIndex + 1)}
            className="p-1 disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCodeByLanguage((current) => ({ ...current, [language]: problem.starterCode[language] }));
            setResult(null);
          }}
        >
          <RotateCcw className="w-3.5 h-3.5 mr-1" />
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <div className="lg:col-span-5 overflow-y-auto bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">{problem.title}</h2>
            <Badge
              variant={problem.difficulty === 'EASY' ? 'success' : problem.difficulty === 'MEDIUM' ? 'warning' : 'danger'}
              size="sm"
            >
              {problem.difficulty}
            </Badge>
          </div>
          <p className="mt-4 text-sm leading-6 text-[var(--text-secondary)] whitespace-pre-wrap">
            {problem.description}
          </p>
          {problem.examples.length > 0 && (
            <div className="mt-5 space-y-3">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">Examples</h3>
              {problem.examples.map((example, index) => (
                <div key={`${example.input}-${index}`} className="rounded-lg bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] p-3 text-xs">
                  <p><span className="font-semibold text-[var(--text-primary)]">Input:</span> <code>{example.input}</code></p>
                  <p className="mt-1"><span className="font-semibold text-[var(--text-primary)]">Output:</span> <code>{example.output}</code></p>
                  {example.explanation && <p className="mt-1 text-[var(--text-muted)]">{example.explanation}</p>}
                </div>
              ))}
            </div>
          )}
          {problem.constraints.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">Constraints</h3>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-[var(--text-secondary)]">
                {problem.constraints.map((constraint) => <li key={constraint}><code>{constraint}</code></li>)}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 flex flex-col min-h-0 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden">
          <div className="h-11 px-3 flex items-center justify-between border-b border-[var(--border-default)] shrink-0">
            <select
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value);
                setResult(null);
              }}
              className="bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)]"
            >
              {languages.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={isRunning} onClick={() => runCode(false)}>
                <Play className="w-3.5 h-3.5 mr-1" />
                Run
              </Button>
              {role === 'STUDENT' && (
                <Button variant="primary" size="sm" disabled={isRunning} onClick={() => runCode(true)}>
                  <Send className="w-3.5 h-3.5 mr-1" />
                  Submit
                </Button>
              )}
            </div>
          </div>
          <div className="h-[58%] min-h-[300px]">
            <Editor
              height="100%"
              language={language === 'cpp' ? 'cpp' : language}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={activeCode}
              onChange={(value) => setCodeByLanguage((current) => ({ ...current, [language]: value || '' }))}
              options={{ minimap: { enabled: false }, fontSize: 13, lineNumbers: 'on', scrollBeyondLastLine: false }}
            />
          </div>
          <div className="h-[42%] min-h-[160px] border-t border-[var(--border-default)] p-3 overflow-y-auto">
            {actionError && (
              <p role="alert" className="mb-2 text-xs text-red-600 dark:text-red-400">
                {actionError}
              </p>
            )}
            {isRunning && <p className="text-xs text-[var(--text-secondary)]">Running test cases...</p>}
            {!isRunning && !result && <p className="text-xs text-[var(--text-muted)]">Run code to inspect test results.</p>}
            {result && (
              <div className="space-y-2">
                <Badge variant={result.status === 'ACCEPTED' ? 'success' : 'danger'} size="sm">
                  {result.status}
                </Badge>
                <p className="text-xs text-[var(--text-secondary)]">
                  {result.passedTests}/{result.totalTests} test cases passed
                </p>
                {result.testCaseResults.map((test) => (
                  <div key={test.testCaseId} className="text-xs border-t border-[var(--border-default)] pt-2">
                    <span className={test.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                      Test {test.testCaseId}: {test.passed ? 'Passed' : 'Failed'}
                    </span>
                    {test.actualOutput && <pre className="mt-1 whitespace-pre-wrap text-[var(--text-muted)]">Output: {test.actualOutput}</pre>}
                    {test.errorMessage && <pre className="mt-1 whitespace-pre-wrap text-rose-500">{test.errorMessage}</pre>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
