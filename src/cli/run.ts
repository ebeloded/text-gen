import { TextGenerationOrchestrator, formatVersion } from "../core";
import { createDefaultProviderRegistry } from "../core/provider-registry";
import { readBinaryFile, readStdinText, writeTextFile } from "./io";
import { loadEnvFromConfig, type ReadFileFn } from "./config";
import { parseCliArgs } from "./parse";
import { buildGenerateRequest } from "./request";
import { listKeys, setKey, getKey, deleteKey } from "./keys";
import type { ProviderName } from "../shared";

export interface RunCliDependencies {
  orchestrator?: Pick<TextGenerationOrchestrator, "generate">;
  readBinaryFile?: (path: string) => Promise<Uint8Array<ArrayBuffer>>;
  readStdin?: () => Promise<string>;
  writeFile?: (path: string, content: string) => Promise<void>;
  writeStdout?: (content: string) => void;
  readConfigFile?: ReadFileFn;
}

export async function runCli(args: string[], dependencies: RunCliDependencies = {}): Promise<void> {
  const parsed = parseCliArgs(args);
  const writeStdout = dependencies.writeStdout ?? ((content: string) => console.log(content));

  if (parsed.kind === "help") {
    writeStdout(parsed.usage);
    return;
  }

  if (parsed.kind === "version") {
    writeStdout(formatVersion());
    return;
  }

  if (parsed.kind === "keys") {
    await runKeysCommand(parsed, dependencies.readStdin ?? readStdinText);
    return;
  }

  const readBinaryFileFn = dependencies.readBinaryFile ?? readBinaryFile;
  const readStdin = dependencies.readStdin ?? readStdinText;
  const writeFile = dependencies.writeFile ?? writeTextFile;
  let orchestrator = dependencies.orchestrator;
  if (!orchestrator) {
    const env = await loadEnvFromConfig(dependencies.readConfigFile);
    orchestrator = new TextGenerationOrchestrator({
      providerRegistry: createDefaultProviderRegistry(env),
    });
  }
  const request = await buildGenerateRequest(parsed.provider, parsed.options, {
    readBinaryFile: readBinaryFileFn,
    readStdin,
  });
  const result = await orchestrator.generate(request);

  if (parsed.options.output) {
    await writeFile(parsed.options.output, result.text);
  }

  if (parsed.options.json) {
    writeStdout(
      JSON.stringify(
        {
          success: true,
          provider: result.provider,
          model: result.model,
          text: result.text,
          usage: result.usage,
          finish_reason: result.finishReason,
        },
        null,
        2,
      ),
    );
    return;
  }

  writeStdout(result.text);
}

async function runKeysCommand(
  parsed: { kind: "keys"; action: "list" | "set" | "get" | "delete"; provider?: string; value?: string },
  readStdin: () => Promise<string>,
): Promise<void> {
  const { action, provider, value } = parsed;

  if (action === "list") {
    await listKeys();
    return;
  }

  const providerName = provider as ProviderName;

  if (action === "get") {
    const key = await getKey(providerName);
    if (key) {
      console.log(key);
    } else {
      console.log(`(not set)`);
    }
    return;
  }

  if (action === "delete") {
    const deleted = await deleteKey(providerName);
    if (deleted) {
      console.log(`Deleted key for ${providerName}.`);
    } else {
      console.log(`No key found for ${providerName}.`);
    }
    return;
  }

  // action === "set"
  let keyValue = value;
  if (!keyValue) {
    keyValue = (await readStdin()).trim();
  }
  if (!keyValue) {
    throw new Error(`No value provided for "keys set ${providerName}". Pass a value or pipe it via stdin.`);
  }
  await setKey(providerName, keyValue);
  console.log(`Set key for ${providerName}.`);
}
