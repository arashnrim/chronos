import type { ChronosConfig, EventType } from "@app-types/config";
import type { CalendarEventLike, Event } from "@app-types/data";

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

const titleIncludesEntity = (title: string | null | undefined, entity: string): boolean => {
  if (!title) return false;
  const escapedEntity = escapeRegExp(entity);
  return new RegExp(`^${escapedEntity}$`, "iu").test(title);
};

export const normalizeEvent = (
  event: CalendarEventLike,
  config: ChronosConfig,
): Event => {
  const match = event.summary?.match(titlePattern);
  const subject = match?.[3].trim() ?? null;
  const includesEveryone =
    !!event.description &&
    descriptionIncludesEntity(event.description, "everyone");

  const { description } = event;
  const people = config.people.filter(
    (person) =>
      includesEveryone ||
      [person.name, ...(person.aliases ?? [])].some(
        (name) =>
          titleIncludesEntity(subject, name) ||
          (!!description && descriptionIncludesEntity(description, name)),
      ),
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
  const halfDayPeriod = match[2]?.toUpperCase();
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
