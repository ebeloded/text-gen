import type { CoreGenerateRequest } from "../core";
import type { ImageSource } from "../shared";
import { CliInputError } from "./errors";
import type { ParsedCommandOptions } from "./parse";
import { DEFAULT_MODEL_BY_PROVIDER } from "./default-models";
import { findUnresolvedVariables, interpolateTemplate, parseVarPair } from "./template";

export interface RequestResolvers {
  readBinaryFile?(path: string): Promise<Uint8Array<ArrayBuffer>>;
  readStdin(): Promise<string>;
}

function isUrl(value: string): boolean {
  return value.startsWith("http://") || value.startsWith("https://");
}

function getMimeType(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  const mimeTypes: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    bmp: "image/bmp",
  };
  return mimeTypes[ext] ?? "application/octet-stream";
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

function validateNoUnresolved(fieldName: "system" | "prompt", content: string): void {
  const unresolved = findUnresolvedVariables(content);
  if (unresolved.length === 0) {
    return;
  }

  throw new CliInputError(
    `Unresolved template variables in ${fieldName}: ${unresolved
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

  // Prompt resolution: --prompt/-p > positional args > stdin
  let promptRaw = options.prompt;

  if (promptRaw === undefined && options.positionalArgs.length > 0) {
    promptRaw = options.positionalArgs.join(" ");
  }

  if (promptRaw === undefined) {
    promptRaw = await resolvers.readStdin();
  }

  const promptBase = toNonEmpty(promptRaw);
  if (!promptBase) {
    throw new CliInputError(
      'Missing prompt. Provide --prompt/-p, a positional argument, or pipe via stdin (example: echo "Hello" | text-gen claude ...).',
    );
  }

  const variables = parseVariables(options.vars);
  const prompt = interpolateTemplate(promptBase, variables);
  validateNoUnresolved("prompt", prompt);

  const systemBase = toNonEmpty(options.system);
  const system = systemBase ? interpolateTemplate(systemBase, variables) : undefined;
  if (system) {
    validateNoUnresolved("system", system);
  }

  const rawImages = options.images ?? [];
  const images: ImageSource[] = [];
  for (const img of rawImages) {
    if (isUrl(img)) {
      images.push({ type: "url", url: img });
    } else {
      if (!resolvers.readBinaryFile) {
        throw new CliInputError("Image file reading is not supported in this context.");
      }
      let data: Uint8Array<ArrayBuffer>;
      try {
        data = await resolvers.readBinaryFile(img);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new CliInputError(`Failed to read image file "${img}": ${message}`);
      }
      images.push({ type: "file", data, mimeType: getMimeType(img) });
    }
  }

  return {
    provider,
    prompt: {
      user: prompt,
      ...(system ? { system } : {}),
      ...(images.length > 0 ? { images } : {}),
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
