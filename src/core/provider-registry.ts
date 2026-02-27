import { ClaudeProviderAdapter, GeminiProviderAdapter, OpenAIProviderAdapter, type TextGenerationProvider } from "../providers";
import type { ProviderName } from "../shared";

export type ProviderFactory = () => TextGenerationProvider;

export type ProviderFactoryMap = Record<ProviderName, ProviderFactory>;

export interface ProviderRegistry {
  get(provider: ProviderName): TextGenerationProvider;
}

export class DefaultProviderRegistry implements ProviderRegistry {
  private readonly factories: ProviderFactoryMap;
  private readonly cache = new Map<ProviderName, TextGenerationProvider>();

  constructor(factories: ProviderFactoryMap) {
    this.factories = factories;
  }

  get(provider: ProviderName): TextGenerationProvider {
    const cached = this.cache.get(provider);

    if (cached) {
      return cached;
    }

    const adapter = this.factories[provider]();
    this.cache.set(provider, adapter);
    return adapter;
  }
}

export function createDefaultProviderRegistry(env?: Record<string, string | undefined>): ProviderRegistry {
  const resolvedEnv = env ?? {};
  return new DefaultProviderRegistry({
    openai: () => new OpenAIProviderAdapter({ env: resolvedEnv }),
    gemini: () => new GeminiProviderAdapter({ env: resolvedEnv }),
    claude: () => new ClaudeProviderAdapter({ env: resolvedEnv }),
  });
}
