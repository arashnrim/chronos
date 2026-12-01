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
    for (const [index, person] of config.people.entries()) {
      if (personNames.has(person.name)) {
        context.addIssue({
          code: "custom",
          message: `Person name is assigned more than once: ${person.name}`,
          path: ["people", index, "name"],
        });
      }
      personNames.add(person.name);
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
