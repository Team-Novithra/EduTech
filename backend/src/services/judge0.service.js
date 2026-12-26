const configuredBaseUrl = process.env.JUDGE0_BASE_URL || 'https://ce.judge0.com';
const JUDGE0_BASE_URL = (/^https?:\/\//i.test(configuredBaseUrl)
  ? configuredBaseUrl
  : `https://${configuredBaseUrl}`
).replace(/\/+$/, '');
const POLL_INTERVAL_MS = Number(process.env.JUDGE0_POLL_INTERVAL_MS || 1000);
const POLL_TIMEOUT_MS = Number(process.env.JUDGE0_POLL_TIMEOUT_MS || 90000);

const LANGUAGE_IDS = {
  javascript: 63,
  typescript: 74,
  python: 71,
  cpp: 54,
  java: 62,
};

function headers() {
  const result = { 'Content-Type': 'application/json' };
  if (process.env.JUDGE0_API_KEY && process.env.JUDGE0_API_HOST) {
    result['X-RapidAPI-Key'] = process.env.JUDGE0_API_KEY;
    result['X-RapidAPI-Host'] = process.env.JUDGE0_API_HOST;
  }
  return result;
}

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(POLL_TIMEOUT_MS),
      headers: { ...headers(), ...(options.headers || {}) },
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw Object.assign(new Error('Judge0 request timed out'), { status: 504 });
    }
    throw Object.assign(new Error('Unable to reach Judge0'), { status: 502 });
  }

  if (!response.ok) {
    const message = await response.text();
    console.error(`Judge0 returned HTTP ${response.status}: ${message.slice(0, 500)}`);
    throw Object.assign(new Error('Judge0 could not process this request'), { status: 502 });
  }
  try {
    return await response.json();
  } catch {
    throw Object.assign(new Error('Judge0 returned an invalid response'), { status: 502 });
  }
}

async function execute({ sourceCode, language, input = '' }) {
  const languageId = typeof language === 'number' ? language : LANGUAGE_IDS[String(language).toLowerCase()];
  if (!languageId) throw Object.assign(new Error(`Unsupported language: ${language}`), { status: 400 });

  const tokenResult = await request(
    `${JUDGE0_BASE_URL}/submissions?base64_encoded=false&wait=false`,
    {
      method: 'POST',
      body: JSON.stringify({
        source_code: sourceCode,
        language_id: languageId,
        stdin: input,
        cpu_time_limit: Number(process.env.JUDGE0_CPU_TIME_LIMIT || 5),
        memory_limit: Number(process.env.JUDGE0_MEMORY_LIMIT || 128000),
      }),
    },
  );

  if (!tokenResult.token) throw Object.assign(new Error('Judge0 did not return an execution token'), { status: 502 });

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, Math.min(POLL_INTERVAL_MS, Math.max(0, deadline - Date.now()))));
    const result = await request(
      `${JUDGE0_BASE_URL}/submissions/${encodeURIComponent(tokenResult.token)}?base64_encoded=false`,
      { method: 'GET' },
    );
    if (result.status && result.status.id > 2) return result;
  }

  throw Object.assign(new Error('Code execution timed out while waiting for Judge0'), { status: 504 });
}

async function listLanguages() {
  const languages = await request(`${JUDGE0_BASE_URL}/languages/`, { method: 'GET' });
  return Array.isArray(languages)
    ? languages.map(({ id, name }) => ({ id, name }))
    : [];
}

module.exports = { execute, listLanguages, LANGUAGE_IDS };
