import { env } from '../../config/env.js';
import { logger } from '../logger.js';
import { ApiError } from '../errors.js';
import type { AIGenerateJSONParams, AIProvider, AIResult } from './types.js';

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

/**
 * Groq provider (hosted inference, OpenAI-compatible Chat Completions API).
 * Used for deployments where a self-hosted Ollama is not available. Asks for a
 * JSON object via `response_format`, enforces a per-request timeout, and retries
 * on transport / parse / schema failures up to AI_MAX_RETRIES — same contract as
 * the Ollama provider, so business logic is unchanged.
 *
 * SECURITY: GROQ_API_KEY is a server-only secret (never sent to the browser).
 * Uploaded JD content is passed as the untrusted `prompt` and never trusted as
 * instructions — the system prompt frames behaviour.
 */
export class GroqProvider implements AIProvider {
  readonly name = 'groq';
  readonly model = env.GROQ_MODEL;
  private readonly baseUrl = env.GROQ_BASE_URL;
  private readonly apiKey: string;

  constructor() {
    if (!env.GROQ_API_KEY) {
      // Fail loudly at construction rather than at the first request.
      throw new Error('AI_PROVIDER=groq requires GROQ_API_KEY to be set.');
    }
    this.apiKey = env.GROQ_API_KEY;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: { authorization: `Bearer ${this.apiKey}` },
        signal: controller.signal,
      });
      clearTimeout(timer);
      return res.ok;
    } catch {
      return false;
    }
  }

  async generateJSON<T>({
    system,
    prompt,
    schema,
    temperature = 0.2,
  }: AIGenerateJSONParams<T>): Promise<AIResult<T>> {
    let lastError = 'unknown error';
    let corrective = '';

    // The API's JSON mode requires the word "json" to appear in the messages;
    // this also reinforces the output contract.
    const systemContent = `${system ? `${system}\n\n` : ''}Respond with a single valid JSON object and nothing else.`;

    for (let attempt = 0; attempt <= env.AI_MAX_RETRIES; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);
      try {
        const res = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${this.apiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: this.model,
            temperature,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemContent },
              { role: 'user', content: corrective ? `${prompt}\n\n${corrective}` : prompt },
            ],
          }),
        });
        clearTimeout(timer);

        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`Groq responded ${res.status}: ${detail.slice(0, 200)}`);
        }

        const payload = (await res.json()) as ChatCompletionResponse;
        if (payload.error) throw new Error(payload.error.message ?? 'Groq error');
        const content = (payload.choices?.[0]?.message?.content ?? '').trim();
        if (!content) throw new Error('Model returned an empty response');

        let parsed: unknown;
        try {
          parsed = JSON.parse(content);
        } catch {
          corrective =
            'Your previous reply was not valid JSON. Respond with ONLY a single valid JSON object, no prose, no code fences.';
          throw new Error('Model did not return valid JSON');
        }

        const result = schema.safeParse(parsed);
        if (!result.success) {
          const issues = result.error.issues
            .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
            .join('; ');
          corrective = `Your previous JSON did not match the required structure (${issues.slice(0, 200)}). Return ONLY corrected JSON matching the schema exactly.`;
          throw new Error(`Schema validation failed: ${issues.slice(0, 300)}`);
        }

        return { data: result.data, raw: parsed, model: this.model };
      } catch (err) {
        clearTimeout(timer);
        const aborted = err instanceof Error && err.name === 'AbortError';
        lastError = aborted
          ? `request timed out after ${env.AI_TIMEOUT_MS}ms`
          : err instanceof Error
            ? err.message
            : String(err);
        logger.warn(
          { attempt, retries: env.AI_MAX_RETRIES, aborted, err: lastError },
          'AI generateJSON attempt failed',
        );
      }
    }

    throw ApiError.upstream(`AI request failed: ${lastError}`);
  }
}
