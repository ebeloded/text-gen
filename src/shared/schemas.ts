import { z } from "zod";

export const providerNames = ["openai", "gemini", "claude"] as const;

const nonEmptyText = z.string().trim().min(1, "Must be a non-empty string.");

export const providerNameSchema = z.enum(providerNames);

export const generationOptionsSchema = z
  .object({
    model: nonEmptyText,
    temperature: z
      .number({ error: "Temperature must be a number." })
      .min(0, "Temperature must be between 0 and 2.")
      .max(2, "Temperature must be between 0 and 2.")
      .optional(),
    maxTokens: z
      .number({ error: "maxTokens must be a number." })
      .int("maxTokens must be an integer.")
      .positive("maxTokens must be greater than 0.")
      .optional(),
    topP: z
      .number({ error: "topP must be a number." })
      .min(0, "topP must be between 0 and 1.")
      .max(1, "topP must be between 0 and 1.")
      .optional(),
  })
  .strict();

export const imageSourceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("url"), url: nonEmptyText }),
  z.object({ type: z.literal("file"), data: z.instanceof(Uint8Array), mimeType: nonEmptyText }),
]);

export const promptSourceSchema = z
  .object({
    system: nonEmptyText.optional(),
    user: nonEmptyText,
    images: z.array(imageSourceSchema).optional(),
  })
  .strict();

export const generateTextInputSchema = z
  .object({
    provider: providerNameSchema,
    prompt: promptSourceSchema,
    options: generationOptionsSchema,
  })
  .strict();

export const usageSchema = z
  .object({
    inputTokens: z.number().int().nonnegative().optional(),
    outputTokens: z.number().int().nonnegative().optional(),
    totalTokens: z.number().int().nonnegative().optional(),
  })
  .strict();

export const normalizedProviderOutputSchema = z
  .object({
    text: nonEmptyText,
    usage: usageSchema.optional(),
    finishReason: nonEmptyText.optional(),
    raw: z.unknown().optional(),
  })
  .strict();

export type ProviderName = z.infer<typeof providerNameSchema>;
export type GenerationOptions = z.infer<typeof generationOptionsSchema>;
export type ImageSource = z.infer<typeof imageSourceSchema>;
export type PromptSource = z.infer<typeof promptSourceSchema>;
export type GenerateTextInput = z.infer<typeof generateTextInputSchema>;
export type Usage = z.infer<typeof usageSchema>;
export type NormalizedProviderOutput = z.infer<typeof normalizedProviderOutputSchema>;
