import { generateText as generateTextSdk } from "ai";
import type { ImagePart, TextPart } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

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

interface GeminiAdapterConfig extends ProviderAdapterConfig {
  createModel?: CreateModelFn;
}

export class GeminiProviderAdapter implements TextGenerationProvider {
  readonly name = "gemini" as const;

  private readonly apiKey: string;
  private readonly generateText: GenerateTextFn;
  private readonly createModel: CreateModelFn;

  constructor(config: GeminiAdapterConfig = {}) {
    const env = config.env ?? process.env;
    this.apiKey = resolveEnvVar(env, ["GEMINI_API_KEY", "GOOGLE_API_KEY"], "Gemini");
    this.generateText = config.generateText ?? ((input) => generateTextSdk(input));
    this.createModel =
      config.createModel ??
      ((modelId, apiKey) => {
        const provider = createGoogleGenerativeAI({ apiKey });
        return provider(modelId);
      });
  }

  async generate(input: ProviderGenerateInput): Promise<NormalizedProviderOutput> {
    const validatedInput = validateGenerateTextInput({ provider: this.name, ...input });

    const images = validatedInput.prompt.images;
    const hasImages = images && images.length > 0;

    const callBase = {
      model: this.createModel(validatedInput.options.model, this.apiKey),
      ...(validatedInput.prompt.system ? { system: validatedInput.prompt.system } : {}),
      ...(validatedInput.options.temperature !== undefined
        ? { temperature: validatedInput.options.temperature }
        : {}),
      ...(validatedInput.options.maxTokens !== undefined
        ? { maxTokens: validatedInput.options.maxTokens }
        : {}),
      ...(validatedInput.options.topP !== undefined ? { topP: validatedInput.options.topP } : {}),
    };

    const response = await this.generateText(
      hasImages
        ? {
            ...callBase,
            messages: [
              {
                role: "user" as const,
                content: [
                  { type: "text" as const, text: validatedInput.prompt.user } satisfies TextPart,
                  ...images.map((img) =>
                    img.type === "url"
                      ? ({ type: "image", image: new URL(img.url) } satisfies ImagePart)
                      : ({ type: "image", image: img.data, mimeType: img.mimeType } satisfies ImagePart),
                  ),
                ],
              },
            ],
          }
        : { ...callBase, prompt: validatedInput.prompt.user },
    );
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
