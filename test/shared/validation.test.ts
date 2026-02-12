import { describe, expect, test } from "bun:test";

import {
  generationOptionsSchema,
  normalizedProviderOutputSchema,
  validateGenerateTextInput,
  validateGenerationOptions,
  validateNormalizedProviderOutput,
  validatePromptSource,
  validateProviderName,
} from "../../src/shared";

describe("shared schemas", () => {
  test("accepts valid generation options", () => {
    const parsed = generationOptionsSchema.parse({
      model: " gpt-4o-mini ",
      temperature: 0,
      maxTokens: 256,
      topP: 1,
    });

    expect(parsed).toEqual({
      model: "gpt-4o-mini",
      temperature: 0,
      maxTokens: 256,
      topP: 1,
    });
  });

  test("accepts normalized provider output", () => {
    const parsed = normalizedProviderOutputSchema.parse({
      text: "ok",
      usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 },
      finishReason: "stop",
      raw: { provider: "openai" },
    });

    expect(parsed.usage?.totalTokens).toBe(30);
  });
});

describe("shared validation", () => {
  test("validates provider names", () => {
    expect(validateProviderName("openai")).toBe("openai");
  });

  test("validates full generate-text input", () => {
    const parsed = validateGenerateTextInput({
      provider: "claude",
      prompt: {
        system: "You are concise.",
        user: "Say hi",
      },
      options: {
        model: "claude-3-7-sonnet",
        temperature: 0.2,
        maxTokens: 128,
        topP: 0.9,
      },
    });

    expect(parsed.provider).toBe("claude");
    expect(parsed.prompt.user).toBe("Say hi");
  });

  test("fails with actionable messages for invalid generation options", () => {
    expect(() =>
      validateGenerationOptions({
        model: "   ",
        temperature: 2.5,
        maxTokens: 0,
        topP: 1.1,
      }),
    ).toThrow("Invalid generation options. Fix the following:");

    expect(() =>
      validateGenerationOptions({
        model: "   ",
        temperature: 2.5,
        maxTokens: 0,
        topP: 1.1,
      }),
    ).toThrow("model: Must be a non-empty string.");

    expect(() =>
      validateGenerationOptions({
        model: "x",
        temperature: 2.5,
      }),
    ).toThrow("temperature: Temperature must be between 0 and 2.");

    expect(() =>
      validateGenerationOptions({
        model: "x",
        temperature: 2.5,
      }),
    ).toThrow("Received 2.5.");
  });

  test("fails for invalid prompt source", () => {
    expect(() => validatePromptSource({ user: "" })).toThrow("user: Must be a non-empty string.");
  });

  test("fails for invalid normalized provider output", () => {
    expect(() =>
      validateNormalizedProviderOutput({
        text: "",
        usage: { totalTokens: -1 },
      }),
    ).toThrow("usage.totalTokens");
  });

  test("fails for unsupported provider names", () => {
    expect(() => validateProviderName("foo")).toThrow(
      'expected one of "openai"|"gemini"|"claude"',
    );
  });
});
