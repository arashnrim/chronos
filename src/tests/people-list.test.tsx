import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AttendanceContext from "@contexts/AttendanceContext";
import { PeopleList } from "@components/PeopleList";

const data = { people: [], groups: [], events: [], timeZone: "UTC" };

const renderList = (count: number, groupTotal: number, variant: "in" | "out" = "in") => {
  const people = Array.from({ length: count }, (_, index) => ({
    name: `Person ${index}`,
    color: "#123456",
    groups: [],
  }));
  return renderToStaticMarkup(
    <AttendanceContext.Provider value={{ state: { status: "ready", data }, activeTab: "all", setActiveTab: () => {} }}>
      <PeopleList variant={variant} people={people} groupTotal={groupTotal} />
    </AttendanceContext.Provider>,
  );
};

describe("PeopleList capacity colour", () => {
  it.each([
    [4, 13, "text-red-700"],
    [3, 6, "text-amber-700"],
    [3, 4, "text-amber-700"],
    [4, 4, "text-green-700"],
    [0, 4, "text-red-700"],
  ])("colours %i of %i according to the group total", (count, total, colour) => {
    const html = renderList(count, total);
    expect(html).toContain(colour);
    // Both set the text colour, and stylesheet order decides which one wins.
    expect(html).not.toMatch(new RegExp(`class="[^"]*text-foreground[^"]*${colour}`));
  });

  it("does not apply a capacity colour to the people-out count", () => {
    const html = renderList(4, 13, "out");
    expect(html).not.toMatch(/text-(red|orange|green)-[0-9]+/);
  });

  it("does not apply a capacity colour when the group total is zero", () => {
    const html = renderList(0, 0);
    expect(html).not.toMatch(/text-(red|orange|green)-[0-9]+/);
  });
});

it("renders repeated groups without React key warnings", () => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const html = renderToStaticMarkup(
      <AttendanceContext.Provider value={{ state: { status: "ready", data }, activeTab: "all", setActiveTab: () => {} }}>
        <PeopleList
          variant="in"
          people={[{ name: "Person A", color: "#123456", groups: ["Ops", "Ops"] }]}
          groupTotal={1}
        />
      </AttendanceContext.Provider>,
    );
    expect(html.match(/Ops/g)).toHaveLength(2);
    expect(consoleError).not.toHaveBeenCalled();
  } finally {
    consoleError.mockRestore();
  }
});

it("shows initials in readable text on the person's own colour", () => {
  const html = renderToStaticMarkup(
    <AttendanceContext.Provider value={{ state: { status: "ready", data }, activeTab: "all", setActiveTab: () => {} }}>
      <PeopleList
        variant="in"
        people={[{ name: "Navy Person", color: "#000080", groups: [] }]}
        groupTotal={1}
      />
    </AttendanceContext.Provider>,
  );
  expect(html).toContain("background-color:#000080;color:#ffffff");
});
