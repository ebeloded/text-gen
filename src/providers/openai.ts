import { generateText as generateTextSdk } from "ai";
import { createOpenAI } from "@ai-sdk/openai";

import {
  validateGenerateTextInput,
  validateNormalizedProviderOutput,
  type NormalizedProviderOutput,
} from "../shared";
import {
  type CreateModelFn,
  type GenerateTextFn,
  normalizeUsageForSchema,
  type ProviderAdapterConfig,
  resolveEnvVar,
  type ProviderGenerateInput,
  type TextGenerationProvider,
} from "./types";

interface OpenAIAdapterConfig extends ProviderAdapterConfig {
  createModel?: CreateModelFn;
}

export class OpenAIProviderAdapter implements TextGenerationProvider {
  readonly name = "openai" as const;

  private readonly apiKey: string;
  private readonly generateText: GenerateTextFn;
  private readonly createModel: CreateModelFn;

  constructor(config: OpenAIAdapterConfig = {}) {
    const env = config.env ?? process.env;
    this.apiKey = resolveEnvVar(env, ["OPENAI_API_KEY"], "OpenAI");
    this.generateText = config.generateText ?? ((input) => generateTextSdk(input));
    this.createModel =
      config.createModel ??
      ((modelId, apiKey) => {
        const provider = createOpenAI({ apiKey });
        return provider(modelId);
      });
  }

  async generate(input: ProviderGenerateInput): Promise<NormalizedProviderOutput> {
    const validatedInput = validateGenerateTextInput({ provider: this.name, ...input });
    const response = await this.generateText({
      model: this.createModel(validatedInput.options.model, this.apiKey),
      prompt: validatedInput.prompt.user,
      ...(validatedInput.prompt.system ? { system: validatedInput.prompt.system } : {}),
      ...(validatedInput.options.temperature !== undefined
        ? { temperature: validatedInput.options.temperature }
        : {}),
      ...(validatedInput.options.maxTokens !== undefined
        ? { maxTokens: validatedInput.options.maxTokens }
        : {}),
      ...(validatedInput.options.topP !== undefined ? { topP: validatedInput.options.topP } : {}),
    });
    const text = response.text?.trim();

    const normalized: NormalizedProviderOutput = {
      text: text && text.length > 0 ? text : "[empty response]",
      finishReason: response.finishReason,
      usage: normalizeUsageForSchema(response.usage),
      raw: response,
    };

    return validateNormalizedProviderOutput(normalized);
  }
}
