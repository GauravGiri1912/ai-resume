export const maxDuration = 60;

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

const ANALYSIS_SCHEMA = {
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
};

const json = (body, status = 200) => Response.json(body, { status });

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
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model: 'openai/gpt-oss-20b',
      temperature: 0.3,
      max_completion_tokens: 4096,
      reasoning_effort: 'low',
      include_reasoning: false,
      response_format: { type: 'json_schema', json_schema: { name: 'resume_analysis', strict: true, schema: ANALYSIS_SCHEMA } },
      messages: [{ role: 'user', content: prompt }]
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Groq: ${data.error?.message || `HTTP ${response.status}`}`);
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Groq returned an empty response.');
  return text;
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

    try {
      const { resume = '', jobDesc = '' } = await request.json();
      if (typeof resume !== 'string' || typeof jobDesc !== 'string' || resume.trim().length < 50 || jobDesc.trim().length < 50) {
        return json({ error: 'Please provide a complete resume and job description.' }, 400);
      }

      const prompt = `${SYSTEM_PROMPT}\n\nResume:\n${resume.trim()}\n\nJob Description:\n${jobDesc.trim()}`;
      try {
        return json({ text: await callGemini(prompt), provider: 'Gemini' });
      } catch (geminiError) {
        try {
          return json({ text: await callGroq(prompt), provider: 'Groq' });
        } catch (groqError) {
          return json({ error: `Both AI providers failed. ${geminiError.message} | ${groqError.message}` }, 502);
        }
      }
    } catch {
      return json({ error: 'Invalid JSON request body.' }, 400);
    }
  }
};
