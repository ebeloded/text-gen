import { formatVersion } from "../core/version";

export async function runCli(args: string[]): Promise<void> {
  if (args.includes("--version") || args.includes("-v")) {
    console.log(formatVersion());
    return;
  }

  console.log("text-gen CLI scaffold ready");
}
