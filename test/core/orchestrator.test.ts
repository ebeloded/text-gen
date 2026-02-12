import { describe, expect, test } from "bun:test";

import type { ProviderGenerateInput, TextGenerationProvider } from "../../src/providers";
import { InputValidationError, type ProviderName } from "../../src/shared";
import { TextGenerationOrchestrator, type ProviderRegistry } from "../../src/core";

describe("TextGenerationOrchestrator", () => {
  test("dispatches to provider adapter from registry and returns stable result shape", async () => {
    const getCalls: ProviderName[] = [];
    const generateCalls: ProviderGenerateInput[] = [];

    const adapter: TextGenerationProvider = {
      name: "gemini",
      generate: async (input) => {
        generateCalls.push(input);
        return {
          text: "hello from core",
          usage: { inputTokens: 3, outputTokens: 4, totalTokens: 7 },
          finishReason: "stop",
          raw: { requestId: "mock-1" },
        };
      },
    };

    const providerRegistry: ProviderRegistry = {
      get: (provider) => {
        getCalls.push(provider);
        return adapter;
      },
    };

    const orchestrator = new TextGenerationOrchestrator({ providerRegistry });
    const result = await orchestrator.generate({
      provider: "gemini",
      prompt: { user: "Say hi" },
      options: { model: "gemini-2.5-flash", temperature: 0.2 },
    });

    expect(getCalls).toEqual(["gemini"]);
    expect(generateCalls).toEqual([
      {
        prompt: { user: "Say hi" },
        options: { model: "gemini-2.5-flash", temperature: 0.2 },
      },
    ]);
    expect(result).toEqual({
      provider: "gemini",
      model: "gemini-2.5-flash",
      text: "hello from core",
      usage: { inputTokens: 3, outputTokens: 4, totalTokens: 7 },
      finishReason: "stop",
      raw: { requestId: "mock-1" },
    });
  });

  test("fails fast on invalid generation request input", async () => {
    const providerRegistry: ProviderRegistry = {
      get: () => {
        throw new Error("registry.get should not be called");
      },
    };
    const orchestrator = new TextGenerationOrchestrator({ providerRegistry });

    await expect(
      orchestrator.generate({
        provider: "openai",
        prompt: { user: "   " },
        options: { model: "gpt-4o-mini" },
      }),
    ).rejects.toBeInstanceOf(InputValidationError);
  });

  test("validates normalized provider output and fails for invalid adapter output", async () => {
    const adapter: TextGenerationProvider = {
      name: "claude",
      generate: async () =>
        ({
          text: "",
          usage: { totalTokens: -1 },
        }) as never,
    };
    const providerRegistry: ProviderRegistry = {
      get: () => adapter,
    };
    const orchestrator = new TextGenerationOrchestrator({ providerRegistry });

    await expect(
      orchestrator.generate({
        provider: "claude",
        prompt: { user: "Hello" },
        options: { model: "claude-3-7-sonnet" },
      }),
    ).rejects.toThrow("Invalid normalized provider output");
  });

  test("maps missing optional normalized fields to null for stable CLI shape", async () => {
    const adapter: TextGenerationProvider = {
      name: "openai",
      generate: async () => ({
        text: "only text",
      }),
    };
    const providerRegistry: ProviderRegistry = {
      get: () => adapter,
    };
    const orchestrator = new TextGenerationOrchestrator({ providerRegistry });

    const result = await orchestrator.generate({
      provider: "openai",
      prompt: { user: "hello" },
      options: { model: "gpt-4o-mini" },
    });

    expect(result).toEqual({
      provider: "openai",
      model: "gpt-4o-mini",
      text: "only text",
      usage: null,
      finishReason: null,
      raw: null,
    });
  });

  test("propagates provider runtime errors", async () => {
    const adapter: TextGenerationProvider = {
      name: "openai",
      generate: async () => {
        throw new Error("provider timeout");
      },
    };
    const providerRegistry: ProviderRegistry = {
      get: () => adapter,
    };
    const orchestrator = new TextGenerationOrchestrator({ providerRegistry });

    await expect(
      orchestrator.generate({
        provider: "openai",
        prompt: { user: "hello" },
        options: { model: "gpt-4o-mini" },
      }),
    ).rejects.toThrow("provider timeout");
  });
});
