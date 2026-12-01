import type { ChronosConfig, EventType, Person } from "@app-types/config";
import type { Period } from "@app-types/data";

type CalendarEventLike = {
  summary?: string | null;
  description?: string | null;
  start?: CalendarEventDateTime | null;
  end?: CalendarEventDateTime | null;
};

type CalendarEventDateTime = {
  date?: string | null;
  dateTime?: string | null;
};

export type Event = {
  startDate: string | null;
  endDate: string | null;
  absencePeriod?: Period;
  subject: string | null;
  people: Person[];
  type: EventType | null;
};

const titlePattern = /^\(([A-Z][A-Z0-9]*)(?:-(AM|PM))?\)\s+(.+?)\s*$/i;
const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const descriptionIncludesEntity = (
  description: string,
  entity: string,
): boolean => {
  const escapedEntity = escapeRegExp(entity);
  return new RegExp(
    `(^|[^\\p{L}\\p{N}_])${escapedEntity}(?=$|[^\\p{L}\\p{N}_])`,
    "iu",
  ).test(description);
};

export const normalizeEvent = (
  event: CalendarEventLike,
  config: ChronosConfig,
): Event => {
  const match = event.summary?.match(titlePattern);
  const subject = match?.[3].trim() ?? null;
  const subjectName = subject?.toLowerCase();
  const includesEveryone =
    !!event.description &&
    descriptionIncludesEntity(event.description, "everyone");

  // Matches someone on three criteria, if:
  // 1. "everyone" is mentioned in the description
  // 2. the person's name is in the event title (e.g. for single-person events), or
  // 3. the person's name is in the description (e.g. for events that involve multiple people).
  const people = config.people.filter(
    (person) =>
      includesEveryone ||
      person.name.toLowerCase() === subjectName ||
      (!!event.description &&
        descriptionIncludesEntity(event.description, person.name)),
  );

  if (!match) {
    return {
      startDate: event.start?.date ?? event.start?.dateTime ?? null,
      endDate: event.end?.date ?? event.end?.dateTime ?? null,
      subject: null,
      people,
      type: null,
    };
  }

  const typeCode = match[1].toUpperCase();
  const halfDayPeriod = match[2]?.toUpperCase() as Period;
  const configuredType: EventType | undefined = config.eventTypes.find(
    (eventType) => eventType.code.toUpperCase() === typeCode,
  );

  return {
    startDate: event.start?.date ?? event.start?.dateTime ?? null,
    endDate: event.end?.date ?? event.end?.dateTime ?? null,
    ...(halfDayPeriod === "AM" || halfDayPeriod === "PM"
      ? { absencePeriod: halfDayPeriod }
      : {}),
    subject,
    people,
    type: configuredType || {
      code: typeCode,
      label: typeCode,
      priority: 0,
      showSubject: false,
    },
  };
};

export const normalizeEvents = (
  events: readonly CalendarEventLike[],
  config: ChronosConfig,
): Event[] => {
  return events.map((event) => normalizeEvent(event, config));
};
