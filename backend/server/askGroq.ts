export class AiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Groq {
  url: string;
  key: string;
}

interface Question {
  prompt: string;
  content: string;
  schema: { name: string; schema: object };
  maxTokens: number;
  temperature: number;
  effort: 'low' | 'medium';
}

/** Asks until `parse` accepts the reply, twice at most. */
export async function askGroq<T>(
  groq: Groq,
  question: Question,
  parse: (reply: string) => T | null,
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = parse(await ask(groq, question, attempt));
    if (answer) return answer;
  }
  throw new AiError(502, 'The AI reply could not be used.');
}

async function ask(groq: Groq, question: Question, attempt: number): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${groq.url}/openai/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${groq.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        temperature: question.temperature,
        seed: attempt + 1,
        reasoning_effort: question.effort,
        max_completion_tokens: question.maxTokens,
        messages: [
          { role: 'system', content: question.prompt },
          { role: 'user', content: question.content },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { ...question.schema, strict: true },
        },
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new AiError(502, 'The AI service did not answer.');
  }
  if (response.status === 429) throw new AiError(429, 'The free AI limit was reached.');
  if (response.status === 413)
    throw new AiError(413, 'This resume is too long for the free AI limit.');
  // Groq answers 400 when the model's own output breaks the schema.
  if (response.status === 400) return '';
  if (!response.ok) throw new AiError(502, 'The AI service returned an error.');
  const reply = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  return reply.choices?.[0]?.message?.content ?? '';
}
