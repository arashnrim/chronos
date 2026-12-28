import type { CalendarData, LoadState } from "@app-types/data";
import { DayCounts, getDayCountLabel } from "@components/DayCounts";
import { PeopleList } from "@components/PeopleList";
import { SelectedDateBreakdown } from "@components/SelectedDateBreakdown";
import AttendanceContext from "@contexts/AttendanceContext";
import type { DayBreakdown } from "@utils/attendance";
import type { ActiveTab } from "@utils/ui";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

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

const renderList = (breakdown: Partial<DayBreakdown>) =>
  renderToStaticMarkup(
    <PeopleList
      breakdown={{ inAllDay: [], halfDay: [], outAllDay: [], ...breakdown }}
    />,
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
  it("lists people who are in before half-days and people who are out", () => {
    const text = getText(
      renderList({
        inAllDay: [alex],
        halfDay: [{ ...blair, periodOut: "PM", reason }],
        outAllDay: [{ ...casey, reasons: { AM: reason, PM: reason } }],
      }),
    );
    expect(text).toMatch(
      /In all day 1.*Alex.*In for half the day 1.*Blair.*AM in.*PM out.*Annual Leave.*Out all day 1.*Casey.*Annual Leave/,
    );
  });

  it("says so when everyone is in or no one is", () => {
    expect(getText(renderList({ inAllDay: people }))).toContain(
      "Everyone in liao",
    );
    const noOneIn = getText(
      renderList({ outAllDay: [{ ...alex, reasons: { AM: reason, PM: reason } }] }),
    );
    expect(noOneIn).toContain("no one&#x27;s in");
    expect(noOneIn).not.toContain("Everyone in liao");
  });

  it("does not claim that everyone or no one is in on a half-day", () => {
    const text = getText(
      renderList({ halfDay: [{ ...alex, periodOut: "AM", reason }] }),
    );
    expect(text).not.toContain("Everyone in liao");
    expect(text).not.toContain("no one&#x27;s in");
  });

  it("shows initials in readable text on the person's own colour", () => {
    expect(
      renderList({ inAllDay: [{ ...alex, color: "#000080" }] }),
    ).toContain("background-color:#000080;color:#ffffff");
  });
});

describe("SelectedDateBreakdown", () => {
  const loadedDate = new Date(2026, 10, 26);
  const unloadedDate = new Date(2026, 11, 1);

  it("summarises both periods", () => {
    expect(getText(renderDay(loadedDate))).toContain("AM 3 of 4 in, PM 4 of 4 in");
  });

  it("counts only the chosen group", () => {
    const text = getText(renderDay(loadedDate, { activeTab: data.groups[0] }));
    expect(text).toContain("AM 0 of 1 in, PM 1 of 1 in");
    expect(text).not.toContain("Blair");
  });

  it("keeps names but claims no attendance while another month loads", () => {
    const text = getText(
      renderDay(unloadedDate, { state: { status: "loading" } }),
    );
    expect(text).toContain("Alex");
    expect(text).toContain("Checking who&#x27;s in");
    expect(text).not.toMatch(/of 4 in|In all day/);
  });

  it("shows no names when the month failed to load", () => {
    const text = getText(renderDay(unloadedDate, { state: { status: "error" } }));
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
