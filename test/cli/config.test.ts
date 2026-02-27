import { describe, expect, test } from "bun:test";

import { loadEnvFromConfig } from "../../src/cli/config";

function makeReadFile(files: Record<string, string>) {
  return async (path: string): Promise<string> => {
    const content = files[path];
    if (content === undefined) throw new Error(`ENOENT: no such file or directory, open '${path}'`);
    return content;
  };
}

describe("loadEnvFromConfig", () => {
  test("returns process.env when no config files exist", async () => {
    const readFile = makeReadFile({});
    const result = await loadEnvFromConfig(readFile);
    expect(result).toMatchObject(process.env as Record<string, string>);
  });

  test("merges home config over env", async () => {
    const home = process.env.HOME ?? "";
    const readFile = makeReadFile({
      [`${home}/.config/text-gen/config.json`]: JSON.stringify({ ANTHROPIC_API_KEY: "from-home" }),
    });
    const result = await loadEnvFromConfig(readFile);
    expect(result.ANTHROPIC_API_KEY).toBe("from-home");
  });

  test("local config takes priority over home config", async () => {
    const home = process.env.HOME ?? "";
    const readFile = makeReadFile({
      [`${home}/.config/text-gen/config.json`]: JSON.stringify({ ANTHROPIC_API_KEY: "from-home" }),
      ".text-gen.json": JSON.stringify({ ANTHROPIC_API_KEY: "from-local" }),
    });
    const result = await loadEnvFromConfig(readFile);
    expect(result.ANTHROPIC_API_KEY).toBe("from-local");
  });

  test("local config can set a key absent from home config", async () => {
    const home = process.env.HOME ?? "";
    const readFile = makeReadFile({
      [`${home}/.config/text-gen/config.json`]: JSON.stringify({ OPENAI_API_KEY: "openai-home" }),
      ".text-gen.json": JSON.stringify({ GEMINI_API_KEY: "gemini-local" }),
    });
    const result = await loadEnvFromConfig(readFile);
    expect(result.OPENAI_API_KEY).toBe("openai-home");
    expect(result.GEMINI_API_KEY).toBe("gemini-local");
  });

  test("silently ignores invalid JSON in config files", async () => {
    const readFile = makeReadFile({ ".text-gen.json": "not json" });
    const result = await loadEnvFromConfig(readFile);
    expect(result).toMatchObject(process.env as Record<string, string>);
  });

  test("silently ignores non-object JSON values", async () => {
    const readFile = makeReadFile({ ".text-gen.json": "[1, 2, 3]" });
    const result = await loadEnvFromConfig(readFile);
    expect(result).toMatchObject(process.env as Record<string, string>);
  });
});
