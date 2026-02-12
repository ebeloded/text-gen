import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function packageVersion(): string {
  const macroDir = dirname(fileURLToPath(import.meta.url));
  const packageJsonPath = resolve(macroDir, "../../package.json");
  const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
    version: string;
  };

  return packageJson.version;
}
