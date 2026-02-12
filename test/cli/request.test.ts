import { describe, expect, test } from "bun:test";

import { CliInputError } from "../../src/cli/errors";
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
