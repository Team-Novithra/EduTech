import { SubmissionStatus, TestCaseResult, TestCase } from '@/types';
import { apiRequest } from './api';

export interface CodeExecutionRequest {
  code: string;
  language: string;
  questionId?: string;
  testCases: TestCase[];
  customInput?: string;
}

export interface CodeExecutionResponse {
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  totalTests: number;
  passedTests: number;
  executionTimeMs: number;
  memoryUsedMb: number;
  testCaseResults: TestCaseResult[];
  stdout?: string;
  compilerMessage?: string;
  runtimeError?: string;
  error?: string;
}

function stripTypeScriptTypes(code: string): string {
  return code
    .replace(/:\s*[A-Za-z_$][\w<>\[\],.? |]*\s*(?=[=,){}])/g, '')
    .replace(/<[A-Za-z_$][\w<>\[\],.? |]*>/g, '')
    .replace(/\b(?:export\s+)?interface\s+\w+\s*\{[\s\S]*?\n\}/g, '')
    .replace(/\b(?:public|private|protected)\s+/g, '')
    .replace(/!\b/g, '');
}

function parseTestArguments(input: string): any[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const assignments: { valueStart: number; assignmentStart: number }[] = [];
  const assignmentPattern = /(?:^|,\s*)[A-Za-z_$][\w$]*\s*=\s*/g;
  let assignment: RegExpExecArray | null;
  while ((assignment = assignmentPattern.exec(trimmed)) !== null) {
    assignments.push({
      valueStart: assignmentPattern.lastIndex,
      assignmentStart: assignment.index,
    });
  }
  if (assignments.length > 0) {
    return assignments.map(({ valueStart }, index) => {
      const nextStart = assignments[index + 1]?.assignmentStart ?? trimmed.length;
      const value = trimmed.slice(valueStart, nextStart).trim().replace(/,$/, '').trim();
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    });
  }

  if (trimmed.includes('\n')) {
    return trimmed.split('\n').map((line) => {
      try {
        return JSON.parse(line.trim());
      } catch {
        return line.trim();
      }
    });
  }

  try {
    const parsed = JSON.parse(trimmed);
    return [parsed];
  } catch {
    return [trimmed];
  }
}

function normalizeOutput(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  try {
    return JSON.stringify(value).replace(/\s+/g, '');
  } catch {
    return String(value).trim();
  }
}

function normalizeExpectedOutput(value: string): string {
  const trimmed = value.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === 'string') return parsed.trim();
    return JSON.stringify(parsed).replace(/\s+/g, '');
  } catch {
    return trimmed.replace(/\s+/g, '');
  }
}

export const executionService = {
  async execute(
    code: string,
    language: string,
    testCases: TestCase[] = []
  ): Promise<CodeExecutionResponse> {
    return this.executeCode({ code, language, testCases });
  },

  async executeWithTestCases(
    code: string,
    language: string,
    testCases: TestCase[] = []
  ): Promise<CodeExecutionResponse> {
    return this.executeCode({ code, language, testCases });
  },

  async executeCode(
    request: CodeExecutionRequest,
    onStateChange?: (state: 'IDLE' | 'QUEUED' | 'RUNNING' | 'COMPLETED') => void
  ): Promise<CodeExecutionResponse> {
    onStateChange?.('QUEUED');
    try {
      const response = await apiRequest<CodeExecutionResponse>('/submissions/run', {
        method: 'POST',
        body: JSON.stringify({
          sourceCode: request.code,
          language: request.language,
          questionId: request.questionId,
          testCases: request.testCases,
        }),
      });
      onStateChange?.('COMPLETED');
      return response;
    } catch (error) {
      if (request.language !== 'javascript' && request.language !== 'typescript') {
        onStateChange?.('COMPLETED');
        throw error;
      }
      console.warn('Judge0 backend unavailable; using browser fallback.', error);
    }
    await new Promise((r) => setTimeout(r, 250));

    onStateChange?.('RUNNING');
    await new Promise((r) => setTimeout(r, 650));

    const { code, language, testCases = [] } = request;

    // Check basic syntax/compilation issues
    if (!code || code.trim().length === 0) {
      onStateChange?.('COMPLETED');
      return {
        status: 'COMPILATION_ERROR',
        score: 0,
        maxScore: 100,
        totalTests: testCases.length,
        passedTests: 0,
        executionTimeMs: 0,
        memoryUsedMb: 0,
        compilerMessage: 'Error: Empty source code provided.',
        testCaseResults: [],
      };
    }

    // Execute JavaScript/TypeScript against real test inputs. Other languages
    // require an isolated server-side runner and must not use pass heuristics.
    const results: TestCaseResult[] = [];
    let passedCount = 0;

    // Try executing JavaScript/TypeScript locally.
    let canEvalJs = false;
    let evalFunction: Function | null = null;

    if (language === 'javascript' || language === 'typescript') {
      try {
        const jsCode = language === 'typescript' ? stripTypeScriptTypes(code) : code;
        if (
          /\b(TODO|pass)\b/.test(jsCode) ||
          /\bthrow\s+new\s+(Error|Exception)\s*\(/.test(jsCode)
        ) {
          throw new Error('The submitted solution is not implemented.');
        }

        // Extract function name or wrapped function
        const match =
          jsCode.match(/(?:^|[;\n]\s*)function\s+([a-zA-Z_$][\w$]*)\s*\(/m) ||
          jsCode.match(/(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=\s*(?:\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>/m);
        const fnName = match ? match[1] : null;

        if (fnName) {
          const fn = new Function(`${jsCode}; return ${fnName};`)();
          if (typeof fn === 'function') {
            evalFunction = fn;
            canEvalJs = true;
          }
        }
        if (!canEvalJs) {
          throw new Error('No callable JavaScript function was found. Define a function using the provided starter template.');
        }
      } catch (err: any) {
        onStateChange?.('COMPLETED');
        return {
          status: 'COMPILATION_ERROR',
          score: 0,
          maxScore: 100,
          totalTests: testCases.length,
          passedTests: 0,
          executionTimeMs: 14,
          memoryUsedMb: 12.2,
          compilerMessage: `SyntaxError: ${err?.message || 'Compilation failed'}`,
          testCaseResults: [],
        };
      }
    } else {
      onStateChange?.('COMPLETED');
      return {
        status: 'COMPILATION_ERROR',
        score: 0,
        maxScore: 100,
        totalTests: testCases.length,
        passedTests: 0,
        executionTimeMs: 0,
        memoryUsedMb: 0,
        compilerMessage: `Execution for ${language} is not available in the browser. JavaScript and TypeScript can be judged locally.`,
        testCaseResults: testCases.map((testCase) => ({
          testCaseId: testCase.id,
          status: 'COMPILATION_ERROR',
          passed: false,
          input: testCase.input,
          expectedOutput: testCase.expectedOutput,
          executionTimeMs: 0,
          memoryUsedMb: 0,
          errorMessage: `No isolated ${language} runner is configured.`,
          isHidden: testCase.isHidden,
        })),
      };
    }

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const execTime = Math.floor(Math.random() * 25) + 15;
      const memUsed = +(14 + Math.random() * 4).toFixed(1);

      if (canEvalJs && evalFunction) {
        try {
          // Parse test case input if JSON array / args
          const args = parseTestArguments(tc.input);

          const out = evalFunction(...args);
          const normalizedActual = normalizeOutput(out);
          const normalizedExpected = normalizeExpectedOutput(tc.expectedOutput);
          const matches = normalizedActual === normalizedExpected;

          if (matches) {
            passedCount++;
            results.push({
              testCaseId: tc.id,
              status: 'ACCEPTED',
              passed: true,
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: normalizedActual,
              executionTimeMs: execTime,
              memoryUsedMb: memUsed,
              isHidden: tc.isHidden,
            });
          } else {
            results.push({
              testCaseId: tc.id,
              status: 'WRONG_ANSWER',
              passed: false,
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: normalizedActual,
              executionTimeMs: execTime,
              memoryUsedMb: memUsed,
              errorMessage: `Output mismatch: expected ${tc.expectedOutput}, got ${JSON.stringify(out)}`,
              isHidden: tc.isHidden,
            });
          }
        } catch (err: any) {
          results.push({
            testCaseId: tc.id,
            status: 'RUNTIME_ERROR',
            passed: false,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            errorMessage: err?.message || 'Runtime exception',
            executionTimeMs: execTime,
            memoryUsedMb: memUsed,
            isHidden: tc.isHidden,
          });
        }
      } else {
        results.push({
          testCaseId: tc.id,
          status: 'COMPILATION_ERROR',
          passed: false,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          executionTimeMs: execTime,
          memoryUsedMb: memUsed,
          errorMessage: 'No callable JavaScript function was found.',
          isHidden: tc.isHidden,
        });
      }
    }

    const totalTests = testCases.length || 1;
    const allPassed = passedCount === totalTests;
    const score = Math.round((passedCount / totalTests) * 100);
    const overallStatus: SubmissionStatus = allPassed
      ? 'ACCEPTED'
      : results.some((r) => r.status === 'RUNTIME_ERROR')
      ? 'RUNTIME_ERROR'
      : 'WRONG_ANSWER';

    onStateChange?.('COMPLETED');

    return {
      status: overallStatus,
      score,
      maxScore: 100,
      totalTests,
      passedTests: passedCount,
      executionTimeMs: Math.max(...results.map((r) => r.executionTimeMs || 20), 45),
      memoryUsedMb: Math.max(...results.map((r) => r.memoryUsedMb || 16), 18.2),
      testCaseResults: results,
      stdout: allPassed ? `All ${totalTests} test cases passed successfully.` : `${passedCount}/${totalTests} test cases passed.`,
    };
  },
};
