import { providerNames, validateProviderName, type ProviderName } from "../shared";
import { CliUsageError } from "./errors";
import { commandHelpText, globalHelpText } from "./help";

const knownFlags = new Set([
  "--help",
  "-h",
  "--model",
  "--temperature",
  "--max-tokens",
  "--top-p",
  "--system",
  "--user",
  "--system-file",
  "--user-file",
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
  "--user",
  "--system-file",
  "--user-file",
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
  user?: string;
  systemFile?: string;
  userFile?: string;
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
    };

function normalizeFlag(flag: string): string {
  const separatorIndex = flag.indexOf("=");
  return separatorIndex === -1 ? flag : flag.slice(0, separatorIndex);
}

function readFlagValue(
  args: string[],
  index: number,
  flag: string,
  usageText: string,
): { value: string; consumed: number } {
  const inlineValueIndex = flag.indexOf("=");
  if (inlineValueIndex !== -1) {
    const value = flag.slice(inlineValueIndex + 1);
    if (!value) {
      throw new CliUsageError(`Missing value for ${normalizeFlag(flag)}.`, usageText);
    }

    return { value, consumed: 0 };
  }

  const nextArg = args[index + 1];
  if (!nextArg || nextArg.startsWith("-")) {
    throw new CliUsageError(`Missing value for ${flag}.`, usageText);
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

  if (!(providerNames as readonly string[]).includes(first)) {
    throw new CliUsageError(
      `Unknown command "${first}". Expected one of: ${providerNames.join(", ")}.`,
      globalHelpText(),
    );
  }

  const provider = validateProviderName(first);
  const usageText = commandHelpText(provider);
  const options: ParsedCommandOptions = { vars: [], json: false };
  const seenNonRepeatable = new Set<string>();

  for (let index = 1; index < args.length; index += 1) {
    const rawArg = args[index];
    if (!rawArg) {
      continue;
    }

    if (!rawArg.startsWith("-")) {
      throw new CliUsageError(
        `Unexpected argument "${rawArg}" for command "${provider}".`,
        usageText,
      );
    }

    const flag = normalizeFlag(rawArg);
    if (!knownFlags.has(flag)) {
      throw new CliUsageError(`Unknown option "${flag}" for command "${provider}".`, usageText);
    }

    if (flag === "--help" || flag === "-h") {
      return { kind: "help", usage: usageText };
    }

    if (!repeatableFlags.has(flag) && seenNonRepeatable.has(flag)) {
      throw new CliUsageError(`Option "${flag}" can only be provided once.`, usageText);
    }

    if (booleanFlags.has(flag)) {
      if (flag === "--json") {
        options.json = true;
      }
      seenNonRepeatable.add(flag);
      continue;
    }

    if (!valueFlags.has(flag)) {
      throw new CliUsageError(`Unsupported option "${flag}".`, usageText);
    }

    const { value, consumed } = readFlagValue(args, index, rawArg, usageText);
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
      case "--user":
        options.user = value;
        break;
      case "--system-file":
        options.systemFile = value;
        break;
      case "--user-file":
        options.userFile = value;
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
        throw new CliUsageError(`Unsupported option "${flag}".`, usageText);
    }

    if (!repeatableFlags.has(flag)) {
      seenNonRepeatable.add(flag);
    }
  }

  return { kind: "run", provider, options };
}
