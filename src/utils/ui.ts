import type { Group, Person } from "@app-types/config";

export type CapacityLevel = "low" | "medium" | "high";

export type ActiveTab = "all" | Group;

export const filterByGroup = (
  people: readonly Person[],
  activeTab: ActiveTab,
): Person[] =>
  people.filter(
    (person) => activeTab === "all" || person.groups.includes(activeTab.name),
  );

export const getCapacityLevel = (
  count: number,
  total: number,
): CapacityLevel | null => {
  if (total === 0) return null;
  const capacity = count / total;
  if (capacity < 0.5) return "low";
  if (capacity <= 0.75) return "medium";
  return "high";
};

export const textCapacityLevelColors = {
  low: "text-red-700 dark:text-red-400",
  medium: "text-amber-700 dark:text-orange-300",
  high: "text-green-700 dark:text-green-500",
};

export const backgroundCapacityLevelColors = {
  low: "bg-red-700 dark:bg-red-400",
  medium: "bg-amber-700 dark:bg-orange-300",
  high: "bg-green-700 dark:bg-green-500",
};

type GetCapacityLevelColorInput = {
  (forUse: "text" | "background", count: number, total: number): string | null;
  (forUse: "text" | "background", level: CapacityLevel): string | null;
};

export const getCapacityLevelColor: GetCapacityLevelColorInput = (
  forUse: "text" | "background",
  countOrLevel: number | CapacityLevel,
  total?: number,
) => {
  if (typeof countOrLevel === "number" && total) {
    const capacityLevel = getCapacityLevel(countOrLevel, total);
    if (forUse === "text") {
      return capacityLevel ? textCapacityLevelColors[capacityLevel] : null;
    } else {
      return capacityLevel
        ? backgroundCapacityLevelColors[capacityLevel]
        : null;
    }
  } else if (typeof countOrLevel === "string") {
    if (forUse === "text") {
      return textCapacityLevelColors[countOrLevel];
    } else {
      return backgroundCapacityLevelColors[countOrLevel];
    }
  } else {
    return null;
  }
};

// WCAG relative luminance of a #rrggbb colour.
const getLuminance = (color: string) => {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

export const getContrastRatio = (first: string, second: string) => {
  const luminances = [getLuminance(first), getLuminance(second)];
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
};

// Pure black or white always reaches at least 4.58:1 on any background. Softer
// shades would not.
export const getReadableTextColor = (background: string) =>
  getContrastRatio("#ffffff", background) >
  getContrastRatio("#000000", background)
    ? "#ffffff"
    : "#000000";
