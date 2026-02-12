import type { GenerateTextInput, ProviderName, Usage } from "../shared";

export interface CoreGenerateRequest extends GenerateTextInput {}

export interface CoreGenerateResult {
  provider: ProviderName;
  model: string;
  text: string;
  usage: Usage | null;
  finishReason: string | null;
  raw: unknown | null;
}
