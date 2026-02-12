import { describe, expect, test } from "bun:test";

import { runCli } from "../../src/cli/run";

describe("runCli", () => {
  test("writes output file and still prints JSON payload to stdout", async () => {
    const stdout: string[] = [];
    const fileWrites: Array<{ path: string; content: string }> = [];

    await runCli(
      [
        "openai",
        "--model",
        "gpt-4o-mini",
        "--user",
        "hi",
        "--json",
        "--output",
        "generated.txt",
      ],
      {
        orchestrator: {
          generate: async () => ({
            provider: "openai",
            model: "gpt-4o-mini",
            text: "Hello world",
            usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
            finishReason: "stop",
            raw: null,
          }),
        },
        readFile: async () => "",
        readStdin: async () => "",
        writeFile: async (path, content) => {
          fileWrites.push({ path, content });
        },
        writeStdout: (content) => stdout.push(content),
      },
    );

    expect(fileWrites).toEqual([{ path: "generated.txt", content: "Hello world" }]);
    expect(stdout).toHaveLength(1);
    expect(JSON.parse(stdout[0] as string)).toEqual({
      success: true,
      provider: "openai",
      model: "gpt-4o-mini",
      text: "Hello world",
      usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
      finish_reason: "stop",
    });
  });
});
