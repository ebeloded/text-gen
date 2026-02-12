import { z } from "zod";

import {
  generationOptionsSchema,
  generateTextInputSchema,
  normalizedProviderOutputSchema,
  promptSourceSchema,
  providerNameSchema,
  type GenerationOptions,
  type GenerateTextInput,
  type NormalizedProviderOutput,
  type PromptSource,
  type ProviderName,
} from "./schemas";

function formatValue(value: unknown): string {
  if (value === undefined) {
    return "undefined";
  }

  if (typeof value === "string") {
    return `"${value}"`;
  }

  const serialized = JSON.stringify(value);
  return serialized === undefined ? String(value) : serialized;
}

function getValueAtPath(input: unknown, path: readonly PropertyKey[]): unknown {
  let current: unknown = input;

  for (const segment of path) {
    if (typeof segment !== "string" && typeof segment !== "number") {
      return undefined;
    }

    if (current === null || current === undefined) {
      return undefined;
    }

    if (typeof segment === "number" && Array.isArray(current)) {
      current = current[segment];
      continue;
    }

    if (typeof segment === "string" && typeof current === "object") {
      current = (current as Record<string, unknown>)[segment];
      continue;
    }

    return undefined;
  }

  return current;
}

function formatIssue(issue: z.core.$ZodIssue, input: unknown): string {
  const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
  const message = issue.message.endsWith(".") ? issue.message : `${issue.message}.`;
  return `${path}: ${message} Received ${formatValue(getValueAtPath(input, issue.path))}.`;
}

export class InputValidationError extends Error {
  constructor(context: string, issues: string[]) {
    super(`Invalid ${context}. Fix the following:\n${issues.map((issue) => `- ${issue}`).join("\n")}`);
    this.name = "InputValidationError";
  }
}

export function parseWithSchema<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown,
  context: string,
): z.infer<TSchema> {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new InputValidationError(context, result.error.issues.map((issue) => formatIssue(issue, input)));
  }

  return result.data;
}

export function validateProviderName(input: unknown): ProviderName {
  return parseWithSchema(providerNameSchema, input, "provider name");
}

export function validateGenerationOptions(input: unknown): GenerationOptions {
  return parseWithSchema(generationOptionsSchema, input, "generation options");
}

export function validatePromptSource(input: unknown): PromptSource {
  return parseWithSchema(promptSourceSchema, input, "prompt source");
}

export function validateGenerateTextInput(input: unknown): GenerateTextInput {
  return parseWithSchema(generateTextInputSchema, input, "generate text input");
}

export function validateNormalizedProviderOutput(input: unknown): NormalizedProviderOutput {
  return parseWithSchema(normalizedProviderOutputSchema, input, "normalized provider output");
}
