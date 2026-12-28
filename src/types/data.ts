import type { EventType, Group, Person } from "@app-types/config";

export type Period = "AM" | "PM";
export const periods = ["AM", "PM"] as const satisfies readonly Period[];

export type DateInput = "date" | "month";
export const dateInputs = [
  "date",
  "month",
] as const satisfies readonly DateInput[];

export type CalendarData = {
  people: Person[];
  groups: Group[];
  // Keyed by YYYY-MM. A month that is missing has not been loaded.
  eventsByMonth: Record<string, Event[]>;
  timeZone: string;
};

export type LoadState =
  | { status: "loading"; isRetry?: boolean }
  | { status: "unauthorized"; cookiesBlocked?: boolean }
  | { status: "error" }
  | { status: "ready" };

export type CalendarEventLike = {
  summary?: string | null;
  description?: string | null;
  start?: CalendarEventDateTime | null;
  end?: CalendarEventDateTime | null;
};

export type CalendarEventDateTime = {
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
