import { beforeEach, describe, expect, it, vi } from "vitest";

const { config } = vi.hoisted(() => ({
  config: { people: [] as { groups: string[] }[], eventTypes: [] },
}));

vi.mock("@utils/config", () => ({ chronosConfig: config }));

import type { Group } from "@app-types/config";
import { GET } from "../pages/api/people";

const getGroups = async (...groups: string[]): Promise<Group[]> => {
  config.people = [{ groups }];
  const response = await GET({} as Parameters<typeof GET>[0]);
  return (await response.json()).groups;
};

describe("people API group IDs", () => {
  beforeEach(() => {
    config.people = [];
  });

  it.each([
    ["punctuation", ["A", "A+"]],
    ["case", ["Ops", "ops"]],
    ["non-Latin names", ["工程", "設計"]],
  ])("gives groups differing by %s distinct, non-empty IDs", async (_, names) => {
    const groups = await getGroups(...names);

    expect(groups.map(({ name }) => name)).toEqual(names);
    expect(groups.every(({ id }) => id.length > 0)).toBe(true);
    expect(new Set(groups.map(({ id }) => id)).size).toBe(names.length);
  });

  it.each(["All", "all"])(
    "does not give a group called %s the reserved tab ID",
    async (name) => {
      const [group] = await getGroups(name);
      expect(group.name).toBe(name);
      expect(group.id).not.toBe("all");
    },
  );

  it("gives a group the same ID regardless of the other groups", async () => {
    const [alone] = await getGroups("A+");
    const reordered = await getGroups("A", "A+");
    expect(reordered.find(({ name }) => name === "A+")).toEqual(alone);
  });
});
