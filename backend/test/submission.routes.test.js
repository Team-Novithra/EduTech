const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const vm = require('node:vm');

const originalBaseUrl = process.env.JUDGE0_BASE_URL;
const originalApiKey = process.env.JUDGE0_API_KEY;
process.env.JUDGE0_BASE_URL = 'ce.judge0.com';
delete process.env.JUDGE0_API_KEY;

const app = require('../src/app');

function postSubmission(port, payload) {
  return new Promise((resolve, reject) => {
    const request = http.request({
      hostname: '127.0.0.1',
      port,
      path: '/api/submissions/run',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, (incoming) => {
      let body = '';
      incoming.setEncoding('utf8');
      incoming.on('data', (chunk) => { body += chunk; });
      incoming.on('end', () => resolve({ status: incoming.statusCode, body: JSON.parse(body) }));
    });
    request.on('error', reject);
    request.end(JSON.stringify(payload));
  });
}

test('runs supplied test cases for Supabase question IDs using Judge0', async (t) => {
  const originalFetch = global.fetch;
  const judgeRequests = [];
  global.fetch = async (url, options = {}) => {
    judgeRequests.push({ url: String(url), options });
    if (options.method === 'POST') {
      return new Response(JSON.stringify({ token: 'test-token' }), { status: 201 });
    }
    return new Response(JSON.stringify({
      status: { id: 3 },
      stdout: '[0,1]',
      time: '0.01',
      memory: 100,
    }), { status: 200 });
  };

  const server = app.listen(0);
  t.after(async () => {
    global.fetch = originalFetch;
    if (originalBaseUrl === undefined) delete process.env.JUDGE0_BASE_URL;
    else process.env.JUDGE0_BASE_URL = originalBaseUrl;
    if (originalApiKey === undefined) delete process.env.JUDGE0_API_KEY;
    else process.env.JUDGE0_API_KEY = originalApiKey;
    await new Promise((resolve) => server.close(resolve));
  });

  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const testCases = [{
    id: 'tc-1',
    input: 'nums = [2,7], target = 9',
    expectedOutput: '[0,1]',
    isHidden: false,
  }];
  const cases = [
    {
      language: 'python',
      sourceCode: 'def solution(nums, target):\n    return [0, 1]',
      languageId: 71,
      wrapperPattern: /solution\(\*__args\)/,
    },
    {
      language: 'typescript',
      sourceCode: 'function twoSum(nums: number[], target: number): number[] { const seen = new Map<number, number>(); seen.set(nums[0], 0); return [0, 1]; }',
      languageId: 63,
      wrapperPattern: /const __result = twoSum\(\.\.\.__args\)/,
    },
    {
      language: 'cpp',
      sourceCode: 'vector<int> solution(vector<int> nums, int target) { return {0, 1}; }',
      languageId: 54,
      wrapperPattern: /solution\(nums, target\)/,
    },
    {
      language: 'java',
      sourceCode: 'class Solution { public int[] solution(int[] nums, int target) { return new int[]{0, 1}; } }',
      languageId: 62,
      wrapperPattern: /new Solution\(\)\.solution\(nums, target\)/,
    },
  ];

  for (const [index, languageCase] of cases.entries()) {
    const response = await postSubmission(port, {
      questionId: 'q_student_supabase_only',
      language: languageCase.language,
      sourceCode: languageCase.sourceCode,
      testCases,
    });
    assert.equal(response.status, 200, languageCase.language);
    assert.equal(response.body.status, 'ACCEPTED', languageCase.language);

    const judgePayload = JSON.parse(judgeRequests[index * 2].options.body);
    assert.match(judgeRequests[index * 2].url, /^https:\/\/ce\.judge0\.com\/submissions\?/);
    assert.equal(judgePayload.language_id, languageCase.languageId);
    assert.match(judgePayload.source_code, languageCase.wrapperPattern);
    if (languageCase.language === 'typescript') {
      assert.match(judgePayload.source_code, /new Map\(\)/);
      assert.doesNotMatch(judgePayload.source_code, /: number|Map<number/);
      const output = [];
      vm.runInNewContext(judgePayload.source_code, {
        console: { log: (value) => output.push(value) },
      });
      assert.deepEqual(output, ['[0,1]']);
    }
  }
  assert.equal(judgeRequests.length, 8);
});
