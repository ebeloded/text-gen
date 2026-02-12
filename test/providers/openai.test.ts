import { describe, expect, test } from "bun:test";

import { OpenAIProviderAdapter } from "../../src/providers";

describe("OpenAIProviderAdapter", () => {
  test("fails fast when OPENAI_API_KEY is missing", () => {
    expect(() => new OpenAIProviderAdapter({ env: {} })).toThrow(
      'Missing API key for OpenAI. Fix: set OPENAI_API_KEY in your environment and retry (example: export OPENAI_API_KEY="your_api_key").',
    );
  });

  test("normalizes Vercel AI SDK generateText response", async () => {
    const createModelCalls: Array<{ modelId: string; apiKey: string }> = [];
    const generateTextCalls: Record<string, unknown>[] = [];
    const adapter = new OpenAIProviderAdapter({
      env: { OPENAI_API_KEY: "test-key" },
      createModel: (modelId, apiKey) => {
        createModelCalls.push({ modelId, apiKey });
        return { modelId: `${modelId}-model` } as never;
      },
      generateText: async (input) => {
        generateTextCalls.push(input as unknown as Record<string, unknown>);
        return {
          text: "hello from openai",
          finishReason: "stop",
          usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
          responseId: "mock-response",
        };
      },
    });

    const result = await adapter.generate({
      prompt: { user: "Say hi" },
      options: { model: "gpt-4o-mini", temperature: 0.2, maxTokens: 32, topP: 0.9 },
    });

    expect(result.text).toBe("hello from openai");
    expect(result.finishReason).toBe("stop");
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 8, totalTokens: 20 });
    expect(createModelCalls).toEqual([{ modelId: "gpt-4o-mini", apiKey: "test-key" }]);
    expect(generateTextCalls).toEqual([
      {
        model: { modelId: "gpt-4o-mini-model" },
        prompt: "Say hi",
        temperature: 0.2,
        maxTokens: 32,
        topP: 0.9,
      },
    ]);
  });
});
