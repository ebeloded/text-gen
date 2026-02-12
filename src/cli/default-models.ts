import type { ProviderName } from "../shared";

// Defaults are periodically refreshed from provider model listings/docs.
export const DEFAULT_MODEL_BY_PROVIDER: Record<ProviderName, string> = {
  openai: "gpt-5.2-chat-latest",
  gemini: "gemini-pro-latest",
  claude: "claude-sonnet-4-20250514",
};

