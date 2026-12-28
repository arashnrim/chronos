import type { CalendarData, LoadState } from "@app-types/data";
import { DayCounts, getDayCountLabel } from "@components/DayCounts";
import { PeopleList } from "@components/PeopleList";
import { SelectedDateBreakdown } from "@components/SelectedDateBreakdown";
import AttendanceContext from "@contexts/AttendanceContext";
import type { PeriodAttendance } from "@utils/attendance";
import type { ActiveTab } from "@utils/ui";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const people = ["Alex", "Blair", "Casey", "Devon"].map((name) => ({
  name,
  color: "#123456",
  groups: name === "Alex" ? ["Ops"] : [],
}));
const [alex, blair, casey] = people;
const type = { code: "AL", label: "Annual Leave", priority: 1, showSubject: false };
const reason = { type, subject: null };
const data: CalendarData = {
  people,
  groups: [{ id: "group:Ops", name: "Ops" }],
  eventsByMonth: {
    "2026-11": [
      {
        startDate: "2026-11-26",
        endDate: "2026-11-27",
        absencePeriod: "AM",
        subject: "Alex",
        people: [alex],
        type,
      },
    ],
  },
  timeZone: "UTC",
};

const getText = (html: string) => html.replace(/<[^>]*>/g, "");

const renderList = (attendance: Partial<PeriodAttendance>) =>
  renderToStaticMarkup(
    <PeopleList attendance={{ peopleIn: [], peopleOut: [], ...attendance }} />,
  );

const renderDay = (
  date: Date,
  {
    state = { status: "ready" },
    activeTab = "all",
  }: { state?: LoadState; activeTab?: ActiveTab } = {},
) =>
  renderToStaticMarkup(
    <AttendanceContext.Provider
      value={{ state, data, activeTab, setActiveTab: () => {} }}
    >
      <SelectedDateBreakdown selectedDate={date} />
    </AttendanceContext.Provider>,
  );

describe("PeopleList", () => {
  it("lists people who are in, then people who are out with reasons", () => {
    expect(
      getText(
        renderList({ peopleIn: [alex, blair], peopleOut: [{ ...casey, reason }] }),
      ),
    ).toMatch(/^In 2.*Alex.*Blair.*Out 1.*Casey.*Annual Leave$/);
  });

  it.each([
    [1, "text-red-700"],
    [2, "text-amber-700"],
    [4, "text-green-700"],
  ])("colours %i of 4 in by capacity", (count, colour) => {
    expect(
      renderList({
        peopleIn: people.slice(0, count),
        peopleOut: people.slice(count).map((person) => ({ ...person, reason })),
      }),
    ).toContain(colour);
  });

  it("says so when everyone is in or no one is", () => {
    const allIn = getText(renderList({ peopleIn: people }));
    expect(allIn).toContain("Everyone in liao");
    expect(allIn).not.toContain("no one&#x27;s in");
    const noOneIn = getText(renderList({ peopleOut: [{ ...alex, reason }] }));
    expect(noOneIn).toContain("no one&#x27;s in");
    expect(noOneIn).not.toContain("Everyone in liao");
  });

  it("shows initials in readable text on the person's own colour", () => {
    expect(
      renderList({ peopleIn: [{ ...alex, color: "#000080" }] }),
    ).toContain("background-color:#000080;color:#ffffff");
  });
});

describe("SelectedDateBreakdown", () => {
  const loadedDate = new Date(2026, 10, 26);
  const unloadedDate = new Date(2026, 11, 1);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 26, 9));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Alex is on leave for the morning only.
  it.each([
    [9, "AM", /In 3.*Out 1.*Alex.*Annual Leave/],
    [12, "PM", /In 4.*Alex.*Everyone in liao/],
  ])("opens at hour %i on the %s tab", (hour, period, expected) => {
    vi.setSystemTime(new Date(2026, 10, 26, hour));
    const html = renderDay(loadedDate);
    const selected = html.match(/<button[^>]*aria-selected="true".*?<\/button>/);
    expect(getText(selected?.[0] ?? "")).toContain(period);
    expect(getText(html)).toMatch(expected);
    expect(html.includes("Annual Leave")).toBe(period === "AM");
  });

  it("summarises both periods", () => {
    expect(getText(renderDay(loadedDate))).toContain("AM 3 of 4 in, PM 4 of 4 in");
  });

  it("counts only the chosen group", () => {
    const text = getText(renderDay(loadedDate, { activeTab: data.groups[0] }));
    expect(text).toContain("AM 0 of 1 in, PM 1 of 1 in");
    expect(text).not.toContain("Blair");
  });

  it("shows placeholder cards but claims no attendance while loading", () => {
    const html = renderDay(unloadedDate, { state: { status: "loading" } });
    const text = getText(html);
    expect(text).toContain("Checking who&#x27;s in");
    expect(text).toMatch(/In\s*Out\s*$/);
    expect(text).not.toMatch(/Alex|of 4 in|Everyone in|no one/);
    expect(html).toContain('data-slot="skeleton"');
  });

  it("shows no names when the month failed to load", () => {
    const html = renderDay(unloadedDate, { state: { status: "error" } });
    const text = getText(html);
    expect(html).not.toContain('data-slot="skeleton"');
    expect(text).toContain("attendance didn&#x27;t load");
    expect(text).not.toContain("Alex");
  });
});

describe("day counts", () => {
  const renderCounts = (AM: number, total: number) =>
    renderToStaticMarkup(
      <AttendanceContext.Provider
        value={{
          state: { status: "ready" },
          data,
          activeTab: "all",
          setActiveTab: () => {},
        }}
      >
        <DayCounts count={{ total, in: { AM, PM: total } }} isSelected={false} />
      </AttendanceContext.Provider>,
    );

  it.each([
    [4, 13, "text-red-700"],
    [3, 6, "text-amber-700"],
    [3, 4, "text-amber-700"],
    [0, 4, "text-red-700"],
  ])("colours %i of %i according to the group total", (count, total, colour) => {
    expect(renderCounts(count, total)).toContain(colour);
  });

  it("describes counts only when they are known", () => {
    expect(getDayCountLabel("Friday", { total: 8, in: { AM: 5, PM: 6 } })).toBe(
      "Friday, AM: 5 of 8 people in, PM: 6 of 8 people in",
    );
    expect(getDayCountLabel("Friday", null)).toBe("Friday");
  });
});
