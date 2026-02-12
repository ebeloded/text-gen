import { describe, expect, test } from "bun:test";

import { ClaudeProviderAdapter } from "../../src/providers";

describe("ClaudeProviderAdapter", () => {
  test("fails fast when ANTHROPIC_API_KEY is missing", () => {
    expect(() => new ClaudeProviderAdapter({ env: {} })).toThrow(
      'Missing API key for Claude. Fix: set ANTHROPIC_API_KEY in your environment and retry (example: export ANTHROPIC_API_KEY="your_api_key").',
    );
  });

  test("normalizes Vercel AI SDK generateText response", async () => {
    const generateTextCalls: Record<string, unknown>[] = [];
    const adapter = new ClaudeProviderAdapter({
      env: { ANTHROPIC_API_KEY: "test-key" },
      createModel: () => ({ id: "claude-model" }) as never,
      generateText: async (input) => {
        generateTextCalls.push(input as unknown as Record<string, unknown>);
        return {
          text: "hello from claude",
          finishReason: "stop",
          usage: { inputTokens: 9, outputTokens: 11, totalTokens: 20 },
        };
      },
    });

    const result = await adapter.generate({
      prompt: { user: "Say hi" },
      options: { model: "claude-3-7-sonnet", maxTokens: 128 },
    });

    expect(result.text).toBe("hello from claude");
    expect(result.finishReason).toBe("stop");
    expect(result.usage).toEqual({ inputTokens: 9, outputTokens: 11, totalTokens: 20 });
    expect(generateTextCalls).toEqual([
      {
        model: { id: "claude-model" },
        prompt: "Say hi",
        maxTokens: 128,
      },
    ]);
  });
});
