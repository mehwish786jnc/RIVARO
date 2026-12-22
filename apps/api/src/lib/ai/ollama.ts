import { env } from '../../config/env.js';
import { logger } from '../logger.js';
import { ApiError } from '../errors.js';
import type { AIGenerateJSONParams, AIProvider, AIResult } from './types.js';

interface OllamaTagsResponse {
  models?: Array<{ name?: string; model?: string }>;
}

interface OllamaGenerateResponse {
  response?: string;
  error?: string;
}

/**
 * Ollama provider (local development). Talks to the Ollama HTTP API, asks for
 * JSON-formatted output, enforces a per-request timeout, and retries on
 * transport / parse / schema failures up to AI_MAX_RETRIES.
 */
export class OllamaProvider implements AIProvider {
  readonly name = 'ollama';
  readonly model = env.OLLAMA_MODEL;
  private readonly baseUrl = env.OLLAMA_BASE_URL;

  async isAvailable(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${this.baseUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return false;
      const body = (await res.json()) as OllamaTagsResponse;
      const names = (body.models ?? []).map((m) => m.name ?? m.model ?? '');
      // Available if the server is up and the configured model is pulled.
      return names.some((n) => n === this.model || n.startsWith(`${this.model}:`) || n.split(':')[0] === this.model.split(':')[0]);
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

    for (let attempt = 0; attempt <= env.AI_MAX_RETRIES; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);
      try {
        const res = await fetch(`${this.baseUrl}/api/generate`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: this.model,
            system,
            prompt: corrective ? `${prompt}\n\n${corrective}` : prompt,
            format: 'json',
            stream: false,
            options: { temperature },
          }),
        });
        clearTimeout(timer);

        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`Ollama responded ${res.status}: ${detail.slice(0, 200)}`);
        }

        const payload = (await res.json()) as OllamaGenerateResponse;
        if (payload.error) throw new Error(payload.error);
        const content = (payload.response ?? '').trim();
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
