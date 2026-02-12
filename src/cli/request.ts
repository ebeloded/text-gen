import type { CoreGenerateRequest } from "../core";
import { CliInputError } from "./errors";
import type { ParsedCommandOptions } from "./parse";
import { DEFAULT_MODEL_BY_PROVIDER } from "./default-models";
import { findUnresolvedVariables, interpolateTemplate, parseVarPair } from "./template";

export interface RequestResolvers {
  readFile(path: string): Promise<string>;
  readStdin(): Promise<string>;
}

async function resolvePromptField(
  fieldName: "system" | "user",
  textValue: string | undefined,
  filePath: string | undefined,
  readFile: (path: string) => Promise<string>,
): Promise<string | undefined> {
  if (textValue !== undefined && filePath !== undefined) {
    throw new CliInputError(
      `Conflicting input for ${fieldName} prompt: provide either --${fieldName} or --${fieldName}-file, not both.`,
    );
  }

  if (textValue !== undefined) {
    return textValue;
  }

  if (filePath === undefined) {
    return undefined;
  }

  try {
    return await readFile(filePath);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new CliInputError(`Failed to read ${fieldName} prompt file "${filePath}": ${message}`);
  }
}

function toNonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function parseNumberFlag(flag: string, rawValue: string | undefined): number | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  const value = Number(rawValue);
  if (!Number.isFinite(value)) {
    throw new CliInputError(`Invalid ${flag} value "${rawValue}". Expected a number.`);
  }

  return value;
}

function parseIntegerFlag(flag: string, rawValue: string | undefined): number | undefined {
  if (rawValue === undefined) {
    return undefined;
  }

  const value = Number(rawValue);
  if (!Number.isInteger(value)) {
    throw new CliInputError(`Invalid ${flag} value "${rawValue}". Expected an integer.`);
  }

  return value;
}

function parseVariables(inputs: string[]): Record<string, string> {
  const variables: Record<string, string> = {};

  for (const input of inputs) {
    const { key, value } = parseVarPair(input);
    variables[key] = value;
  }

  return variables;
}

function validateNoUnresolved(fieldName: "system" | "user", content: string): void {
  const unresolved = findUnresolvedVariables(content);
  if (unresolved.length === 0) {
    return;
  }

  throw new CliInputError(
    `Unresolved template variables in ${fieldName} prompt: ${unresolved
      .map((key) => `{{${key}}}`)
      .join(", ")}. Provide values via --var key=value.`,
  );
}

export async function buildGenerateRequest(
  provider: CoreGenerateRequest["provider"],
  options: ParsedCommandOptions,
  resolvers: RequestResolvers,
): Promise<CoreGenerateRequest> {
  const model = toNonEmpty(options.model) ?? DEFAULT_MODEL_BY_PROVIDER[provider];

  const systemRaw = await resolvePromptField("system", options.system, options.systemFile, resolvers.readFile);
  let userRaw = await resolvePromptField("user", options.user, options.userFile, resolvers.readFile);

  if (userRaw === undefined) {
    userRaw = await resolvers.readStdin();
  }

  const userBase = toNonEmpty(userRaw);
  if (!userBase) {
    throw new CliInputError(
      "Missing user prompt. Provide --user, --user-file, or pipe content via stdin (example: echo \"Hello\" | text-gen openai ...).",
    );
  }

  const variables = parseVariables(options.vars);
  const user = interpolateTemplate(userBase, variables);
  validateNoUnresolved("user", user);

  const systemBase = toNonEmpty(systemRaw);
  const system = systemBase ? interpolateTemplate(systemBase, variables) : undefined;
  if (system) {
    validateNoUnresolved("system", system);
  }

  return {
    provider,
    prompt: {
      user,
      ...(system ? { system } : {}),
    },
    options: {
      model,
      ...(options.temperature !== undefined
        ? { temperature: parseNumberFlag("--temperature", options.temperature) }
        : {}),
      ...(options.maxTokens !== undefined ? { maxTokens: parseIntegerFlag("--max-tokens", options.maxTokens) } : {}),
      ...(options.topP !== undefined ? { topP: parseNumberFlag("--top-p", options.topP) } : {}),
    },
  };
}
