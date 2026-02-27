import { mkdirSync, renameSync } from "node:fs";
import { providerNames, type ProviderName } from "../shared";

const PROVIDER_ENV_KEY: Record<ProviderName, string> = {
  openai: "OPENAI_API_KEY",
  gemini: "GEMINI_API_KEY",
  claude: "ANTHROPIC_API_KEY",
};

export function configFilePath(): string {
  const home = process.env.HOME ?? "";
  return `${home}/.config/text-gen/config.json`;
}

export async function readConfigFile(): Promise<Record<string, string>> {
  try {
    const content = await Bun.file(configFilePath()).text();
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}

export async function writeConfigFile(config: Record<string, string>): Promise<void> {
  const filePath = configFilePath();
  const dir = filePath.slice(0, filePath.lastIndexOf("/"));
  mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  await Bun.write(tmpPath, JSON.stringify(config, null, 2) + "\n");
  renameSync(tmpPath, filePath);
}

export function maskKey(key: string): string {
  if (key.length <= 8) {
    return "***";
  }
  return key.slice(0, 4) + "..." + key.slice(-4);
}

export async function setKey(provider: ProviderName, value: string): Promise<void> {
  const envKey = PROVIDER_ENV_KEY[provider];
  const config = await readConfigFile();
  config[envKey] = value;
  await writeConfigFile(config);
}

export async function getKey(provider: ProviderName): Promise<string | undefined> {
  const envKey = PROVIDER_ENV_KEY[provider];
  const config = await readConfigFile();
  return config[envKey];
}

export async function deleteKey(provider: ProviderName): Promise<boolean> {
  const envKey = PROVIDER_ENV_KEY[provider];
  const config = await readConfigFile();
  if (!(envKey in config)) {
    return false;
  }
  delete config[envKey];
  await writeConfigFile(config);
  return true;
}

export async function listKeys(): Promise<void> {
  const config = await readConfigFile();
  const configPath = configFilePath().replace(process.env.HOME ?? "", "~");

  console.log(`API Keys  (${configPath})`);
  console.log("");

  for (const provider of providerNames) {
    const envKey = PROVIDER_ENV_KEY[provider];
    const configValue = config[envKey];
    const envValue = process.env[envKey];

    const name = provider.padEnd(8);

    if (configValue) {
      const masked = maskKey(configValue);
      console.log(`  ${name} ${masked.padEnd(14)}  [config]  [env: ${envKey}]`);
    } else if (envValue) {
      const masked = maskKey(envValue);
      console.log(`  ${name} ${masked.padEnd(14)}  [env: ${envKey}]`);
    } else {
      console.log(`  ${name} (not set)`);
    }
  }
}
