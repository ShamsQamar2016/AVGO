import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { BetaRunnableTool } from '@anthropic-ai/sdk/lib/tools/BetaRunnableTool';
import type { z } from 'zod';

type BetaMessage = Anthropic.Beta.Messages.BetaMessage;
export type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam;
export type BetaContentBlockParam = Anthropic.Beta.Messages.BetaContentBlockParam;
// The tool list mixes input types, and BetaRunnableTool is invariant in its input (run takes it,
// parse returns it), so no type but `any` covers every tool.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RunnableTool = BetaRunnableTool<any>;

export type Effort = 'low' | 'medium' | 'high';

export interface AiUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export class AiRefusedError extends Error {
  constructor(readonly usage?: AiUsage) {
    super('The model declined the request');
  }
}

export class AiFailedError extends Error {
  constructor(
    message: string,
    readonly usage?: AiUsage,
  ) {
    super(message);
  }
}

export interface StructuredRequest<T> {
  system: string;
  content: string | BetaContentBlockParam[];
  schema: z.ZodType<T>;
  effort: Effort;
  maxTokens?: number;
}

export interface ChatRequest {
  system: string;
  messages: BetaMessageParam[];
  tools: RunnableTool[];
  effort: Effort;
  maxIterations: number;
}

/** The two ways AVGO calls a model; tests replace it with a fake. */
export interface AiModel {
  readonly model: string;
  structured<T>(request: StructuredRequest<T>): Promise<{ data: T; usage: AiUsage }>;
  chat(request: ChatRequest): Promise<{ text: string; usage: AiUsage }>;
}

/**
 * Server-side fallback: when the model's safety classifiers decline a request, the API re-runs it
 * on Anthropic's recommended fallback model inside the same call instead of returning a refusal.
 */
const BETAS: Anthropic.Beta.AnthropicBeta[] = ['server-side-fallback-2026-07-01'];

function emptyUsage(model: string): AiUsage {
  return { model, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
}

function addUsage(total: AiUsage, message: BetaMessage): AiUsage {
  const u = message.usage;
  total.model = message.model;
  total.inputTokens += u.input_tokens ?? 0;
  total.outputTokens += u.output_tokens ?? 0;
  total.cacheReadTokens += u.cache_read_input_tokens ?? 0;
  total.cacheWriteTokens += u.cache_creation_input_tokens ?? 0;
  return total;
}

/**
 * Claude through the Messages API. Thinking is always on for this model family; `effort` sets
 * how much it thinks (and so latency and cost). Prompt caching is automatic (top-level cache_control):
 * the stable system prompts and tool definitions are reused across requests.
 */
export class ClaudeModel implements AiModel {
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string,
  ) {
    // Without an explicit key the SDK resolves credentials from the environment.
    this.client = new Anthropic({ ...(apiKey ? { apiKey } : {}), timeout: 120_000, maxRetries: 2 });
  }

  async structured<T>(request: StructuredRequest<T>): Promise<{ data: T; usage: AiUsage }> {
    const response = await this.client.beta.messages.parse({
      model: this.model,
      max_tokens: request.maxTokens ?? 8000,
      betas: BETAS,
      fallbacks: 'default',
      cache_control: { type: 'ephemeral' },
      system: request.system,
      output_config: { effort: request.effort, format: betaZodOutputFormat(request.schema) },
      messages: [{ role: 'user', content: request.content }],
    });
    const usage = addUsage(emptyUsage(this.model), response);
    if (response.stop_reason === 'refusal') throw new AiRefusedError(usage);
    const data = response.parsed_output as T | null;
    if (response.stop_reason === 'max_tokens' || data == null) {
      throw new AiFailedError(`No structured output (stop_reason: ${response.stop_reason})`, usage);
    }
    return { data, usage };
  }

  async chat(request: ChatRequest): Promise<{ text: string; usage: AiUsage }> {
    const runner = this.client.beta.messages.toolRunner({
      model: this.model,
      max_tokens: 8000,
      betas: BETAS,
      fallbacks: 'default',
      cache_control: { type: 'ephemeral' },
      system: request.system,
      messages: request.messages,
      tools: request.tools,
      output_config: { effort: request.effort },
      max_iterations: request.maxIterations,
      // Plain stateless requests: our conversations are short, and the app keeps the history.
      thread: false,
    });
    const usage = emptyUsage(this.model);
    let last: BetaMessage | null = null;
    for await (const message of runner) {
      last = message;
      addUsage(usage, message);
    }
    if (!last) throw new AiFailedError('No response', usage);
    if (last.stop_reason === 'refusal') throw new AiRefusedError(usage);
    const text = last.content
      .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    if (!text) throw new AiFailedError(`Empty reply (stop_reason: ${last.stop_reason})`, usage);
    return { text, usage };
  }
}

export function isAnthropicError(err: unknown): err is InstanceType<typeof Anthropic.APIError> {
  return err instanceof Anthropic.APIError;
}
