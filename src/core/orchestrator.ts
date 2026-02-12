import { validateGenerateTextInput, validateNormalizedProviderOutput } from "../shared";
import type { CoreGenerateRequest, CoreGenerateResult } from "./contracts";
import { createDefaultProviderRegistry, type ProviderRegistry } from "./provider-registry";

export interface TextGenerationOrchestratorConfig {
  providerRegistry?: ProviderRegistry;
}

export class TextGenerationOrchestrator {
  private readonly providerRegistry: ProviderRegistry;

  constructor(config: TextGenerationOrchestratorConfig = {}) {
    this.providerRegistry = config.providerRegistry ?? createDefaultProviderRegistry();
  }

  async generate(input: unknown): Promise<CoreGenerateResult> {
    const request = validateGenerateTextInput(input) as CoreGenerateRequest;
    const provider = this.providerRegistry.get(request.provider);
    const normalized = validateNormalizedProviderOutput(
      await provider.generate({
        prompt: request.prompt,
        options: request.options,
      }),
    );

    return {
      provider: request.provider,
      model: request.options.model,
      text: normalized.text,
      usage: normalized.usage ?? null,
      finishReason: normalized.finishReason ?? null,
      raw: normalized.raw ?? null,
    };
  }
}
