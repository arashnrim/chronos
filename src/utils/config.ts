import type { ChronosConfig } from "@app-types/config";
import { configSchema } from "@app-types/config";
import config from "../../chronos-config.json";

const validateConfig = (document: unknown): ChronosConfig => {
  const result = configSchema.safeParse(document);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "config"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid chronos-config.json: ${details}`);
  }

  return result.data;
};

export const parseChronosConfig = (source: string): ChronosConfig => {
  let document: unknown;
  try {
    document = JSON.parse(source);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in chronos-config.json: ${message}`);
  }

  return validateConfig(document);
};

export const chronosConfig = validateConfig(config);
