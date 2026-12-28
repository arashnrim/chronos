import type { Person } from "@app-types/config";
import type { CalendarData, Event, Period } from "@app-types/data";
import { periods } from "@app-types/data";
import { convertDateTimeToUTC, formatDate } from "@utils/dateTime";

export type AbsenceReason = Pick<Event, "type" | "subject">;
export type PersonAttendance = Person & { reason?: AbsenceReason };
export type PeriodAttendance = {
  peopleIn: PersonAttendance[];
  peopleOut: PersonAttendance[];
};
export type Attendance = Record<Period, PeriodAttendance>;
export type HalfDayPerson = Person & {
  periodOut: Period;
  reason: AbsenceReason;
};
export type AbsentPerson = Person & { reasons: Record<Period, AbsenceReason> };
export type DayBreakdown = {
  inAllDay: Person[];
  halfDay: HalfDayPerson[];
  outAllDay: AbsentPerson[];
};

type Interval = { start: Date; end: Date };
type ParsedEvent = Interval & { allDay: boolean };

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
const dateTimeZonePattern = /(?:Z|[+-]\d{2}:\d{2})$/i;

const zonedDateTimeToDate = (value: string, timeZone: string): Date | null => {
  const utcValue = convertDateTimeToUTC(value, timeZone);
  return utcValue ? new Date(utcValue) : null;
};

// Calendar events carry either a date-only value (all-day), an offset-aware
// timestamp, or a floating timestamp that is interpreted in the calendar's zone.
const parseEventDate = (value: string, timeZone: string): Date | null => {
  if (dateOnlyPattern.test(value)) {
    return zonedDateTimeToDate(`${value}T00:00:00`, timeZone);
  }
  if (dateTimeZonePattern.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return zonedDateTimeToDate(value, timeZone);
};

// Events are immutable once loaded, but attendance is recomputed for every day
// cell on every render, so parsed intervals are cached per event and time zone.
const parsedEventCache = new WeakMap<Event, Map<string, ParsedEvent | null>>();

const parseEvent = (event: Event, timeZone: string): ParsedEvent | null => {
  let byTimeZone = parsedEventCache.get(event);
  if (!byTimeZone) {
    byTimeZone = new Map();
    parsedEventCache.set(event, byTimeZone);
  }
  if (byTimeZone.has(timeZone)) return byTimeZone.get(timeZone) ?? null;

  let parsed: ParsedEvent | null = null;
  if (event.startDate && event.endDate) {
    const start = parseEventDate(event.startDate, timeZone);
    const end = parseEventDate(event.endDate, timeZone);
    // Malformed or empty events are ignored rather than failing the whole view.
    if (start && end && start < end) {
      parsed = { start, end, allDay: dateOnlyPattern.test(event.startDate) };
    }
  }
  byTimeZone.set(timeZone, parsed);
  return parsed;
};

// Formats a calendar day as YYYY-MM-DD. Out-of-range days roll over, so
// `day + 1` yields the following date.
const formatDateKey = (year: number, monthIndex: number, day: number) =>
  new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);

const byPeriod = <T>(build: (period: Period) => T): Record<Period, T> =>
  Object.fromEntries(
    periods.map((period) => [period, build(period)]),
  ) as Record<Period, T>;

// `date` is read as a calendar day (its local year/month/day), which is then
// resolved to concrete instants in `timeZone`. AM is [midnight, noon) and PM is
// [noon, next midnight).
const getPeriodBounds = (
  date: Date,
  timeZone: string,
): Record<Period, Interval> => {
  const year = date.getFullYear();
  const monthIndex = date.getMonth();
  const day = date.getDate();
  const dateKey = formatDateKey(year, monthIndex, day);
  const nextDateKey = formatDateKey(year, monthIndex, day + 1);

  const startOfDay = zonedDateTimeToDate(`${dateKey}T00:00:00`, timeZone);
  const noon = zonedDateTimeToDate(`${dateKey}T12:00:00`, timeZone);
  const endOfDay = zonedDateTimeToDate(`${nextDateKey}T00:00:00`, timeZone);
  if (!startOfDay || !noon || !endOfDay) {
    throw new Error(`Could not calculate attendance periods for ${dateKey}`);
  }

  return {
    AM: { start: startOfDay, end: noon },
    PM: { start: noon, end: endOfDay },
  };
};

// Intervals are half-open, so an event ending exactly at a boundary (e.g. an
// all-day event's exclusive end date) does not affect the period after it.
// A half-day marker (e.g. OFF-AM) only narrows all-day events.
const affectsPeriod = (
  event: Event,
  parsed: ParsedEvent,
  period: Period,
  bounds: Interval,
): boolean => {
  if (parsed.start >= bounds.end || parsed.end <= bounds.start) return false;
  return !(
    parsed.allDay &&
    event.absencePeriod &&
    event.absencePeriod !== period
  );
};

// Picks one reason per person: the highest-priority event wins, and the first
// event wins ties. People are keyed by name, which the config enforces as unique.
const resolveReasons = (
  events: readonly Event[],
): Map<string, AbsenceReason> => {
  const reasons = new Map<string, AbsenceReason>();
  for (const event of events) {
    const priority = event.type?.priority ?? 0;
    for (const person of event.people) {
      const existing = reasons.get(person.name);
      if (!existing || priority > (existing.type?.priority ?? 0)) {
        reasons.set(person.name, { type: event.type, subject: event.subject });
      }
    }
  }
  return reasons;
};

const splitPeople = (
  people: readonly Person[],
  reasons: ReadonlyMap<string, AbsenceReason>,
): PeriodAttendance => {
  const peopleIn: PersonAttendance[] = [];
  const peopleOut: PersonAttendance[] = [];

  for (const person of people) {
    const reason = reasons.get(person.name);
    if (reason) {
      peopleOut.push({ ...person, reason });
    } else {
      peopleIn.push(person);
    }
  }
  return { peopleIn, peopleOut };
};

export const getAttendanceForDate = (
  date: Date,
  people: readonly Person[],
  events: readonly Event[],
  timeZone: string,
): Attendance => {
  const bounds = getPeriodBounds(date, timeZone);
  const parsedEvents = events.flatMap((event) => {
    const parsed = parseEvent(event, timeZone);
    return parsed ? [{ event, parsed }] : [];
  });

  return byPeriod((period) => {
    const active = parsedEvents
      .filter(({ event, parsed }) =>
        affectsPeriod(event, parsed, period, bounds[period]),
      )
      .map(({ event }) => event);
    return splitPeople(people, resolveReasons(active));
  });
};

// Returns null when the date's month has not been loaded, so that missing data
// is never mistaken for everyone being in.
export const getLoadedAttendance = (
  date: Date,
  people: readonly Person[],
  data: CalendarData | null,
): Attendance | null => {
  const events = data?.eventsByMonth[formatDate(date, "month")];
  return data && events
    ? getAttendanceForDate(date, people, events, data.timeZone)
    : null;
};

// Combines both periods into one entry per person, keeping the order of `people`.
export const getDayBreakdown = (
  people: readonly Person[],
  attendance: Attendance,
): DayBreakdown => {
  // People are keyed by name, which the config enforces as unique.
  const reasons = byPeriod(
    (period) =>
      new Map(
        attendance[period].peopleOut.map(({ name, reason }) => [name, reason]),
      ),
  );
  const breakdown: DayBreakdown = { inAllDay: [], halfDay: [], outAllDay: [] };

  for (const person of people) {
    const AM = reasons.AM.get(person.name);
    const PM = reasons.PM.get(person.name);
    if (AM && PM) {
      breakdown.outAllDay.push({ ...person, reasons: { AM, PM } });
    } else if (AM) {
      breakdown.halfDay.push({ ...person, periodOut: "AM", reason: AM });
    } else if (PM) {
      breakdown.halfDay.push({ ...person, periodOut: "PM", reason: PM });
    } else {
      breakdown.inAllDay.push(person);
    }
  }
  return breakdown;
};

export const formatReason = ({ type, subject }: AbsenceReason): string => {
  const label = type?.label ?? "Reason unavailable";
  return type?.showSubject && subject ? `${label} (${subject})` : label;
};

export const formatAllDayReason = (
  reasons: Record<Period, AbsenceReason>,
): string => {
  const [AM, PM] = periods.map((period) => formatReason(reasons[period]));
  return AM === PM ? AM : `AM: ${AM}, PM: ${PM}`;
};
