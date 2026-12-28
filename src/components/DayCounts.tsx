import { type Period, periods } from "@app-types/data";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { getLoadedAttendance } from "@utils/attendance";
import { filterByGroup, getCapacityLevelColor } from "@utils/ui";

type DayCount = { total: number; in: Record<Period, number> };

export const useDayCount = (date: Date): DayCount | null => {
  const { data, activeTab } = useAttendanceContext();
  const people = filterByGroup(data?.people ?? [], activeTab);
  const attendance = getLoadedAttendance(date, people, data);
  return attendance && people.length > 0
    ? {
        total: people.length,
        in: {
          AM: attendance.AM.peopleIn.length,
          PM: attendance.PM.peopleIn.length,
        },
      }
    : null;
};

export const getDayCountLabel = (label: string, count: DayCount | null) =>
  count
    ? [
        label,
        ...periods.map(
          (period) => `${period}: ${count.in[period]} of ${count.total} people in`,
        ),
      ].join(", ")
    : label;

// Hidden from screen readers, as the day's button carries the full label.
export const DayCounts = ({
  count,
  isSelected,
}: {
  count: DayCount | null;
  isSelected: boolean;
}) => {
  const { state } = useAttendanceContext();

  if (!count) {
    return (
      <span
        aria-hidden="true"
        className="flex h-6 items-center text-[11px] !opacity-100"
      >
        {state.status === "loading" && (
          <span className="h-2 w-4 animate-pulse rounded-sm bg-muted" />
        )}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex flex-col !text-[11px] leading-[12px] !opacity-100"
    >
      {periods.map((period) => (
        <span
          key={period}
          className={
            isSelected
              ? undefined
              : (getCapacityLevelColor(
                  "text",
                  count.in[period],
                  count.total,
                ) ?? undefined)
          }
        >
          {period} {count.in[period]}
        </span>
      ))}
    </span>
  );
};
