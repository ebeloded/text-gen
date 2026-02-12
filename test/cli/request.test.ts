import { describe, expect, test } from "bun:test";

import { CliInputError } from "../../src/cli/errors";
import { DEFAULT_MODEL_BY_PROVIDER } from "../../src/cli/default-models";
import { buildGenerateRequest } from "../../src/cli/request";

describe("buildGenerateRequest", () => {
  test("fails when both text and file are provided for the same prompt field", async () => {
    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          user: "hello",
          userFile: "user.txt",
          vars: [],
          json: false,
        },
        {
          readFile: async () => "unused",
          readStdin: async () => "",
        },
      ),
    ).rejects.toBeInstanceOf(CliInputError);
  });

  test("uses provider default model when --model is missing", async () => {
    const request = await buildGenerateRequest(
      "openai",
      {
        user: "hello",
        vars: [],
        json: false,
      },
      {
        readFile: async () => "unused",
        readStdin: async () => "",
      },
    );

    expect(request.options.model).toBe(DEFAULT_MODEL_BY_PROVIDER.openai);
  });

  test("uses stdin fallback for user prompt and interpolates template variables", async () => {
    const request = await buildGenerateRequest(
      "claude",
      {
        model: "claude-3-7-sonnet",
        system: "You are helping {{name}}.",
        vars: ["name=Casey"],
        json: false,
      },
      {
        readFile: async () => "unused",
        readStdin: async () => "Say hi to {{name}}",
      },
    );

    expect(request).toEqual({
      provider: "claude",
      prompt: {
        system: "You are helping Casey.",
        user: "Say hi to Casey",
      },
      options: {
        model: "claude-3-7-sonnet",
      },
    });
  });

  test("fails when stdin fallback is empty", async () => {
    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          vars: [],
          json: false,
        },
        {
          readFile: async () => "unused",
          readStdin: async () => "   ",
        },
      ),
    ).rejects.toThrow("Missing user prompt.");
  });

  test("reads user prompt from file and does not consume stdin fallback", async () => {
    let stdinReads = 0;
    const request = await buildGenerateRequest(
      "gemini",
      {
        model: "gemini-2.5-flash",
        userFile: "user.txt",
        vars: [],
        json: false,
      },
      {
        readFile: async (path) => {
          expect(path).toBe("user.txt");
          return "from file";
        },
        readStdin: async () => {
          stdinReads += 1;
          return "from stdin";
        },
      },
    );

    expect(stdinReads).toBe(0);
    expect(request.prompt.user).toBe("from file");
  });

  test("surfaces file read failures with field-specific context", async () => {
    await expect(
      buildGenerateRequest(
        "claude",
        {
          model: "claude-3-7-sonnet",
          userFile: "missing.txt",
          vars: [],
          json: false,
        },
        {
          readFile: async () => {
            throw new Error("ENOENT");
          },
          readStdin: async () => "",
        },
      ),
    ).rejects.toThrow('Failed to read user prompt file "missing.txt": ENOENT');
  });

  test("validates numeric flags and rejects invalid values", async () => {
    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          user: "hello",
          temperature: "nan",
          vars: [],
          json: false,
        },
        {
          readFile: async () => "unused",
          readStdin: async () => "",
        },
      ),
    ).rejects.toThrow('Invalid --temperature value "nan". Expected a number.');

    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          user: "hello",
          maxTokens: "12.5",
          vars: [],
          json: false,
        },
        {
          readFile: async () => "unused",
          readStdin: async () => "",
        },
      ),
    ).rejects.toThrow('Invalid --max-tokens value "12.5". Expected an integer.');
  });

  test("fails with actionable error when unresolved template variables remain", async () => {
    await expect(
      buildGenerateRequest(
        "gemini",
        {
          model: "gemini-2.0-flash",
          user: "Write about {{topic}} and {{tone}}.",
          vars: ["topic=tests"],
          json: false,
        },
        {
          readFile: async () => "unused",
          readStdin: async () => "",
        },
      ),
    ).rejects.toThrow("Provide values via --var key=value");
  });
});
