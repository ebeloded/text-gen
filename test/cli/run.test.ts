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
        "--prompt",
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

  test("prints plain text mode output when --json is not set", async () => {
    const stdout: string[] = [];

    await runCli(
      ["gemini", "--model", "gemini-2.5-flash", "--prompt", "hi"],
      {
        orchestrator: {
          generate: async () => ({
            provider: "gemini",
            model: "gemini-2.5-flash",
            text: "Plain response",
            usage: null,
            finishReason: null,
            raw: null,
          }),
        },
        readStdin: async () => "",
        writeFile: async () => {
          throw new Error("writeFile should not be called");
        },
        writeStdout: (content) => stdout.push(content),
      },
    );

    expect(stdout).toEqual(["Plain response"]);
  });

  test("dispatches parsed provider and request shape to orchestrator", async () => {
    const calls: unknown[] = [];

    await runCli(
      ["claude", "--model", "claude-3-7-sonnet", "--system", "sys", "--prompt", "hello", "--temperature", "0.2"],
      {
        orchestrator: {
          generate: async (request) => {
            calls.push(request);
            return {
              provider: "claude",
              model: "claude-3-7-sonnet",
              text: "ok",
              usage: null,
              finishReason: null,
              raw: null,
            };
          },
        },
        readStdin: async () => "",
        writeStdout: () => {},
      },
    );

    expect(calls).toEqual([
      {
        provider: "claude",
        prompt: { system: "sys", user: "hello" },
        options: { model: "claude-3-7-sonnet", temperature: 0.2 },
      },
    ]);
  });

  test("accepts positional argument as prompt", async () => {
    const calls: unknown[] = [];

    await runCli(
      ["claude", "say hello"],
      {
        orchestrator: {
          generate: async (request) => {
            calls.push(request);
            return {
              provider: "claude",
              model: "claude-sonnet-4-20250514",
              text: "hi",
              usage: null,
              finishReason: null,
              raw: null,
            };
          },
        },
        readStdin: async () => "",
        writeStdout: () => {},
      },
    );

    expect((calls[0] as { prompt: { user: string } }).prompt.user).toBe("say hello");
  });

  test("propagates usage errors with command-specific usage text", async () => {
    await expect(
      runCli(["openai", "--unknown"], {
        writeStdout: () => {},
      }),
    ).rejects.toThrow('Unknown option "--unknown" for command "openai".');
  });

  test("propagates runtime failures from orchestrator", async () => {
    await expect(
      runCli(["openai", "--model", "gpt-4o-mini", "--prompt", "hi"], {
        orchestrator: {
          generate: async () => {
            throw new Error("provider offline");
          },
        },
        readStdin: async () => "",
        writeStdout: () => {},
      }),
    ).rejects.toThrow("provider offline");
  });

  test("propagates output file write failures", async () => {
    await expect(
      runCli(["openai", "--model", "gpt-4o-mini", "--prompt", "hi", "--output", "out.txt"], {
        orchestrator: {
          generate: async () => ({
            provider: "openai",
            model: "gpt-4o-mini",
            text: "text",
            usage: null,
            finishReason: null,
            raw: null,
          }),
        },
        readStdin: async () => "",
        writeFile: async () => {
          throw new Error("disk full");
        },
        writeStdout: () => {},
      }),
    ).rejects.toThrow("disk full");
  });
});
