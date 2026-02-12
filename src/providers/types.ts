import type { GenerateTextInput, NormalizedProviderOutput, ProviderName } from "../shared";
import type { LanguageModel } from "ai";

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

export interface GenerateTextResultLike {
  text: string;
  usage?: UsageLike;
  finishReason?: string;
}

export interface GenerateTextCall {
  model: LanguageModel;
  system?: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
}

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
