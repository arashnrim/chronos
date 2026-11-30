import type { ChronosConfig } from "@app-types/config";
import { configSchema } from "@app-types/config";
import { CHRONOS_CONFIG_JSON } from "astro:env/server";

export const parseChronosConfig = (source: string): ChronosConfig => {
  let document: unknown;
  try {
    document = JSON.parse(source);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in CHRONOS_CONFIG_JSON: ${message}`);
  }

  const result = configSchema.safeParse(document);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "config"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid CHRONOS_CONFIG_JSON: ${details}`);
  }

  return result.data;
};

export const chronosConfig = parseChronosConfig(CHRONOS_CONFIG_JSON);
