export class AiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Service {
  url: string;
  key: string;
}
export interface Ai {
  groq: Service;
  /** Writes better but slower than Groq. Without it, Groq does everything. */
  gemini?: Service & { restsUntil?: number };
}

interface Question {
  prompt: string;
  content: string;
  schema: { name: string; schema: object };
  maxTokens: number;
  temperature: number;
  effort: 'low' | 'medium';
  /** Not worth keeping the person waiting for. */
  optional?: boolean;
  /** Gemini gets the first try, and Groq takes over if that fails. */
  geminiFirst?: boolean;
}

/** Best first. Each model has its own free limit, by the minute and by the day. */
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
/** The limit by the minute clears within this. The limit by the day does not. */
const LONGEST_WAIT_SECONDS = 60;
const GROQ_TIMEOUT_MS = 60_000;

const GEMINI_MODEL = 'gemini-helium';
/** A full resume takes it about 75 seconds. */
const GEMINI_TIMEOUT_MS = 90_000;
/** Its free service stays busy for a while, so nobody waits for it again too soon. */
const GEMINI_REST_MS = 10 * 60_000;
/** Counts its thinking as well as the reply. */
const GEMINI_MAX_TOKENS = 8000;

/** Asks until `parse` accepts the reply, twice at most. */
export async function askAi<T>(
  { groq, gemini }: Ai,
  question: Question,
  parse: (reply: string) => T | null,
): Promise<T> {
  if (gemini && question.geminiFirst && Date.now() >= (gemini.restsUntil ?? 0)) {
    const answer = parse(await tryGemini(gemini, question));
    if (answer) return answer;
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = parse(await ask(groq, question, attempt));
    if (answer) return answer;
  }
  throw new AiError(502, 'The AI reply could not be used.');
}

/** Returns an empty reply when Gemini is busy, slow or out of free use. */
async function tryGemini(gemini: NonNullable<Ai['gemini']>, question: Question): Promise<string> {
  let reason: string;
  try {
    const response = await post(
      `${gemini.url}/v1beta/openai/chat/completions`,
      gemini.key,
      question,
      {
        model: GEMINI_MODEL,
        reasoning_effort: 'low',
        max_completion_tokens: GEMINI_MAX_TOKENS,
      },
      GEMINI_TIMEOUT_MS,
    );
    if (response.ok) return await readReply(response);
    reason = `${response.status}`;
  } catch (error) {
    reason = (error as Error).name;
  }
  gemini.restsUntil = Date.now() + GEMINI_REST_MS;
  console.warn('Gemini did not answer, using Groq for 10 minutes:', reason);
  return '';
}

/** Waits out a short limit, and moves to the next model when the wait would be long. */
async function ask(groq: Service, question: Question, attempt: number): Promise<string> {
  let waited = 0;
  for (const model of GROQ_MODELS) {
    for (;;) {
      const answer = await send(groq, model, question, attempt);
      if (typeof answer === 'string') return answer;
      waited += answer.retryAfter;
      if (question.optional || !(waited <= LONGEST_WAIT_SECONDS)) break;
      await new Promise((done) => setTimeout(done, answer.retryAfter * 1000));
    }
    waited = 0;
  }
  throw new AiError(429, 'The free AI limit was reached.');
}

async function send(
  groq: Service,
  model: string,
  question: Question,
  attempt: number,
): Promise<string | { retryAfter: number }> {
  let response: Response;
  try {
    response = await post(
      `${groq.url}/openai/v1/chat/completions`,
      groq.key,
      question,
      {
        model,
        temperature: question.temperature,
        seed: attempt + 1,
        reasoning_effort: question.effort,
        max_completion_tokens: question.maxTokens,
      },
      GROQ_TIMEOUT_MS,
    );
  } catch {
    throw new AiError(502, 'The AI service did not answer.');
  }
  if (response.status === 429) {
    const seconds = Number(response.headers.get('retry-after') ?? Infinity);
    return { retryAfter: Number.isNaN(seconds) ? Infinity : Math.max(1, seconds) };
  }
  if (response.status === 413)
    throw new AiError(413, 'This resume is too long for the free AI limit.');
  // Groq answers 400 when the model's own output breaks the schema.
  if (response.status === 400) return '';
  if (!response.ok) throw new AiError(502, 'The AI service returned an error.');
  return readReply(response);
}

const post = (url: string, key: string, question: Question, settings: object, timeout: number) =>
  fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      ...settings,
      messages: [
        { role: 'system', content: question.prompt },
        { role: 'user', content: question.content },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { ...question.schema, strict: true },
      },
    }),
    signal: AbortSignal.timeout(timeout),
  });

async function readReply(response: Response): Promise<string> {
  const reply = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  return reply.choices?.[0]?.message?.content ?? '';
}
