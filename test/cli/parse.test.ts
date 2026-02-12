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
});
