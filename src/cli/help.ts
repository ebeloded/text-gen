import { providerNames, type ProviderName } from "../shared";
import { DEFAULT_MODEL_BY_PROVIDER } from "./default-models";

const providerList = providerNames.join("|");

export function globalHelpText(): string {
  return [
    "Usage: text-gen <command> [options]",
    "",
    "Commands:",
    `  ${providerList}            Generate text with a provider`,
    "",
    "Global options:",
    "  -h, --help                 Show global help",
    "  -v, --version              Show CLI version",
    "",
    `Run "text-gen <${providerList}> --help" for command usage.`,
  ].join("\n");
}

export function commandHelpText(provider: ProviderName): string {
  const defaultModel = DEFAULT_MODEL_BY_PROVIDER[provider];
  return [
    `Usage: text-gen ${provider} [options]`,
    "",
    "Common options:",
    `  --model <id>               Model identifier (default: ${defaultModel})`,
    "  --temperature <number>     Sampling temperature (0..2)",
    "  --max-tokens <integer>     Maximum output tokens",
    "  --top-p <number>           Nucleus sampling (0..1)",
    "  --system <text>            System prompt text",
    "  --user <text>              User prompt text",
    "  --system-file <path>       Read system prompt from file",
    "  --user-file <path>         Read user prompt from file",
    "  --image <path|url>         Image input (repeatable, local file or URL)",
    "  --var <key=value>          Template variable (repeatable)",
    "  --json                     Print JSON result payload",
    "  --output <path>            Write generated text to file",
    "  -h, --help                 Show help for this command",
  ].join("\n");
}
