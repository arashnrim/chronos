import type { DateInput } from "../types/data";

export const toISODateTime = (value: string | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const timeZoneFormatters = new Map<string, Intl.DateTimeFormat>();

const createTimeZoneFormatter = (timeZone: string) => {
  const cachedFormatter = timeZoneFormatters.get(timeZone);
  if (cachedFormatter) return cachedFormatter;

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  timeZoneFormatters.set(timeZone, formatter);
  return formatter;
};

const convertLocalDateTimeToUTC = (
  localDate: Date,
  formatter: Intl.DateTimeFormat,
): Date => {
  const target = localDate.getTime();
  let timestamp = target;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(new Date(timestamp))
        .map(({ type, value }) => [type, value]),
    );
    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    const adjustment = target - represented;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }

  return new Date(timestamp);
};

export const convertDateTimeToUTC = (
  dateTime: string,
  timeZone: string,
): string | null => {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(
      dateTime,
    );
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(match[6] ?? "0");
  const millisecond = Number((match[7] ?? "").padEnd(3, "0"));
  const localDate = new Date(0);
  localDate.setUTCFullYear(year, month - 1, day);
  localDate.setUTCHours(hour, minute, second, millisecond);
  if (
    year < 1 ||
    localDate.getUTCFullYear() !== year ||
    localDate.getUTCMonth() !== month - 1 ||
    localDate.getUTCDate() !== day ||
    localDate.getUTCHours() !== hour ||
    localDate.getUTCMinutes() !== minute ||
    localDate.getUTCSeconds() !== second
  ) {
    return null;
  }

  return convertLocalDateTimeToUTC(
    localDate,
    createTimeZoneFormatter(timeZone),
  ).toISOString();
};

export const getCalendarPeriodBounds = (
  value: string,
  period: DateInput,
  timeZone: string,
): { timeMin: string; timeMax: string } | null => {
  const pattern =
    period === "date" ? /^(\d{4})-(\d{2})-(\d{2})$/ : /^(\d{4})-(\d{2})$/;
  const match = pattern.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = period === "date" ? Number(match[3]) : 1;
  const start = new Date(0);
  start.setUTCFullYear(year, month - 1, day);
  start.setUTCHours(0, 0, 0, 0);
  if (
    year < 1 ||
    start.getUTCFullYear() !== year ||
    start.getUTCMonth() !== month - 1 ||
    start.getUTCDate() !== day
  ) {
    return null;
  }

  const next = new Date(start);
  if (period === "date") {
    next.setUTCDate(next.getUTCDate() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }

  const formatter = createTimeZoneFormatter(timeZone);
  return {
    timeMin: convertLocalDateTimeToUTC(start, formatter).toISOString(),
    timeMax: convertLocalDateTimeToUTC(next, formatter).toISOString(),
  };
};

export const getNextWeekday = (date: Date): Date => {
  const weekday = new Date(date);
  if (weekday.getDay() === 6) weekday.setDate(weekday.getDate() + 2);
  if (weekday.getDay() === 0) weekday.setDate(weekday.getDate() + 1);
  return weekday;
};

// The Monday to Friday of the week that `date` falls in, with weeks starting on
// a Monday.
export const getWeekdays = (date: Date): Date[] => {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return Array.from(
    { length: 5 },
    (_, index) =>
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() - daysSinceMonday + index,
      ),
  );
};

// Moves to the same weekday of the next or previous week. Previous months cannot
// be loaded, so the first available weekday is used where a week straddles one,
// and null is returned when the whole week is out of reach.
export const getDateInAdjacentWeek = (
  date: Date,
  direction: 1 | -1,
  now = new Date(),
): Date | null => {
  const weekdays = getWeekdays(
    new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + direction * 7,
    ),
  );
  const target = weekdays[Math.min((date.getDay() + 6) % 7, 4)];
  const isAvailable = (day: Date) =>
    !isCalendarMonthInPast(day, undefined, now);
  return isAvailable(target) ? target : (weekdays.find(isAvailable) ?? null);
};

// The months needed to show a date and the rest of its week, with the date's own
// month first. Previous months are left out because the API rejects them.
export const getMonthsToLoad = (date: Date, now = new Date()): string[] => {
  const otherMonths = getWeekdays(date)
    .filter((day) => !isCalendarMonthInPast(day, undefined, now))
    .map((day) => formatDate(day, "month"));
  return [...new Set([formatDate(date, "month"), ...otherMonths])];
};

// Picks today for the current month and the first weekday for any other. When
// the next weekday would leave the month, the last weekday is used instead.
export const getDefaultDateForMonth = (
  month: Date,
  now = new Date(),
): Date => {
  const isCurrentMonth =
    month.getFullYear() === now.getFullYear() &&
    month.getMonth() === now.getMonth();
  if (!isCurrentMonth) {
    return getNextWeekday(new Date(month.getFullYear(), month.getMonth(), 1));
  }

  const date = getNextWeekday(now);
  if (date.getMonth() !== now.getMonth()) date.setDate(date.getDate() - 3);
  return date;
};

export const parseFullDate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  if (
    year < 1 ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
};

export const getFirstDateOfMonth = (month: string): Date | null => {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;

  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (year < 1 || monthNumber < 1 || monthNumber > 12) {
    return null;
  }

  const firstDate = new Date(0);
  firstDate.setFullYear(year, monthNumber - 1, 1);
  firstDate.setHours(0, 0, 0, 0);
  return firstDate;
};

export const getDateFromParams = (
  dateParam: string | null,
  monthParam: string | null,
): Date | null => {
  if (dateParam !== null) {
    const date = parseFullDate(dateParam);
    return date && !isCalendarMonthInPast(date) ? date : null;
  }

  if (monthParam !== null) {
    const month = getFirstDateOfMonth(monthParam);
    return month && !isCalendarMonthInPast(month) ? month : null;
  }

  return null;
};

export const isCalendarMonthInPast = (
  date: Date,
  timeZone?: string,
  now = new Date(),
): boolean => {
  if (Number.isNaN(date.getTime())) return true;

  const currentParts = timeZone
    ? Object.fromEntries(
        createTimeZoneFormatter(timeZone)
          .formatToParts(now)
          .map(({ type, value }) => [type, value]),
      )
    : null;
  const currentYear = Number(currentParts?.year ?? now.getFullYear());
  const currentMonth = Number(currentParts?.month ?? now.getMonth() + 1) - 1;
  const dateMonth = date.getFullYear() * 12 + date.getMonth();
  const todayMonth = currentYear * 12 + currentMonth;
  return dateMonth < todayMonth;
};

export const formatDate = (date: Date, format: DateInput): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return format === "month" ? `${year}-${month}` : `${year}-${month}-${day}`;
};
