import { packageVersion } from "./version.macro" with { type: "macro" };

const VERSION = packageVersion();

export function formatVersion(): string {
  return `text-gen ${VERSION}`;
}
