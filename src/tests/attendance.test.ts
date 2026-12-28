import type { Event } from "@app-types/data";
import {
  formatAllDayReason,
  formatReason,
  getAttendanceForDate,
  getDayBreakdown,
  getLoadedAttendance,
} from "@utils/attendance";
import {
  formatDate,
  getDateFromParams,
  getDateInAdjacentWeek,
  getDefaultDateForMonth,
  getMonthsToLoad,
  getNextWeekday,
  getWeekdays,
  isCalendarMonthInPast,
  parseFullDate,
} from "@utils/dateTime";
import { getCapacityLevel } from "@utils/ui";
import { describe, expect, it, vi } from "vitest";

const people = [
  { name: "Alex", color: "#123456", groups: [] },
  { name: "Blair", color: "#654321", groups: [] },
];

const event = (overrides: Partial<Event> = {}): Event => ({
  startDate: "2026-11-26",
  endDate: "2026-11-28",
  subject: "Alex",
  people: [people[0]],
  type: {
    code: "AL",
    label: "Annual Leave",
    priority: 1,
    showSubject: false,
  },
  ...overrides,
});

const reasonEvent = (overrides: Partial<Event> = {}) => {
  const { type, subject } = event(overrides);
  return { type, subject };
};

describe("next weekday", () => {
  it.each([
    [new Date(2026, 7, 1), new Date(2026, 7, 3)],
    [new Date(2026, 10, 1), new Date(2026, 10, 2)],
    [new Date(2027, 0, 31), new Date(2027, 1, 1)],
    [new Date(2026, 10, 26), new Date(2026, 10, 26)],
  ])("finds the next weekday from %s", (date, expected) => {
    const original = date.getTime();
    expect(getNextWeekday(date)).toEqual(expected);
    expect(date.getTime()).toBe(original);
  });
});

describe("default date for a month", () => {
  it.each([
    ["today in the current month", [2026, 11, 1], [2026, 11, 28], [2026, 11, 28]],
    ["the next weekday on a weekend", [2026, 11, 1], [2026, 11, 26], [2026, 11, 28]],
    ["the last weekday when a Saturday ends the month", [2026, 9, 1], [2026, 9, 31], [2026, 9, 30]],
    ["the last weekday when a Sunday ends the month", [2027, 0, 1], [2027, 0, 31], [2027, 0, 29]],
    ["the last weekday when the final weekend starts earlier", [2027, 0, 1], [2027, 0, 30], [2027, 0, 29]],
    ["the first weekday of another month", [2027, 1, 1], [2027, 0, 31], [2027, 1, 1]],
    ["the first weekday when another month starts on a weekend", [2027, 4, 1], [2026, 11, 28], [2027, 4, 3]],
    ["the first weekday of the same month next year", [2027, 11, 1], [2026, 11, 28], [2027, 11, 1]],
  ])("selects %s", (_, month, now, expected) => {
    const toDate = ([year, monthIndex, day]: number[]) =>
      new Date(year, monthIndex, day);
    expect(getDefaultDateForMonth(toDate(month), toDate(now))).toEqual(
      toDate(expected),
    );
  });
});

describe("calendar date parameters", () => {
  it("parses valid calendar dates and rejects invalid values", () => {
    expect(parseFullDate("2026-11-26")).toEqual(new Date(2026, 10, 26));
    expect(parseFullDate("asdasd")).toBeNull();
    expect(parseFullDate("2026-02-30")).toBeNull();
  });

  it("accepts current-month values and rejects invalid or past values", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 25, 12));
    try {
      expect(getDateFromParams("2026-11-26", null)).toEqual(
        new Date(2026, 10, 26),
      );
      expect(getDateFromParams("2026-11-24", null)).toEqual(
        new Date(2026, 10, 24),
      );
      expect(getDateFromParams(null, "2026-11")).toEqual(new Date(2026, 10, 1));
      expect(getDateFromParams("2026-10-31", null)).toBeNull();
      expect(getDateFromParams(null, "2026-10")).toBeNull();
      expect(getDateFromParams("asdasd", null)).toBeNull();
      expect(getDateFromParams(null, "2026-13")).toBeNull();
      expect(getDateFromParams("asdasd", "2026-11")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects previous months but accepts elapsed dates in the current month", () => {
    const now = new Date("2026-12-04T12:00:00.000Z");
    expect(
      isCalendarMonthInPast(new Date(2026, 11, 3), "Asia/Singapore", now),
    ).toBe(false);
    expect(
      isCalendarMonthInPast(new Date(2026, 11, 1), "Asia/Singapore", now),
    ).toBe(false);
    expect(
      isCalendarMonthInPast(new Date(2026, 10, 30), "Asia/Singapore", now),
    ).toBe(true);
  });
});

describe("period attendance", () => {
  it("applies all-day absences to both periods until the exclusive end date", () => {
    const activeDate = getAttendanceForDate(
      new Date(2026, 10, 27),
      people,
      [event()],
      "Asia/Singapore",
    );
    expect(activeDate.AM).toEqual({
      peopleIn: [people[1]],
      peopleOut: [{ ...people[0], reason: reasonEvent() }],
    });
    expect(activeDate.PM).toEqual(activeDate.AM);

    const endDate = getAttendanceForDate(
      new Date(2026, 10, 28),
      people,
      [event()],
      "Asia/Singapore",
    );
    expect(endDate.AM.peopleOut).toEqual([]);
    expect(endDate.PM.peopleOut).toEqual([]);
  });

  it("shows only the highest-priority reason without counting a person twice", () => {
    const events = [
      event(),
      event(),
      event({
        type: {
          code: "OFF",
          label: "Off",
          priority: 5,
          showSubject: false,
        },
      }),
      event({
        type: {
          code: "GD",
          label: "Guard Duty",
          priority: 10,
          showSubject: true,
        },
      }),
    ];
    const attendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      events,
      "Asia/Singapore",
    );
    expect(attendance.AM.peopleOut).toEqual([
      {
        ...people[0],
        reason: reasonEvent({
          type: {
            code: "GD",
            label: "Guard Duty",
            priority: 10,
            showSubject: true,
          },
        }),
      },
    ]);
    expect(attendance.PM.peopleOut).toEqual(attendance.AM.peopleOut);
  });

  it("treats a missing priority as zero and keeps the first reason on ties", () => {
    const events = [
      event({
        type: {
          code: "AL",
          label: "Annual Leave",
          priority: 0,
          showSubject: false,
        },
      }),
      event({
        type: {
          code: "OFF",
          label: "Off",
          priority: 0,
          showSubject: false,
        },
      }),
      event({
        type: {
          code: "GD",
          label: "Guard Duty",
          priority: -1,
          showSubject: false,
        },
      }),
    ];
    const attendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      events,
      "Asia/Singapore",
    );
    expect(attendance.AM.peopleOut).toEqual([
      {
        ...people[0],
        reason: reasonEvent({
          type: {
            code: "AL",
            label: "Annual Leave",
            priority: 0,
            showSubject: false,
          },
        }),
      },
    ]);
    expect(attendance.PM.peopleOut).toEqual(attendance.AM.peopleOut);
  });

  it("handles timed events ending at midnight and missing event types", () => {
    const timed = event({
      startDate: "2026-11-25T23:00:00",
      endDate: "2026-11-26T00:00:00",
      type: null,
    });
    const eventDateAttendance = getAttendanceForDate(
      new Date(2026, 10, 25),
      people,
      [timed],
      "Asia/Singapore",
    );
    expect(eventDateAttendance.PM.peopleOut[0].reason).toEqual(
      reasonEvent({ type: null }),
    );
    const nextDateAttendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );
    expect(nextDateAttendance.AM.peopleOut).toEqual([]);
    expect(nextDateAttendance.PM.peopleOut).toEqual([]);
  });

  it("assigns timed events to each period their duration overlaps", () => {
    const timed = event({
      startDate: "2026-11-26T14:00:00+08:00",
      endDate: "2026-11-27T10:00:00+08:00",
    });

    const afternoon = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );
    const morning = getAttendanceForDate(
      new Date(2026, 10, 27),
      people,
      [timed],
      "Asia/Singapore",
    );

    expect(afternoon.AM.peopleOut).toHaveLength(0);
    expect(afternoon.PM.peopleOut).toEqual([
      { ...people[0], reason: reasonEvent() },
    ]);
    expect(morning.AM.peopleOut).toEqual([
      { ...people[0], reason: reasonEvent() },
    ]);
    expect(morning.PM.peopleOut).toHaveLength(0);
  });

  it("treats noon as the exclusive end of AM and inclusive start of PM", () => {
    const beforeNoon = event({
      startDate: "2026-11-26T11:30:00+08:00",
      endDate: "2026-11-26T12:00:00+08:00",
    });
    const atNoon = event({
      startDate: "2026-11-26T12:00:00+08:00",
      endDate: "2026-11-26T12:30:00+08:00",
    });

    const beforeNoonAttendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      [beforeNoon],
      "Asia/Singapore",
    );
    const atNoonAttendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      [atNoon],
      "Asia/Singapore",
    );

    expect(beforeNoonAttendance.AM.peopleOut).toHaveLength(1);
    expect(beforeNoonAttendance.PM.peopleOut).toHaveLength(0);
    expect(atNoonAttendance.AM.peopleOut).toHaveLength(0);
    expect(atNoonAttendance.PM.peopleOut).toHaveLength(1);
  });

  it("uses the calendar timezone to determine daily period boundaries", () => {
    const timed = event({
      startDate: "2026-11-26T02:30:00Z",
      endDate: "2026-11-26T03:30:00Z",
    });

    const attendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );

    expect(attendance.AM.peopleOut).toHaveLength(1);
    expect(attendance.PM.peopleOut).toHaveLength(0);
  });

  it("uses timed intervals rather than AM/PM title suffixes", () => {
    const timed = event({
      startDate: "2026-11-26T13:00:00+08:00",
      endDate: "2026-11-26T14:00:00+08:00",
      absencePeriod: "AM",
    });

    const attendance = getAttendanceForDate(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );

    expect(attendance.AM.peopleOut).toHaveLength(0);
    expect(attendance.PM.peopleOut).toHaveLength(1);
  });

  it("marks an AM absence as partial and keeps the person in for PM", () => {
    const attendance = getAttendanceForDate(
      new Date(2026, 10, 27),
      people,
      [event({ absencePeriod: "AM" })],
      "Asia/Singapore",
    );
    expect(attendance.AM.peopleOut).toEqual([
      { ...people[0], reason: reasonEvent() },
    ]);
    expect(attendance.PM.peopleIn).toContainEqual(people[0]);
  });

  it("marks a PM absence as partial and keeps the person in for AM", () => {
    const attendance = getAttendanceForDate(
      new Date(2026, 10, 27),
      people,
      [event({ absencePeriod: "PM" })],
      "Asia/Singapore",
    );
    expect(attendance.AM.peopleIn).toContainEqual(people[0]);
    expect(attendance.PM.peopleOut).toEqual([
      { ...people[0], reason: reasonEvent() },
    ]);
  });

  it("resolves overlapping reasons independently for each period", () => {
    const attendance = getAttendanceForDate(
      new Date(2026, 10, 27),
      people,
      [
        event({ absencePeriod: "AM" }),
        event({
          absencePeriod: "AM",
          type: {
            code: "GD",
            label: "Guard Duty",
            priority: 10,
            showSubject: false,
          },
        }),
        event({
          absencePeriod: "PM",
          type: {
            code: "OFF",
            label: "Off",
            priority: 5,
            showSubject: false,
          },
        }),
      ],
      "Asia/Singapore",
    );
    expect(attendance.AM.peopleOut).toEqual([
      {
        ...people[0],
        reason: reasonEvent({
          type: {
            code: "GD",
            label: "Guard Duty",
            priority: 10,
            showSubject: false,
          },
        }),
      },
    ]);
    expect(attendance.PM.peopleOut).toEqual([
      {
        ...people[0],
        reason: reasonEvent({
          type: {
            code: "OFF",
            label: "Off",
            priority: 5,
            showSubject: false,
          },
        }),
      },
    ]);
  });

  it("treats absences in both periods as a full-day absence", () => {
    const attendance = getAttendanceForDate(
      new Date(2026, 10, 27),
      people,
      [event({ absencePeriod: "AM" }), event({ absencePeriod: "PM" })],
      "Asia/Singapore",
    );
    expect(attendance.AM.peopleOut).toEqual([
      { ...people[0], reason: reasonEvent() },
    ]);
    expect(attendance.PM.peopleOut).toEqual([
      { ...people[0], reason: reasonEvent() },
    ]);
    expect(attendance.AM.peopleIn).toEqual([people[1]]);
    expect(attendance.PM.peopleIn).toEqual([people[1]]);
  });
});

describe("weeks", () => {
  const format = (date: Date | null) => date && formatDate(date, "date");

  it.each([
    ["a Monday", new Date(2026, 11, 28)],
    ["a Friday in the next month", new Date(2027, 0, 1)],
    ["a Sunday", new Date(2027, 0, 3)],
  ])("lists Monday to Friday for %s", (_, date) => {
    expect(getWeekdays(date).map(format)).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
  });

  it.each([
    ["the same weekday next week", [2026, 11, 28], 1, "2027-01-04"],
    ["the same weekday last week", [2026, 11, 28], -1, "2026-12-21"],
    ["a weekday from a weekend", [2026, 11, 26], 1, "2027-01-01"],
    ["the first available day of a straddling week", [2026, 11, 7], -1, "2026-12-01"],
    ["nothing when the whole week is in a previous month", [2026, 11, 1], -1, null],
  ] as const)("moves to %s", (_, [year, month, day], direction, expected) => {
    expect(
      format(
        getDateInAdjacentWeek(
          new Date(year, month, day),
          direction,
          new Date(2026, 11, 28),
        ),
      ),
    ).toBe(expected);
  });

  it.each([
    ["one month mid-month", [2026, 11, 16], ["2026-12"]],
    ["both months when the week ends in the next", [2026, 11, 28], ["2026-12", "2027-01"]],
    ["the selected month first", [2027, 0, 1], ["2027-01", "2026-12"]],
    ["no previous month", [2026, 11, 1], ["2026-12"]],
    ["the month of a weekend date", [2027, 0, 31], ["2027-01"]],
  ])("loads %s", (_, [year, month, day], expected) => {
    expect(
      getMonthsToLoad(new Date(year, month, day), new Date(2026, 11, 28)),
    ).toEqual(expected);
  });
});

describe("loaded attendance", () => {
  const data = {
    people,
    groups: [],
    eventsByMonth: { "2026-11": [event()], "2026-12": [] },
    timeZone: "Asia/Singapore",
  };

  it("returns attendance for a loaded month, even without events", () => {
    const november = getLoadedAttendance(new Date(2026, 10, 26), people, data);
    expect(november?.AM.peopleIn).toEqual([people[1]]);
    const december = getLoadedAttendance(new Date(2026, 11, 1), people, data);
    expect(december?.AM.peopleIn).toEqual(people);
  });

  it("returns null rather than everyone in for a month that is not loaded", () => {
    expect(getLoadedAttendance(new Date(2027, 0, 1), people, data)).toBeNull();
    expect(getLoadedAttendance(new Date(2026, 10, 26), people, null)).toBeNull();
  });
});

describe("day breakdown", () => {
  const casey = { name: "Casey", color: "#abcdef", groups: [] };
  const devon = { name: "Devon", color: "#fedcba", groups: [] };
  const everyone = [...people, casey, devon];
  const off = { code: "OFF", label: "Off", priority: 1, showSubject: false };
  const getBreakdown = (events: Event[]) =>
    getDayBreakdown(
      everyone,
      getAttendanceForDate(
        new Date(2026, 10, 26),
        everyone,
        events,
        "Asia/Singapore",
      ),
    );

  it("puts each person in one section with their reasons", () => {
    const [alex, blair] = people;
    expect(
      getBreakdown([
        event(),
        event({ people: [casey], absencePeriod: "AM" }),
        event({ people: [devon], absencePeriod: "PM", type: off }),
      ]),
    ).toEqual({
      inAllDay: [blair],
      halfDay: [
        { ...casey, periodOut: "AM", reason: reasonEvent() },
        { ...devon, periodOut: "PM", reason: reasonEvent({ type: off }) },
      ],
      outAllDay: [
        { ...alex, reasons: { AM: reasonEvent(), PM: reasonEvent() } },
      ],
    });
  });

  it("keeps both reasons when someone is out for different ones", () => {
    const { halfDay, outAllDay } = getBreakdown([
      event({ absencePeriod: "AM" }),
      event({ absencePeriod: "PM", type: off }),
    ]);
    expect(halfDay).toEqual([]);
    expect(formatAllDayReason(outAllDay[0].reasons)).toBe(
      "AM: Annual Leave, PM: Off",
    );
  });

  it("gives a shared reason once", () => {
    const { outAllDay } = getBreakdown([event()]);
    expect(formatAllDayReason(outAllDay[0].reasons)).toBe("Annual Leave");
  });

  it("adds the subject only where the event type asks for it", () => {
    const subject = "Team lunch";
    expect(formatReason({ type: off, subject })).toBe("Off");
    expect(formatReason({ type: { ...off, showSubject: true }, subject })).toBe(
      "Off (Team lunch)",
    );
    expect(formatReason({ type: null, subject })).toBe("Reason unavailable");
  });
});

describe("capacity levels", () => {
  it.each([
    [0, 0, null],
    [1, 4, "low"],
    [2, 4, "medium"],
    [3, 4, "medium"],
    [4, 4, "high"],
  ])("classifies %i of %i as %s", (present, total, expected) => {
    expect(getCapacityLevel(present, total)).toBe(expected);
  });
});
