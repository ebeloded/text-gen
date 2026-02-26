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
    `Usage: text-gen ${provider} [prompt] [options]`,
    "",
    "Arguments:",
    "  [prompt]                   Prompt text (positional fallback)",
    "",
    "Common options:",
    `  -m, --model <id>           Model identifier (default: ${defaultModel})`,
    "      --temperature <number> Sampling temperature (0..2)",
    "      --max-tokens <integer> Maximum output tokens",
    "      --top-p <number>       Nucleus sampling (0..1)",
    "  -s, --system <text>        System prompt text",
    "  -p, --prompt <text>        User prompt text",
    "      --image <path|url>     Image input (repeatable, local file or URL)",
    "      --var <key=value>      Template variable (repeatable)",
    "      --json                 Print JSON result payload",
    "      --output <path>        Write generated text to file",
    "  -h, --help                 Show help for this command",
    "",
    "Prompt resolution order: --prompt/-p > positional argument > stdin",
  ].join("\n");
}
