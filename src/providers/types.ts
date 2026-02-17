import type { GenerateTextInput, NormalizedProviderOutput, ProviderName } from "../shared";
import type { CoreMessage, LanguageModel } from "ai";

export type ProviderGenerateInput = Omit<GenerateTextInput, "provider">;

export interface TextGenerationProvider {
  readonly name: ProviderName;
  generate(input: ProviderGenerateInput): Promise<NormalizedProviderOutput>;
}

export interface UsageLike {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

function toNonNegativeInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return undefined;
  }

  return value;
}

export function normalizeUsageForSchema(usage: unknown): UsageLike | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }

  const raw = usage as Record<string, unknown>;
  const inputTokens = toNonNegativeInt(raw.inputTokens ?? raw.promptTokens);
  const outputTokens = toNonNegativeInt(raw.outputTokens ?? raw.completionTokens);
  const totalTokens = toNonNegativeInt(raw.totalTokens);

  if (inputTokens === undefined && outputTokens === undefined && totalTokens === undefined) {
    return undefined;
  }

  return {
    ...(inputTokens !== undefined ? { inputTokens } : {}),
    ...(outputTokens !== undefined ? { outputTokens } : {}),
    ...(totalTokens !== undefined ? { totalTokens } : {}),
  };
}

export interface GenerateTextResultLike {
  text: string;
  usage?: UsageLike;
  finishReason?: string;
}

export type GenerateTextCall = {
  model: LanguageModel;
  system?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
} & ({ prompt: string; messages?: never } | { messages: CoreMessage[]; prompt?: never });

export type GenerateTextFn = (input: GenerateTextCall) => Promise<GenerateTextResultLike>;

export type CreateModelFn = (modelId: string, apiKey: string) => LanguageModel;

export interface ProviderAdapterConfig {
  env?: Record<string, string | undefined>;
  generateText?: GenerateTextFn;
}

export class ProviderConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderConfigurationError";
  }
}

export function resolveEnvVar(
  env: Record<string, string | undefined>,
  keys: readonly string[],
  providerLabel: string,
): string {
  for (const key of keys) {
    const value = env[key]?.trim();
    if (value) {
      return value;
    }
  }

  const keyList = keys.join(" or ");
  throw new ProviderConfigurationError(
    `Missing API key for ${providerLabel}. Fix: set ${keyList} in your environment and retry (example: export ${keys[0]}=\"your_api_key\").`,
  );
}
