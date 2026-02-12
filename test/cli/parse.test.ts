import { describe, expect, test } from "bun:test";

import { CliUsageError } from "../../src/cli/errors";
import { parseCliArgs } from "../../src/cli/parse";

describe("parseCliArgs", () => {
  test("returns global help with no args", () => {
    const result = parseCliArgs([]);

    expect(result.kind).toBe("help");
    if (result.kind === "help") {
      expect(result.usage).toContain("Usage: text-gen <command> [options]");
    }
  });

  test("returns command help for provider --help", () => {
    const result = parseCliArgs(["openai", "--help"]);

    expect(result.kind).toBe("help");
    if (result.kind === "help") {
      expect(result.usage).toContain("Usage: text-gen openai --model <id> [options]");
    }
  });

  test("shows command-specific usage on unknown command flag", () => {
    expect(() => parseCliArgs(["gemini", "--bogus"])).toThrow(CliUsageError);
    expect(() => parseCliArgs(["gemini", "--bogus"])).toThrow(
      'Unknown option "--bogus" for command "gemini".',
    );
    expect(() => parseCliArgs(["gemini", "--bogus"])).toThrow("Usage: text-gen gemini --model <id> [options]");
  });

  test("shows global usage for unknown global flag", () => {
    expect(() => parseCliArgs(["--bogus"])).toThrow(CliUsageError);
    expect(() => parseCliArgs(["--bogus"])).toThrow("Expected a provider command.");
    expect(() => parseCliArgs(["--bogus"])).toThrow("Usage: text-gen <command> [options]");
  });

  test("fails with command usage when required flag value is missing", () => {
    expect(() => parseCliArgs(["openai", "--model"])).toThrow('Missing value for --model.');
    expect(() => parseCliArgs(["openai", "--model"])).toThrow("Usage: text-gen openai --model <id> [options]");
  });

  test("fails when inline flag value is empty", () => {
    expect(() => parseCliArgs(["claude", "--model="])).toThrow('Missing value for --model.');
  });

  test("fails on duplicate non-repeatable flags", () => {
    expect(() => parseCliArgs(["openai", "--model", "gpt-4o-mini", "--model", "gpt-4o"])).toThrow(
      'Option "--model" can only be provided once.',
    );
  });

  test("accepts repeatable --var values", () => {
    const result = parseCliArgs([
      "gemini",
      "--model",
      "gemini-2.5-flash",
      "--var",
      "a=1",
      "--var",
      "b=2",
    ]);

    expect(result).toEqual({
      kind: "run",
      provider: "gemini",
      options: {
        model: "gemini-2.5-flash",
        vars: ["a=1", "b=2"],
        json: false,
      },
    });
  });

  test("fails on unexpected positional arguments for a provider command", () => {
    expect(() => parseCliArgs(["claude", "--model", "claude-3-7-sonnet", "extra"])).toThrow(
      'Unexpected argument "extra" for command "claude".',
    );
    expect(() => parseCliArgs(["claude", "--model", "claude-3-7-sonnet", "extra"])).toThrow(
      "Usage: text-gen claude --model <id> [options]",
    );
  });
});
