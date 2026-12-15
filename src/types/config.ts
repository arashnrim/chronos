import { z } from "zod";

const nonEmptyString = z.string().trim().min(1);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export type Group = {
  id: string;
  name: string;
};

const personSchema = z
  .object({
    name: nonEmptyString,
    aliases: z.array(nonEmptyString).optional(),
    color: hexColor,
    groups: z.array(nonEmptyString).optional().default([]),
  })
  .strict();
export type Person = z.infer<typeof personSchema>;

const eventTypeSchema = z
  .object({
    code: z.string().regex(/^[A-Z][A-Z0-9]*$/),
    label: nonEmptyString,
    priority: z.number().optional().default(0),
    showSubject: z.boolean().optional().default(false),
  })
  .strict();
export type EventType = z.infer<typeof eventTypeSchema>;

export const configSchema = z
  .object({
    people: z.array(personSchema).default([]),
    eventTypes: z.array(eventTypeSchema).default([]),
  })
  .strict()
  .superRefine((config, context) => {
    const personNames = new Set<string>();
    const descriptionNames: RegExp[] = [];
    for (const [index, person] of config.people.entries()) {
      const names = [person.name, ...(person.aliases ?? [])];
      for (const [position, name] of names.entries()) {
        const key = name.toLowerCase();
        const reservedAlias = position > 0 && key === "everyone";
        if (reservedAlias || personNames.has(key) || descriptionNames.some((pattern) => pattern.test(name))) {
          context.addIssue({
            code: "custom",
            message: reservedAlias
              ? 'The alias "everyone" is reserved'
              : `Person name is assigned more than once: ${name}`,
            path: position === 0
              ? ["people", index, "name"]
              : ["people", index, "aliases", position - 1],
          });
        }
        personNames.add(key);
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        descriptionNames.push(new RegExp(`^${escaped}$`, "iu"));
      }
    }

    const eventTypeCodes = new Set<string>();
    for (const [index, eventType] of config.eventTypes.entries()) {
      if (eventTypeCodes.has(eventType.code)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate event type code: ${eventType.code}`,
          path: ["eventTypes", index, "code"],
        });
      }
      eventTypeCodes.add(eventType.code);
    }
  });
export type ChronosConfig = z.infer<typeof configSchema>;
