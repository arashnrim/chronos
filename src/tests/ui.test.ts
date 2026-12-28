import {
  getCapacityLevelColor,
  getContrastRatio,
  getReadableTextColor,
} from "@utils/ui";
import { describe, expect, it } from "vitest";

describe("contrast ratio", () => {
  it.each([
    ["#000000", "#ffffff", 21],
    ["#ffffff", "#000000", 21],
    ["#777777", "#ffffff", 4.48],
    ["#ABCDEF", "#abcdef", 1],
  ])("compares %s with %s", (first, second, expected) => {
    expect(getContrastRatio(first, second)).toBeCloseTo(expected, 2);
  });
});

describe("readable text colour", () => {
  it.each([
    ["#000080", "#ffffff"],
    ["#FFFF00", "#000000"],
  ])("puts readable text on %s", (background, expected) => {
    expect(getReadableTextColor(background)).toBe(expected);
  });

  it("reaches 4.5:1 on every colour in a sweep of the RGB cube", () => {
    const channels = Array.from({ length: 18 }, (_, index) =>
      (index * 15).toString(16).padStart(2, "0"),
    );
    const lowest = Math.min(
      ...channels.flatMap((red) =>
        channels.flatMap((green) =>
          channels.map((blue) => {
            const background = `#${red}${green}${blue}`;
            return getContrastRatio(
              getReadableTextColor(background),
              background,
            );
          }),
        ),
      ),
    );
    expect(lowest).toBeGreaterThanOrEqual(4.5);
  });
});

it("uses the same shade for a capacity count and its legend", () => {
  for (const level of ["low", "medium", "high"] as const) {
    expect(getCapacityLevelColor("text", level)?.replaceAll("text-", "")).toBe(
      getCapacityLevelColor("background", level)?.replaceAll("bg-", ""),
    );
  }
});
