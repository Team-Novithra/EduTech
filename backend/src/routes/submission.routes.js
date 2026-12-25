const express = require('express');
const ts = require('typescript');
const store = require('../data/store');
const { execute, listLanguages } = require('../services/judge0.service');

const router = express.Router();

router.get('/languages', async (_request, response, next) => {
  try {
    response.json(await listLanguages());
  } catch (error) {
    next(error);
  }
});

function parseFunctionArgs(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return [];
  const assignments = [...trimmed.matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)\s*=\s*/g)];
  if (assignments.length) {
    return assignments.map((match, index) => {
      const nextIndex = index + 1 < assignments.length ? assignments[index + 1].index : trimmed.length;
      let value = trimmed.slice(match.index + match[0].length, nextIndex).replace(/,\s*$/, '').trim();
      try { return JSON.parse(value); } catch { return value; }
    });
  }
  if (trimmed.includes('\n')) {
    return trimmed.split('\n').map((line) => {
      try { return JSON.parse(line.trim()); } catch { return line.trim(); }
    });
  }
  try { return [JSON.parse(trimmed)]; } catch { return [trimmed]; }
}

function findFunctionName(sourceCode, language) {
  const scriptKind = language === 'typescript' ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sourceFile = ts.createSourceFile('solution', sourceCode, ts.ScriptTarget.Latest, true, scriptKind);
  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) return statement.name.text;
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        declaration.initializer &&
        (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))
      ) {
        return declaration.name.text;
      }
    }
  }
  return 'solution';
}

function functionSource(sourceCode, language, args) {
  if (language === 'javascript' || language === 'typescript') {
    const functionName = findFunctionName(sourceCode, language);
    const wrappedSource = `${sourceCode}\nconst __args = ${JSON.stringify(args)};\nconst __result = ${functionName}(...__args);\nconsole.log(JSON.stringify(__result));`;
    if (language === 'typescript') {
      return ts.transpileModule(wrappedSource, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.CommonJS,
        },
      }).outputText;
    }
    return wrappedSource;
  }
  if (language === 'python') {
    return `${sourceCode}\nimport json\n__args = json.loads(${JSON.stringify(JSON.stringify(args))})\nprint(json.dumps(solution(*__args)))`;
  }
  if (language === 'cpp') {
    const vectorNumbers = (value) => {
      if (Array.isArray(value)) return `{${value.join(',')}}`;
      return '{}';
    };
    if (Array.isArray(args) && args.length === 2 && Array.isArray(args[0]) && typeof args[1] === 'number') {
      return `#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n${sourceCode}\nint main() {\n  vector<int> nums = ${vectorNumbers(args[0])};\n  int target = ${args[1]};\n  vector<int> result = solution(nums, target);\n  cout << '[';\n  for (size_t i = 0; i < result.size(); ++i) {\n    if (i) cout << ',';\n    cout << result[i];\n  }\n  cout << ']';\n  return 0;\n}`;
    }
    if (Array.isArray(args) && args.length === 1 && typeof args[0] === 'string') {
      return `#include <iostream>\n#include <string>\nusing namespace std;\n${sourceCode}\nint main() {\n  string s = ${JSON.stringify(args[0])};\n  cout << (solution(s) ? \"true\" : \"false\");\n  return 0;\n}`;
    }
    if (Array.isArray(args) && args.length === 2 && args.every((value) => typeof value === 'string')) {
      return `#include <iostream>\n#include <string>\nusing namespace std;\n${sourceCode}\nint main() {\n  string text1 = ${JSON.stringify(args[0])};\n  string text2 = ${JSON.stringify(args[1])};\n  cout << solution(text1, text2);\n  return 0;\n}`;
    }
  }
  if (language === 'java') {
    if (Array.isArray(args) && args.length === 2 && Array.isArray(args[0]) && typeof args[1] === 'number') {
      return `import java.util.*;\n${sourceCode}\npublic class Main {\n  public static void main(String[] argv) {\n    int[] nums = ${JSON.stringify(args[0]).replace('[', '{').replace(']', '}')};\n    int target = ${args[1]};\n    int[] result = new Solution().solution(nums, target);\n    System.out.print(\"[\" + result[0] + \",\" + result[1] + \"]\");\n  }\n}`;
    }
    if (Array.isArray(args) && args.length === 1 && typeof args[0] === 'string') {
      return `import java.util.*;\n${sourceCode}\npublic class Main {\n  public static void main(String[] argv) {\n    System.out.print(new Solution().solution(${JSON.stringify(args[0])}));\n  }\n}`;
    }
    if (Array.isArray(args) && args.length === 2 && args.every((value) => typeof value === 'string')) {
      return `import java.util.*;\n${sourceCode}\npublic class Main {\n  public static void main(String[] argv) {\n    System.out.print(new Solution().solution(${JSON.stringify(args[0])}, ${JSON.stringify(args[1])}));\n  }\n}`;
    }
  }
  return sourceCode;
}

function normalize(value) {
  const text = String(value ?? '').trim();
  try {
    return JSON.stringify(JSON.parse(text)).replace(/\s+/g, '');
  } catch {
    return text.replace(/\s+/g, '');
  }
}

router.post('/run', async (request, response, next) => {
  try {
    const body = request.body || {};
    const question = store.getQuestion(body.questionId || body.problemSlug);
    const suppliedTestCases = Array.isArray(body.testCases) && body.testCases.length > 0
      ? body.testCases
      : null;
    if (!question && !suppliedTestCases) {
      return response.status(404).json({ message: 'Problem not found and no test cases were supplied' });
    }
    const language = body.language || 'javascript';
    const testCases = suppliedTestCases || question.testCases.filter((testCase) => !testCase.isHidden);
    if (!body.sourceCode) return response.status(400).json({ message: 'sourceCode is required' });
    if (testCases.length === 0) return response.status(400).json({ message: 'At least one test case is required' });

    const results = [];
    let totalRuntime = 0;
    let maxMemory = 0;
    for (const testCase of testCases) {
      const args = parseFunctionArgs(testCase.input);
      const sourceCode = ['javascript', 'typescript', 'python', 'cpp', 'java'].includes(language)
        ? functionSource(body.sourceCode, language, args)
        : body.sourceCode;
      const execution = await execute({
        sourceCode,
        language: language === 'typescript' ? 'javascript' : language,
        input: ['cpp', 'java'].includes(language) ? testCase.input : '',
      });
      const statusId = execution.status?.id;
      const judgeStatus = statusId === 3 ? 'ACCEPTED'
        : statusId === 4 ? 'WRONG_ANSWER'
        : statusId === 5 ? 'TIME_LIMIT_EXCEEDED'
        : statusId === 6 ? 'COMPILATION_ERROR'
        : statusId >= 7 && statusId <= 14 ? 'RUNTIME_ERROR'
        : 'INTERNAL_ERROR';
      const passed = statusId === 3 && normalize(execution.stdout) === normalize(testCase.expectedOutput);
      const status = passed ? 'ACCEPTED' : judgeStatus === 'ACCEPTED' ? 'WRONG_ANSWER' : judgeStatus;
      results.push({
        testCaseId: testCase.id,
        status,
        passed,
        input: testCase.input,
        expectedOutput: testCase.expectedOutput,
        actualOutput: testCase.isHidden ? undefined : execution.stdout?.trim(),
        executionTimeMs: Number(execution.time || 0) * 1000,
        memoryUsedMb: Number(execution.memory || 0) / 1024,
        errorMessage: testCase.isHidden ? undefined : execution.stderr?.trim() || execution.compile_output?.trim() || execution.message?.trim(),
        isHidden: testCase.isHidden,
      });
      totalRuntime += Number(execution.time || 0) * 1000;
      maxMemory = Math.max(maxMemory, Number(execution.memory || 0) / 1024);
    }

    const passedTests = results.filter((result) => result.passed).length;
    const status = passedTests === results.length
      ? 'ACCEPTED'
      : results.find((result) => result.status !== 'WRONG_ANSWER')?.status || 'WRONG_ANSWER';
    return response.json({
      status,
      score: results.length ? Math.round((passedTests / results.length) * 100) : 0,
      maxScore: 100,
      totalTests: results.length,
      passedTests,
      executionTimeMs: Math.round(totalRuntime),
      memoryUsedMb: Number(maxMemory.toFixed(1)),
      testCaseResults: results,
      stdout: passedTests === results.length ? `All ${results.length} test cases passed successfully.` : `${passedTests}/${results.length} test cases passed.`,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', (request, response) => {
  response.json(store.listSubmissions(request.query));
});

router.get('/:id', (request, response) => {
  const submission = store.getSubmission(request.params.id);
  if (!submission) return response.status(404).json({ message: 'Submission not found' });
  return response.json(submission);
});

router.post('/', (request, response) => {
  if (!request.body?.questionId && !request.body?.problemSlug) {
    return response.status(400).json({ message: 'questionId is required' });
  }
  const submission = store.createSubmission({
    ...request.body,
    questionId: request.body.questionId || request.body.problemSlug,
  });
  response.status(201).json(submission);
});

module.exports = router;
