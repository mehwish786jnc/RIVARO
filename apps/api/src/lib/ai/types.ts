import type { ZodType, ZodTypeDef } from 'zod';

/** Parameters for a single structured-JSON generation request. */
export interface AIGenerateJSONParams<T> {
  /** System instruction — behaviour + security framing. */
  system?: string;
  /** User prompt — the task and the (untrusted) data to analyze. */
  prompt: string;
  /**
   * Schema the model output MUST satisfy before it is returned. The input type
   * param is left open (`any`) so schemas that transform their input to a
   * different output type still infer `T` from the OUTPUT.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: ZodType<T, ZodTypeDef, any>;
  /** Lower = more deterministic. Defaults to 0.2. */
  temperature?: number;
}

export interface AIResult<T> {
  /** Parsed + validated output. */
  data: T;
  /** Raw parsed JSON, retained for debugging/auditing. */
  raw: unknown;
  /** Model id that produced the result. */
  model: string;
}

/**
 * Swappable AI provider. The rest of the app depends only on this interface,
 * so Ollama (local dev) can be replaced with a hosted provider without touching
 * business logic.
 */
export interface AIProvider {
  readonly name: string;
  readonly model: string;
  /** Cheap reachability/health check used by readiness and pre-flight. */
  isAvailable(): Promise<boolean>;
  /** Generate JSON and validate it against `schema`, with retries. */
  generateJSON<T>(params: AIGenerateJSONParams<T>): Promise<AIResult<T>>;
}
