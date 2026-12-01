import { getAttendance } from "@utils/attendance";
import { nextWeekday } from "@utils/dateTime";
import type { Event } from "@utils/events";
import { getCapacityLevel } from "@utils/ui";
import { describe, expect, it } from "vitest";

const people = [
  { name: "Alex", color: "#123456", groups: [] },
  { name: "Blair", color: "#654321", groups: [] },
];

const event = (overrides: Partial<Event> = {}): Event => ({
  startDate: "2026-11-26",
  endDate: "2026-11-28",
  subject: "Alex",
  people: [people[0]],
  type: { code: "AL", label: "Annual Leave", priority: 1 },
  ...overrides,
});

describe("next weekday", () => {
  it.each([
    [new Date(2026, 7, 1), new Date(2026, 7, 3)],
    [new Date(2026, 10, 1), new Date(2026, 10, 2)],
    [new Date(2027, 0, 31), new Date(2027, 1, 1)],
    [new Date(2026, 10, 26), new Date(2026, 10, 26)],
  ])("finds the next weekday from %s", (date, expected) => {
    const original = date.getTime();
    expect(nextWeekday(date)).toEqual(expected);
    expect(date.getTime()).toBe(original);
  });
});

describe("period attendance", () => {
  it("applies all-day absences to both periods until the exclusive end date", () => {
    const activeDate = getAttendance(new Date(2026, 10, 27), people, [event()]);
    expect(activeDate.periods.AM).toEqual({
      peopleIn: [people[1]],
      peopleOut: [{ ...people[0], reasons: ["Annual Leave"] }],
    });
    expect(activeDate.periods.PM).toEqual(activeDate.periods.AM);

    const endDate = getAttendance(new Date(2026, 10, 28), people, [event()]);
    expect(endDate.periods.AM.peopleOut).toEqual([]);
    expect(endDate.periods.PM.peopleOut).toEqual([]);
  });

  it("shows only the highest-priority reason without counting a person twice", () => {
    const events = [
      event(),
      event(),
      event({ type: { code: "OFF", label: "Off", priority: 5 } }),
      event({ type: { code: "GD", label: "Guard Duty", priority: 10 } }),
    ];
    const attendance = getAttendance(new Date(2026, 10, 26), people, events);
    expect(attendance.periods.AM.peopleOut).toEqual([
      { ...people[0], reasons: ["Guard Duty"] },
    ]);
    expect(attendance.periods.PM.peopleOut).toEqual(
      attendance.periods.AM.peopleOut,
    );
  });

  it("treats a missing priority as zero and keeps the first reason on ties", () => {
    const events = [
      event({ type: { code: "AL", label: "Annual Leave" } }),
      event({ type: { code: "OFF", label: "Off", priority: 0 } }),
      event({ type: { code: "GD", label: "Guard Duty", priority: -1 } }),
    ];
    const attendance = getAttendance(new Date(2026, 10, 26), people, events);
    expect(attendance.periods.AM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
    expect(attendance.periods.PM.peopleOut).toEqual(
      attendance.periods.AM.peopleOut,
    );
  });

  it("handles timed events ending at midnight and missing event types", () => {
    const timed = event({
      startDate: "2026-11-25T23:00:00",
      endDate: "2026-11-26T00:00:00",
      type: null,
    });
    const eventDateAttendance = getAttendance(new Date(2026, 10, 25), people, [
      timed,
    ]);
    expect(eventDateAttendance.periods.PM.peopleOut[0].reasons).toEqual([
      "Reason unavailable",
    ]);
    const nextDateAttendance = getAttendance(new Date(2026, 10, 26), people, [
      timed,
    ]);
    expect(nextDateAttendance.periods.AM.peopleOut).toEqual([]);
    expect(nextDateAttendance.periods.PM.peopleOut).toEqual([]);
  });

  it("assigns timed events to each period their duration overlaps", () => {
    const timed = event({
      startDate: "2026-11-26T14:00:00+08:00",
      endDate: "2026-11-27T10:00:00+08:00",
    });

    const afternoon = getAttendance(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );
    const morning = getAttendance(
      new Date(2026, 10, 27),
      people,
      [timed],
      "Asia/Singapore",
    );

    expect(afternoon.periods.AM.peopleOut).toHaveLength(0);
    expect(afternoon.periods.PM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
    expect(morning.periods.AM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
    expect(morning.periods.PM.peopleOut).toHaveLength(0);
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

    const beforeNoonAttendance = getAttendance(
      new Date(2026, 10, 26),
      people,
      [beforeNoon],
      "Asia/Singapore",
    );
    const atNoonAttendance = getAttendance(
      new Date(2026, 10, 26),
      people,
      [atNoon],
      "Asia/Singapore",
    );

    expect(beforeNoonAttendance.periods.AM.peopleOut).toHaveLength(1);
    expect(beforeNoonAttendance.periods.PM.peopleOut).toHaveLength(0);
    expect(atNoonAttendance.periods.AM.peopleOut).toHaveLength(0);
    expect(atNoonAttendance.periods.PM.peopleOut).toHaveLength(1);
  });

  it("uses the calendar timezone to determine daily period boundaries", () => {
    const timed = event({
      startDate: "2026-11-26T02:30:00Z",
      endDate: "2026-11-26T03:30:00Z",
    });

    const attendance = getAttendance(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );

    expect(attendance.periods.AM.peopleOut).toHaveLength(1);
    expect(attendance.periods.PM.peopleOut).toHaveLength(0);
  });

  it("uses timed intervals rather than AM/PM title suffixes", () => {
    const timed = event({
      startDate: "2026-11-26T13:00:00+08:00",
      endDate: "2026-11-26T14:00:00+08:00",
      absencePeriod: "AM",
    });

    const attendance = getAttendance(
      new Date(2026, 10, 26),
      people,
      [timed],
      "Asia/Singapore",
    );

    expect(attendance.periods.AM.peopleOut).toHaveLength(0);
    expect(attendance.periods.PM.peopleOut).toHaveLength(1);
  });

  it("marks an AM absence as partial and keeps the person in for PM", () => {
    const attendance = getAttendance(new Date(2026, 10, 27), people, [
      event({ absencePeriod: "AM" }),
    ]);
    expect(attendance.periods.AM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
    expect(attendance.periods.PM.peopleIn).toContainEqual(people[0]);
  });

  it("marks a PM absence as partial and keeps the person in for AM", () => {
    const attendance = getAttendance(new Date(2026, 10, 27), people, [
      event({ absencePeriod: "PM" }),
    ]);
    expect(attendance.periods.AM.peopleIn).toContainEqual(people[0]);
    expect(attendance.periods.PM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
  });

  it("resolves overlapping reasons independently for each period", () => {
    const attendance = getAttendance(new Date(2026, 10, 27), people, [
      event({ absencePeriod: "AM" }),
      event({
        absencePeriod: "AM",
        type: { code: "GD", label: "Guard Duty", priority: 10 },
      }),
      event({
        absencePeriod: "PM",
        type: { code: "OFF", label: "Off", priority: 5 },
      }),
    ]);
    expect(attendance.periods.AM.peopleOut).toEqual([
      { ...people[0], reasons: ["Guard Duty"] },
    ]);
    expect(attendance.periods.PM.peopleOut).toEqual([
      { ...people[0], reasons: ["Off"] },
    ]);
  });

  it("treats absences in both periods as a full-day absence", () => {
    const attendance = getAttendance(new Date(2026, 10, 27), people, [
      event({ absencePeriod: "AM" }),
      event({ absencePeriod: "PM" }),
    ]);
    expect(attendance.periods.AM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
    expect(attendance.periods.PM.peopleOut).toEqual([
      { ...people[0], reasons: ["Annual Leave"] },
    ]);
    expect(attendance.periods.AM.peopleIn).toEqual([people[1]]);
    expect(attendance.periods.PM.peopleIn).toEqual([people[1]]);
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
