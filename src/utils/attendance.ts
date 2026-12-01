import type { Person } from "@app-types/config";
import { type Period, periods } from "@app-types/data";
import { convertCalendarDateTimeToUTC } from "@utils/dateTime";
import type { Event } from "@utils/events";

export type PersonAttendance = Person & {
  reason?: Pick<Event, "type" | "subject">;
};
export type PeriodAttendance = {
  peopleIn: PersonAttendance[];
  peopleOut: PersonAttendance[];
};
export type Attendance = Record<Period, PeriodAttendance>;

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
const dateTimeZonePattern = /(?:Z|[+-]\d{2}:\d{2})$/i;

const eventDateValue = (
  value: string,
  calendarTimeZone: string,
): Date | null => {
  if (dateOnlyPattern.test(value)) {
    const utcValue = convertCalendarDateTimeToUTC(
      `${value}T00:00:00`,
      calendarTimeZone,
    );
    return utcValue ? new Date(utcValue) : null;
  }

  if (dateTimeZonePattern.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const utcValue = convertCalendarDateTimeToUTC(value, calendarTimeZone);
  return utcValue ? new Date(utcValue) : null;
};

export const getAttendanceForDate = (
  date: Date,
  people: readonly PersonAttendance[],
  events: readonly Event[],
  timeZone = "Asia/Singapore",
): Attendance => {
  // Calculates the bounds needed to determine attendance for different periods of the day
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(date.getDate()).padStart(2, "0");
  const dateString = `${year}-${month}-${dayOfMonth}`;
  const nextDate = new Date(
    Date.UTC(year, date.getMonth(), date.getDate() + 1),
  );
  const nextDateString = `${nextDate.getUTCFullYear()}-${String(
    nextDate.getUTCMonth() + 1,
  ).padStart(2, "0")}-${String(nextDate.getUTCDate()).padStart(2, "0")}`;
  const startOfDay = convertCalendarDateTimeToUTC(
    `${dateString}T00:00:00`,
    timeZone,
  );
  const noon = convertCalendarDateTimeToUTC(`${dateString}T12:00:00`, timeZone);
  const endOfDay = convertCalendarDateTimeToUTC(
    `${nextDateString}T00:00:00`,
    timeZone,
  );
  if (!startOfDay || !noon || !endOfDay) {
    throw new Error(`Could not calculate attendance periods for ${dateString}`);
  }

  const periodBounds = {
    AM: [new Date(startOfDay), new Date(noon)] as const,
    PM: [new Date(noon), new Date(endOfDay)] as const,
  };
  const periodEvents: Record<
    Period,
    Map<string, Pick<Event, "type" | "subject">>
  > = {
    AM: new Map(),
    PM: new Map(),
  };

  for (const event of events) {
    if (!event.startDate || !event.endDate) continue;
    const start = eventDateValue(event.startDate, timeZone);
    const end = eventDateValue(event.endDate, timeZone);
    if (!start || !end || start >= end) continue;

    for (const period of periods) {
      const [periodStart, periodEnd] = periodBounds[period];
      const overlaps = start < periodEnd && end > periodStart;
      const isAllDay = dateOnlyPattern.test(event.startDate);
      if (
        !overlaps ||
        (isAllDay && event.absencePeriod && event.absencePeriod !== period)
      ) {
        continue;
      }

      for (const person of event.people) {
        const priority = event.type?.priority ?? 0;
        const existing = periodEvents[period].get(person.name);
        if (!existing || priority > (existing.type?.priority ?? 0)) {
          periodEvents[period].set(person.name, {
            type: event.type,
            subject: event.subject,
          });
        }
      }
    }
  }

  const periodAttendances = {
    AM: getPeriodAttendance(people, periodEvents.AM),
    PM: getPeriodAttendance(people, periodEvents.PM),
  };
  return periodAttendances;
};

const getPeriodAttendance = (
  people: readonly Person[],
  periodEvents: ReadonlyMap<string, Pick<Event, "type" | "subject">>,
): PeriodAttendance => {
  const peopleIn: PersonAttendance[] = [];
  const peopleOut: PersonAttendance[] = [];

  for (const person of people) {
    const reason = periodEvents.get(person.name);
    if (reason) {
      peopleOut.push({ ...person, reason });
    } else peopleIn.push(person);
  }
  return { peopleIn, peopleOut };
};
