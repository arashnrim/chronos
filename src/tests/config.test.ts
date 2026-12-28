import { afterEach, describe, expect, it, vi } from "vitest";

import { parseChronosConfig } from "@utils/config";
import { normalizeEvent } from "@utils/events";

const config = {
  people: [
    { name: "Person A", color: "#26734D", groups: ["Engineering"] },
    { name: "Person B", color: "#B5473C" },
  ],
  eventTypes: [
    { code: "AL", label: "Annual Leave", priority: 1 },
    { code: "OFF", label: "Off" },
    { code: "PH", label: "Public Holiday" },
    { code: "XYZ", label: "Custom" },
  ],
};
const configJson = JSON.stringify(config);

describe("parseChronosConfig", () => {
  it("parses configured people and defaults missing groups to an empty list", () => {
    expect(parseChronosConfig(configJson)).toEqual({
      ...config,
      people: [
        { ...config.people[0], groups: ["Engineering"] },
        { ...config.people[1], groups: [] },
      ],
      eventTypes: config.eventTypes.map((eventType) => ({
        ...eventType,
        priority: eventType.priority ?? 0,
        showSubject: false,
      })),
    });
  });

  it("rejects malformed JSON", () => {
    expect(() => parseChronosConfig('{"people":')).toThrow(
      "Invalid JSON in chronos-config.json",
    );
  });

  it("rejects duplicate person names and event type codes", () => {
    const duplicatePersonName = JSON.stringify({
      ...config,
      people: [...config.people, { name: "Person A", color: "#3565A8" }],
    });
    const duplicateConfig = JSON.stringify({
      ...config,
      eventTypes: config.eventTypes.map((eventType) =>
        eventType.code === "OFF" ? { ...eventType, code: "AL" } : eventType,
      ),
    });
    expect(() => parseChronosConfig(duplicatePersonName)).toThrow(
      "Person name is assigned more than once",
    );
    expect(() => parseChronosConfig(duplicateConfig)).toThrow(
      "Duplicate event type code: AL",
    );
  });

  it("rejects invalid colors and type codes", () => {
    const invalidConfig = JSON.stringify({
      ...config,
      people: config.people.map((person, index) =>
        index === 0 ? { ...person, color: "green" } : person,
      ),
      eventTypes: config.eventTypes.map((eventType) =>
        eventType.code === "AL" ? { ...eventType, code: "al" } : eventType,
      ),
    });
    expect(() => parseChronosConfig(invalidConfig)).toThrow(
      "Invalid chronos-config.json",
    );
  });
});

describe("chronosConfig", () => {
  afterEach(() => {
    vi.doUnmock("../../chronos-config.json");
    vi.resetModules();
  });

  it("reports an invalid config file with a readable error", async () => {
    vi.resetModules();
    vi.doMock("../../chronos-config.json", () => ({
      default: { people: [{ name: "Person A", color: "green" }] },
    }));

    await expect(import("@utils/config")).rejects.toThrow(
      "Invalid chronos-config.json: people.0.color: ",
    );
  });
});

describe("normalizeCalendarEvent", () => {
  const parsedConfig = parseChronosConfig(configJson);

  it.each([
    ["(AL) Person A", "AL", "Annual Leave", "Person A"],
    ["(OFF-PM) Person A", "OFF", "Off", "Person A"],
    ["(PH) Holiday", "PH", "Public Holiday", "Holiday"],
    ["(XYZ) Custom Event", "XYZ", "Custom", "Custom Event"],
  ])("parses %s", (summary, code, label, subject) => {
    const normalized = normalizeEvent({ summary }, parsedConfig);
    expect(normalized).toMatchObject({
      subject,
      type: { code, label, priority: code === "AL" ? 1 : 0 },
    });
  });

  it("returns only the selected fields and flattens all-day dates", () => {
    const normalized = normalizeEvent(
      {
        summary: "(AL) Person A",
        start: { date: "2026-11-26" },
        end: { date: "2026-11-27" },
      },
      parsedConfig,
    );
    expect(normalized).toEqual({
      startDate: "2026-11-26",
      endDate: "2026-11-27",
      subject: "Person A",
      people: [
        {
          name: "Person A",
          color: "#26734D",
          groups: ["Engineering"],
        },
      ],
      type: {
        code: "AL",
        label: "Annual Leave",
        priority: 1,
        showSubject: false,
      },
    });
  });

  it("preserves whether the configured event type shows its subject", () => {
    const configWithSubject = parseChronosConfig(
      JSON.stringify({
        ...config,
        eventTypes: config.eventTypes.map((eventType) =>
          eventType.code === "AL"
            ? { ...eventType, showSubject: true }
            : eventType,
        ),
      }),
    );

    expect(
      normalizeEvent({ summary: "(AL) Person A" }, configWithSubject).type,
    ).toMatchObject({ showSubject: true });
  });

  it("matches the title subject to a configured person case-insensitively", () => {
    expect(
      normalizeEvent({ summary: "(AL) person a" }, parsedConfig).people,
    ).toEqual([
      { name: "Person A", color: "#26734D", groups: ["Engineering"] },
    ]);
  });

  it("flattens timed start and end values", () => {
    expect(
      normalizeEvent(
        {
          summary: "(AL) Person A",
          start: {
            dateTime: "2026-11-26T09:00:00+08:00",
          },
          end: {
            dateTime: "2026-11-26T10:00:00+08:00",
          },
        },
        parsedConfig,
      ),
    ).toEqual({
      startDate: "2026-11-26T09:00:00+08:00",
      endDate: "2026-11-26T10:00:00+08:00",
      subject: "Person A",
      people: [
        {
          name: "Person A",
          color: "#26734D",
          groups: ["Engineering"],
        },
      ],
      type: {
        code: "AL",
        label: "Annual Leave",
        priority: 1,
        showSubject: false,
      },
    });
  });

  it("preserves the half-day period from the title suffix", () => {
    expect(
      normalizeEvent({ summary: "(OFF-PM) Person A" }, parsedConfig),
    ).toMatchObject({ absencePeriod: "PM" });
    expect(
      normalizeEvent({ summary: "(OFF-AM) Person A" }, parsedConfig),
    ).toMatchObject({ absencePeriod: "AM" });
  });

  it("keeps unmatched text as a subject and unknown type code", () => {
    expect(
      normalizeEvent({ summary: "(OTHER) Holiday" }, parsedConfig),
    ).toEqual({
      startDate: null,
      endDate: null,
      subject: "Holiday",
      people: [],
      type: {
        code: "OTHER",
        label: "OTHER",
        priority: 0,
        showSubject: false,
      },
    });
  });

  it("leaves malformed titles unclassified", () => {
    expect(
      normalizeEvent({ summary: "OFF-PM Person A" }, parsedConfig),
    ).toEqual({
      startDate: null,
      endDate: null,
      subject: null,
      people: [],
      type: null,
    });
  });

  it("associates all configured people mentioned in the description", () => {
    expect(
      normalizeEvent(
        {
          summary: "(GD) Team event",
          description: "Participants: Person A and person b. Contact Person A.",
        },
        parsedConfig,
      ),
    ).toMatchObject({
      people: [
        {
          name: "Person A",
          color: "#26734D",
          groups: ["Engineering"],
        },
        { name: "Person B", color: "#B5473C", groups: [] },
      ],
    });
  });

  it("associates everyone when the description includes that keyword", () => {
    expect(
      normalizeEvent(
        { summary: "(GD) Team event", description: "Everyone is invited" },
        parsedConfig,
      ).people,
    ).toEqual([
      {
        name: "Person A",
        color: "#26734D",
        groups: ["Engineering"],
      },
      { name: "Person B", color: "#B5473C", groups: [] },
    ]);
  });

  it("matches complete names, not names embedded in other words", () => {
    expect(
      normalizeEvent(
        {
          summary: "invalid title",
          description: "Person Aardvark is attending",
        },
        parsedConfig,
      ).people,
    ).toEqual([]);
  });
});

it("trims aliases and preserves legacy people without aliases", () => {
  const people = [{ ...config.people[0], aliases: [" Alpha "] }, config.people[1]];
  const parsed = parseChronosConfig(JSON.stringify({ people }));
  expect(parsed.people[0].aliases).toEqual(["Alpha"]);
  expect(parsed.people[1]).not.toHaveProperty("aliases");
});

it("rejects everyone as a reserved alias", () => {
  expect(() => parseChronosConfig(JSON.stringify({ people: [{name: "Alex", color: "#123456", aliases: ["EVERYONE"]}] }))).toThrow('The alias "everyone" is reserved');
});

it("matches Unicode case equivalents in titles and descriptions", () => {
  const person = {name: "Alex", color: "#123456", groups: [], aliases: ["Σ"]};
  const config = {people: [person], eventTypes: []};
  expect(normalizeEvent({summary: "(AL) ς"}, config).people).toEqual([person]);
  expect(normalizeEvent({description: "Away: ς"}, config).people).toEqual([person]);
});

// Alias matching
it.each([
  ["Person A", "Alpha"],
  ["Person B", "Beta"],
  ["Person C", "Gamma"],
])("resolves %s from the alias %s in event titles and descriptions", (name, alias) => {
  const person = { name, aliases: [alias], color: "#123456", groups: [] };
  const config = { people: [person], eventTypes: [] };
  expect(normalizeEvent({ summary: `(AL) ${alias}` }, config).people).toEqual([person]);
  expect(normalizeEvent({ description: `Away: ${alias}` }, config).people).toEqual([person]);
});

it("matches a case-insensitive alias as the whole subject", () => {
  const person = { name: "Person A", aliases: ["Alpha"], color: "#123456", groups: [] };
  const config = { people: [person], eventTypes: [] };
  expect(normalizeEvent({ summary: "(AL) aLPHA" }, config).people).toEqual([person]);
  expect(normalizeEvent({ summary: "(AL) Alpha away" }, config).people).toEqual([]);
});

it("matches literal aliases once per person at Unicode boundaries", () => {
  const people = [
    { name: "Person A", aliases: ["Alpha"] },
    { name: "Person B", aliases: ["Beta", "J.[A]+"] },
  ].map(person => ({ ...person, color: "#123456", groups: [] }));
  const config = { people, eventTypes: [] };
  for (const description of ["(ALPHA), beta!", "Alpha / J.[A]+"]) {
    expect(normalizeEvent({ description }, config).people).toEqual(people);
  }
  expect(normalizeEvent({ summary: "(AL) Alpha", description: "Person A, Alpha" }, config).people).toEqual([people[0]]);
  expect(normalizeEvent({ description: "Alphabet éAlpha Alpha中 Alpha_ Beta٢ JxAAA" }, config).people).toEqual([]);
});

it.each([
  [[" Person b "], []],
  [[], ["PERSON A"]],
  [["Shared"], ["shared"]],
  [["Σ"], ["ς"]],
  [["Short", "SHORT"], []],
  [["person a"], []],
])("rejects ambiguous aliases %j and %j", (first, second) => {
  const people = config.people.map((person, i) => ({
    ...person,
    aliases: i === 0 ? first : second,
  }));
  expect(() => parseChronosConfig(JSON.stringify({ people }))).toThrow(
    "Person name is assigned more than once",
  );
});

it.each([{ aliases: ["  "] }, { aliases: [3] }, { aliases: "A" }])(
  "rejects invalid aliases %j",
  (invalid) => {
    const people = [{ ...config.people[0], ...invalid }];
    expect(() => parseChronosConfig(JSON.stringify({ people }))).toThrow("people.0.aliases");
  },
);
