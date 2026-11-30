export type Period = "AM" | "PM";

export const periods = ["AM", "PM"] as const satisfies readonly Period[];
