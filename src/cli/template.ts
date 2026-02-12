import { CliInputError } from "./errors";

const variablePattern = /{{\s*([a-zA-Z0-9_.-]+)\s*}}/g;

export function parseVarPair(input: string): { key: string; value: string } {
  const separatorIndex = input.indexOf("=");

  if (separatorIndex <= 0) {
    throw new CliInputError(`Invalid --var value "${input}". Expected key=value format.`);
  }

  const key = input.slice(0, separatorIndex).trim();
  const value = input.slice(separatorIndex + 1);

  if (!key) {
    throw new CliInputError(`Invalid --var value "${input}". Variable key cannot be empty.`);
  }

  return { key, value };
}

export function interpolateTemplate(content: string, variables: Record<string, string>): string {
  return content.replace(variablePattern, (match, key: string) => {
    const value = variables[key];
    return value === undefined ? match : value;
  });
}

export function findUnresolvedVariables(content: string): string[] {
  const unresolved = new Set<string>();

  for (const match of content.matchAll(variablePattern)) {
    const key = match[1];
    if (key) {
      unresolved.add(key);
    }
  }

  return [...unresolved];
}
