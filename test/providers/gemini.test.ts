import { describe, expect, test } from "bun:test";

import { GeminiProviderAdapter } from "../../src/providers";

describe("GeminiProviderAdapter", () => {
  test("fails fast when GEMINI_API_KEY and GOOGLE_API_KEY are missing", () => {
    expect(() => new GeminiProviderAdapter({ env: {} })).toThrow(
      'Missing API key for Gemini. Fix: set GEMINI_API_KEY or GOOGLE_API_KEY in your environment and retry (example: export GEMINI_API_KEY="your_api_key").',
    );
  });

  test("uses GOOGLE_API_KEY fallback", async () => {
    const createModelCalls: Array<{ modelId: string; apiKey: string }> = [];
    const generateTextCalls: Record<string, unknown>[] = [];

    await new GeminiProviderAdapter({
      env: { GOOGLE_API_KEY: "google-fallback-key" },
      createModel: (modelId, apiKey) => {
        createModelCalls.push({ modelId, apiKey });
        return { modelId } as never;
      },
      generateText: async (input) => {
        generateTextCalls.push(input as unknown as Record<string, unknown>);
        return { text: "unused" };
      },
    }).generate({
      prompt: { user: "Say hi" },
      options: { model: "gemini-2.5-flash" },
    });

    expect(createModelCalls).toEqual([{ modelId: "gemini-2.5-flash", apiKey: "google-fallback-key" }]);
    expect(generateTextCalls).toEqual([{ model: { modelId: "gemini-2.5-flash" }, prompt: "Say hi" }]);
  });

  test("normalizes Vercel AI SDK generateText response", async () => {
    const generateTextCalls: Record<string, unknown>[] = [];
    const adapter = new GeminiProviderAdapter({
      env: { GEMINI_API_KEY: "test-key" },
      createModel: () => ({ id: "gemini-model" }) as never,
      generateText: async (input) => {
        generateTextCalls.push(input as unknown as Record<string, unknown>);
        return {
          text: "hello from gemini",
          finishReason: "stop",
          usage: { inputTokens: 5, outputTokens: 7, totalTokens: 12 },
        };
      },
    });

    const result = await adapter.generate({
      prompt: { system: "Be concise", user: "Say hi" },
      options: { model: "gemini-2.5-flash", temperature: 0.1, maxTokens: 64, topP: 0.95 },
    });

    expect(result.text).toBe("hello from gemini");
    expect(result.finishReason).toBe("stop");
    expect(result.usage).toEqual({ inputTokens: 5, outputTokens: 7, totalTokens: 12 });
    expect(generateTextCalls).toEqual([
      {
        model: { id: "gemini-model" },
        system: "Be concise",
        prompt: "Say hi",
        temperature: 0.1,
        maxTokens: 64,
        topP: 0.95,
      },
    ]);
  });

  test("maps provider usage keys promptTokens/completionTokens to shared usage shape", async () => {
    const adapter = new GeminiProviderAdapter({
      env: { GEMINI_API_KEY: "test-key" },
      createModel: () => ({ id: "gemini-model" }) as never,
      generateText: async () =>
        ({
          text: "mapped usage",
          finishReason: "stop",
          usage: { promptTokens: 8, completionTokens: 176, totalTokens: 184 },
        }) as never,
    });

    const result = await adapter.generate({
      prompt: { user: "Say hi" },
      options: { model: "gemini-2.5-flash" },
    });

    expect(result.usage).toEqual({ inputTokens: 8, outputTokens: 176, totalTokens: 184 });
  });
});
