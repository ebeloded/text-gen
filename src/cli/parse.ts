import { providerNames, validateProviderName, type ProviderName } from "../shared";
import { CliUsageError } from "./errors";
import { commandHelpText, globalHelpText, keysHelpText } from "./help";

// Short aliases mapped to their canonical long-form flags
const flagAliases: Record<string, string> = {
  "-m": "--model",
  "-s": "--system",
  "-p": "--prompt",
};

const knownFlags = new Set([
  "--help", "-h",
  "--model", "-m",
  "--temperature",
  "--max-tokens",
  "--top-p",
  "--system", "-s",
  "--prompt", "-p",
  "--var",
  "--image",
  "--json",
  "--output",
]);

const repeatableFlags = new Set(["--var", "--image"]);

const valueFlags = new Set([
  "--model",
  "--temperature",
  "--max-tokens",
  "--top-p",
  "--system",
  "--prompt",
  "--var",
  "--image",
  "--output",
]);

const booleanFlags = new Set(["--help", "-h", "--json"]);

export interface ParsedCommandOptions {
  model?: string;
  temperature?: string;
  maxTokens?: string;
  topP?: string;
  system?: string;
  prompt?: string;
  positionalArgs: string[];
  vars: string[];
  images?: string[];
  json: boolean;
  output?: string;
}

export type ParsedCli =
  | { kind: "help"; usage: string }
  | { kind: "version" }
  | {
      kind: "run";
      provider: ProviderName;
      options: ParsedCommandOptions;
    }
  | { kind: "keys"; action: "list" | "set" | "get" | "delete"; provider?: string; value?: string };

function normalizeFlag(flag: string): string {
  const separatorIndex = flag.indexOf("=");
  return separatorIndex === -1 ? flag : flag.slice(0, separatorIndex);
}

function resolveFlag(rawFlag: string): string {
  const base = normalizeFlag(rawFlag);
  return flagAliases[base] ?? base;
}

function readFlagValue(
  args: string[],
  index: number,
  rawArg: string,
  canonicalFlag: string,
  usageText: string,
): { value: string; consumed: number } {
  const inlineValueIndex = rawArg.indexOf("=");
  if (inlineValueIndex !== -1) {
    const value = rawArg.slice(inlineValueIndex + 1);
    if (!value) {
      throw new CliUsageError(`Missing value for ${canonicalFlag}.`, usageText);
    }

    return { value, consumed: 0 };
  }

  const nextArg = args[index + 1];
  if (!nextArg || nextArg.startsWith("-")) {
    throw new CliUsageError(`Missing value for ${canonicalFlag}.`, usageText);
  }

  return { value: nextArg, consumed: 1 };
}

export function parseCliArgs(args: string[]): ParsedCli {
  if (args.length === 0) {
    return { kind: "help", usage: globalHelpText() };
  }

  if (args.includes("--version") || args.includes("-v")) {
    return { kind: "version" };
  }

  const first = args[0];
  if (first === "--help" || first === "-h") {
    return { kind: "help", usage: globalHelpText() };
  }

  if (!first || first.startsWith("-")) {
    throw new CliUsageError("Expected a provider command.", globalHelpText());
  }

  if (first === "keys") {
    return parseKeysArgs(args.slice(1));
  }

  if (!(providerNames as readonly string[]).includes(first)) {
    throw new CliUsageError(
      `Unknown command "${first}". Expected one of: keys, ${providerNames.join(", ")}.`,
      globalHelpText(),
    );
  }

  const provider = validateProviderName(first);
  const usageText = commandHelpText(provider);
  const options: ParsedCommandOptions = { vars: [], json: false, positionalArgs: [] };
  const seenNonRepeatable = new Set<string>();

  for (let index = 1; index < args.length; index += 1) {
    const rawArg = args[index];
    if (!rawArg) {
      continue;
    }

    // Positional argument
    if (!rawArg.startsWith("-")) {
      options.positionalArgs.push(rawArg);
      continue;
    }

    const shortName = normalizeFlag(rawArg);
    const flag = resolveFlag(rawArg);

    if (!knownFlags.has(shortName)) {
      throw new CliUsageError(`Unknown option "${shortName}" for command "${provider}".`, usageText);
    }

    if (flag === "--help" || shortName === "-h") {
      return { kind: "help", usage: usageText };
    }

    if (!repeatableFlags.has(flag) && seenNonRepeatable.has(flag)) {
      throw new CliUsageError(`Option "${shortName}" can only be provided once.`, usageText);
    }

    if (booleanFlags.has(shortName)) {
      if (flag === "--json") {
        options.json = true;
      }
      seenNonRepeatable.add(flag);
      continue;
    }

    if (!valueFlags.has(flag)) {
      throw new CliUsageError(`Unsupported option "${shortName}".`, usageText);
    }

    const { value, consumed } = readFlagValue(args, index, rawArg, flag, usageText);
    index += consumed;

    switch (flag) {
      case "--model":
        options.model = value;
        break;
      case "--temperature":
        options.temperature = value;
        break;
      case "--max-tokens":
        options.maxTokens = value;
        break;
      case "--top-p":
        options.topP = value;
        break;
      case "--system":
        options.system = value;
        break;
      case "--prompt":
        options.prompt = value;
        break;
      case "--var":
        options.vars.push(value);
        break;
      case "--image":
        if (!options.images) options.images = [];
        options.images.push(value);
        break;
      case "--output":
        options.output = value;
        break;
      default:
        throw new CliUsageError(`Unsupported option "${shortName}".`, usageText);
    }

    if (!repeatableFlags.has(flag)) {
      seenNonRepeatable.add(flag);
    }
  }

  return { kind: "run", provider, options };
}

function parseKeysArgs(args: string[]): ParsedCli {
  const usageText = keysHelpText();

  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    if (args.length === 0) {
      return { kind: "keys", action: "list" };
    }
    return { kind: "help", usage: usageText };
  }

  const action = args[0];
  if (action !== "list" && action !== "set" && action !== "get" && action !== "delete") {
    throw new CliUsageError(
      `Unknown keys action "${action}". Expected one of: list, set, get, delete.`,
      usageText,
    );
  }

  if (action === "list") {
    return { kind: "keys", action: "list" };
  }

  const provider = args[1];
  if (!provider) {
    throw new CliUsageError(`Missing provider for "keys ${action}".`, usageText);
  }

  if (!(providerNames as readonly string[]).includes(provider)) {
    throw new CliUsageError(
      `Unknown provider "${provider}". Expected one of: ${providerNames.join(", ")}.`,
      usageText,
    );
  }

  if (action === "get" || action === "delete") {
    return { kind: "keys", action, provider };
  }

  // action === "set"
  const value = args[2];
  if (value !== undefined) {
    return { kind: "keys", action: "set", provider, value };
  }
  return { kind: "keys", action: "set", provider };
}
