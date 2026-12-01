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

export const capacityLevelColors = {
  low: "text-red-700 dark:text-red-400",
  medium: "text-orange-800 dark:text-orange-400",
  high: "text-green-700 dark:text-green-400",
};

type GetCapacityLevelColorInput = {
  (count: number, total: number): string | null;
  (level: CapacityLevel): string | null;
};

export const getCapacityLevelColor: GetCapacityLevelColorInput = (
  countOrLevel: number | CapacityLevel,
  total?: number,
) => {
  if (typeof countOrLevel === "number" && total) {
    const capacityLevel = getCapacityLevel(countOrLevel, total);
    return capacityLevel ? capacityLevelColors[capacityLevel] : null;
  } else if (typeof countOrLevel === "string") {
    return capacityLevelColors[countOrLevel];
  } else {
    return null;
  }
};
