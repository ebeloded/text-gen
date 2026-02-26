import { describe, expect, test } from "bun:test";

import { CliInputError } from "../../src/cli/errors";
import { DEFAULT_MODEL_BY_PROVIDER } from "../../src/cli/default-models";
import { buildGenerateRequest } from "../../src/cli/request";

describe("buildGenerateRequest", () => {
  test("uses provider default model when --model is missing", async () => {
    const request = await buildGenerateRequest(
      "openai",
      {
        prompt: "hello",
        vars: [],
        json: false,
        positionalArgs: [],
      },
      {
        readStdin: async () => "",
      },
    );

    expect(request.options.model).toBe(DEFAULT_MODEL_BY_PROVIDER.openai);
  });

  test("uses stdin fallback for prompt and interpolates template variables", async () => {
    const request = await buildGenerateRequest(
      "claude",
      {
        model: "claude-3-7-sonnet",
        system: "You are helping {{name}}.",
        vars: ["name=Casey"],
        json: false,
        positionalArgs: [],
      },
      {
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

  test("uses positional args as prompt fallback before stdin", async () => {
    let stdinCalled = false;
    const request = await buildGenerateRequest(
      "gemini",
      {
        model: "gemini-2.5-flash",
        vars: [],
        json: false,
        positionalArgs: ["say", "hello"],
      },
      {
        readStdin: async () => {
          stdinCalled = true;
          return "from stdin";
        },
      },
    );

    expect(stdinCalled).toBe(false);
    expect(request.prompt.user).toBe("say hello");
  });

  test("--prompt flag takes priority over positional args", async () => {
    const request = await buildGenerateRequest(
      "openai",
      {
        model: "gpt-4o-mini",
        prompt: "from flag",
        vars: [],
        json: false,
        positionalArgs: ["from positional"],
      },
      {
        readStdin: async () => "from stdin",
      },
    );

    expect(request.prompt.user).toBe("from flag");
  });

  test("fails when stdin fallback is empty", async () => {
    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          vars: [],
          json: false,
          positionalArgs: [],
        },
        {
          readStdin: async () => "   ",
        },
      ),
    ).rejects.toThrow("Missing prompt.");
  });

  test("validates numeric flags and rejects invalid values", async () => {
    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          prompt: "hello",
          temperature: "nan",
          vars: [],
          json: false,
          positionalArgs: [],
        },
        {
          readStdin: async () => "",
        },
      ),
    ).rejects.toThrow('Invalid --temperature value "nan". Expected a number.');

    await expect(
      buildGenerateRequest(
        "openai",
        {
          model: "gpt-4o-mini",
          prompt: "hello",
          maxTokens: "12.5",
          vars: [],
          json: false,
          positionalArgs: [],
        },
        {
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
          prompt: "Write about {{topic}} and {{tone}}.",
          vars: ["topic=tests"],
          json: false,
          positionalArgs: [],
        },
        {
          readStdin: async () => "",
        },
      ),
    ).rejects.toThrow("Provide values via --var key=value");
  });
});
