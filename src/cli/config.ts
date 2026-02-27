export type ReadFileFn = (path: string) => Promise<string>;

type ConfigRecord = Record<string, string | undefined>;

async function tryReadJson(path: string, readFile: ReadFileFn): Promise<ConfigRecord> {
  try {
    const content = await readFile(path);
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as ConfigRecord;
    }
    return {};
  } catch {
    return {};
  }
}

export async function loadEnvFromConfig(readFile?: ReadFileFn): Promise<ConfigRecord> {
  const rf = readFile ?? ((path: string) => Bun.file(path).text());
  const home = process.env.HOME ?? "";

  const [homeConfig, localConfig] = await Promise.all([
    tryReadJson(`${home}/.config/text-gen/config.json`, rf),
    tryReadJson(".text-gen.json", rf),
  ]);

  // Priority: local (.text-gen.json) > home (~/.text-gen.json) > env
  return { ...process.env, ...homeConfig, ...localConfig };
}
