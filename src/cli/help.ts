import { providerNames, type ProviderName } from "../shared";
import { DEFAULT_MODEL_BY_PROVIDER } from "./default-models";

const providerList = providerNames.join("|");

export function globalHelpText(): string {
  return [
    "Usage: text-gen <command> [options]",
    "",
    "Commands:",
    `  ${providerList}            Generate text with a provider`,
    "  keys                       Manage API keys",
    "",
    "Global options:",
    "  -h, --help                 Show global help",
    "  -v, --version              Show CLI version",
    "",
    `Run "text-gen <${providerList}> --help" for command usage.`,
    `Run "text-gen keys --help" for key management usage.`,
  ].join("\n");
}

export function keysHelpText(): string {
  return [
    "Usage: text-gen keys [action] [provider] [value]",
    "",
    "Actions:",
    "  list                       List all configured API keys (default)",
    "  set <provider> [value]     Set API key (reads from stdin if value omitted)",
    "  get <provider>             Print the stored key for a provider",
    "  delete <provider>          Remove stored key for a provider",
    "",
    "Providers:",
    "  openai                     OPENAI_API_KEY",
    "  gemini                     GEMINI_API_KEY",
    "  claude                     ANTHROPIC_API_KEY",
    "",
    `Config file: ~/.config/text-gen/config.json`,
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
