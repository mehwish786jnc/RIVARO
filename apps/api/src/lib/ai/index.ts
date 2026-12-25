import { env } from '../../config/env.js';
import { OllamaProvider } from './ollama.js';
import { GroqProvider } from './groq.js';
import type { AIProvider } from './types.js';

let singleton: AIProvider | null = null;

/**
 * Returns the configured AI provider (memoised). Selection is driven by
 * `AI_PROVIDER`; adding another hosted provider later is a new `case` here and a
 * new class implementing `AIProvider` — no business-logic changes required.
 */
export function getAIProvider(): AIProvider {
  if (singleton) return singleton;
  switch (env.AI_PROVIDER) {
    case 'groq':
      singleton = new GroqProvider();
      break;
    case 'ollama':
    default:
      singleton = new OllamaProvider();
  }
  return singleton;
}

export * from './types.js';
