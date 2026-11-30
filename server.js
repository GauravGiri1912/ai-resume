const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// PM2 polling watch mode reloads this server after saved source changes.
loadEnvFile(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 100_000;
const SYSTEM_PROMPT = `You are a tech-industry recruiter and engineering hiring manager with 10+ years of experience hiring software engineers, data professionals, and technical product talent.

Analyze the provided technical resume against the job description. Prioritize concrete evidence of programming languages, frameworks, cloud platforms, developer tools, system design, testing, security, data skills, open-source work, and project outcomes. Evaluate depth of experience and measurable engineering impact, not just keyword matches. Return only a valid JSON object with these exact fields:
{
  "ats_score": <number 0-100>,
  "summary": "<2-3 sentence assessment>",
  "strengths": ["<strength>", "<strength>", "<strength>", "<strength>"],
  "missing_keywords": ["<keyword>", "<keyword>", "<keyword>", "<keyword>", "<keyword>"],
  "improvements": ["<actionable improvement>", "<actionable improvement>", "<actionable improvement>"]
}

Be specific and concise. missing_keywords must be technical terms from the job description that do not appear in the resume. Strengths and improvements should identify technical evidence a recruiter would look for, such as shipped projects, architecture decisions, test coverage, deployment, scale, reliability, and quantified impact. Do not invent skills or experience. Do not include markdown or any text outside the JSON object.`;

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]]) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    process.env[match[1]] = value;
  }
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) request.destroy();
    });
    request.on('end', () => {
      try { resolve(JSON.parse(body)); } catch { reject(new Error('Invalid request body.')); }
    });
    request.on('error', reject);
  });
}

async function callGemini(prompt) {
  if (!process.env.GEMINI_API_KEY) throw new Error('Gemini key is not configured.');
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 2048, responseMimeType: 'application/json' }
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Gemini: ${data.error?.message || `HTTP ${response.status}`}`);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned an empty response.');
  return text;
}

async function callGroq(prompt) {
  if (!process.env.GROQ_API_KEY) throw new Error('Groq key is not configured.');
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-20b',
      temperature: 0.3,
      max_completion_tokens: 4096,
      reasoning_effort: 'low',
      include_reasoning: false,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'resume_analysis',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              ats_score: { type: 'number', minimum: 0, maximum: 100 },
              summary: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              missing_keywords: { type: 'array', items: { type: 'string' } },
              improvements: { type: 'array', items: { type: 'string' } }
            },
            required: ['ats_score', 'summary', 'strengths', 'missing_keywords', 'improvements'],
            additionalProperties: false
          }
        }
      },
      messages: [{ role: 'user', content: prompt }]
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Groq: ${data.error?.message || `HTTP ${response.status}`}`);
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Groq returned an empty response.');
  return text;
}

async function analyze(body) {
  const resume = typeof body.resume === 'string' ? body.resume.trim() : '';
  const jobDesc = typeof body.jobDesc === 'string' ? body.jobDesc.trim() : '';
  if (resume.length < 50 || jobDesc.length < 50) throw new Error('Please provide a complete resume and job description.');

  const prompt = `${SYSTEM_PROMPT}\n\nResume:\n${resume}\n\nJob Description:\n${jobDesc}`;
  try {
    return { text: await callGemini(prompt), provider: 'Gemini' };
  } catch (geminiError) {
    try {
      return { text: await callGroq(prompt), provider: 'Groq' };
    } catch (groqError) {
      throw new Error(`Both AI providers failed. ${geminiError.message} | ${groqError.message}`);
    }
  }
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'POST' && request.url === '/api/analyze') {
    try {
      sendJson(response, 200, await analyze(await readJson(request)));
    } catch (error) {
      sendJson(response, 502, { error: error.message });
    }
    return;
  }

  if (request.method === 'GET' && (request.url === '/' || request.url === '/index.html')) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(__dirname, 'index.html')).pipe(response);
    return;
  }

  sendJson(response, 404, { error: 'Not found' });
});

server.listen(PORT, () => console.log(`Career Copilot running at http://localhost:${PORT}`));
