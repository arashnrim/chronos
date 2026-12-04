import type { Group } from "@app-types/config";

export type CapacityLevel = "low" | "medium" | "high";

export type ActiveTab = "all" | Group;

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
  medium: "text-orange-500 dark:text-orange-300",
  high: "text-green-700 dark:text-green-500",
};

export const backgroundCapacityLevelColors = {
  low: "bg-red-700 dark:bg-red-400",
  medium: "bg-orange-500 dark:bg-orange-300",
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

export const getPeopleLabel = (count: number) =>
  count === 1 ? "person" : "people";
