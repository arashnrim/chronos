import { type Period, periods } from "@app-types/data";
import { Calendar, CalendarDayButton } from "@components/ui/Calendar";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { getAttendanceForDate } from "@utils/attendance";
import {
  getCapacityLevel,
  getCapacityLevelColor,
  type CapacityLevel,
} from "@utils/ui";
import { cn } from "cn";
import type { DayButton } from "react-day-picker";

const AttendanceDayButton = (props: React.ComponentProps<typeof DayButton>) => {
  const { state, data, activeTab } = useAttendanceContext();
  const people =
    data?.people.filter(
      (person) => activeTab === "all" || person.groups.includes(activeTab.name),
    ) ?? [];

  const attendance =
    data &&
    getAttendanceForDate(props.day.date, people, data.events, data.timeZone);
  const capacityLevels: Record<Period, CapacityLevel | null> | undefined =
    attendance && {
      AM: getCapacityLevel(attendance.AM.peopleIn.length, people.length),
      PM: getCapacityLevel(attendance.PM.peopleIn.length, people.length),
    };
  const label = props["aria-label"];

  return (
    <CalendarDayButton
      {...props}
      className={cn(
        "mx-auto w-full max-w-14 !gap-0 sm:max-w-18",
        // An outline, as the selected day already uses a fill.
        props.modifiers.today &&
          "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-2 after:border-current",
      )}
      aria-label={
        data && attendance && people.length > 0
          ? `${label}, AM: ${attendance.AM.peopleIn.length} of ${people.length} people in, PM: ${attendance.PM.peopleIn.length} of ${people.length} people in`
          : label
      }
    >
      <span className="!text-xl/6 font-semibold !opacity-100">
        {props.children}
      </span>
      {capacityLevels && attendance && data && people.length > 0 && (
        <span
          aria-hidden="true"
          className="flex flex-col !text-[11px] leading-[12px] !opacity-100"
        >
          {periods.map((period) => (
            <span
              key={period}
              className={
                props.modifiers.selected
                  ? "text-primary-muted"
                  : (capacityLevels[period] &&
                      getCapacityLevelColor("text", capacityLevels[period])) ||
                    "text-muted-foreground"
              }
            >
              {period} {attendance[period].peopleIn.length}
            </span>
          ))}
        </span>
      )}
      {!capacityLevels && state.status === "loading" && (
        <span
          aria-hidden="true"
          className="h-2 w-4 animate-pulse rounded-sm bg-muted"
        />
      )}
    </CalendarDayButton>
  );
};

export const AttendanceCalendar = ({
  selected,
  month,
  onSelect,
  onMonthChange,
}: {
  selected: Date;
  month: Date;
  onSelect: (date: Date) => void;
  onMonthChange: (date: Date) => void;
}) => {
  return (
    <>
      <Calendar
        mode="single"
        required
        selected={selected}
        onSelect={onSelect}
        month={month}
        onMonthChange={onMonthChange}
        startMonth={new Date()}
        fixedWeeks
        showOutsideDays={false}
        weekStartsOn={1}
        hidden={{ dayOfWeek: [0, 6] }}
        modifiers={{ weekend: { dayOfWeek: [0, 6] } }}
        modifiersClassNames={{ weekend: "hidden" }}
        components={{ DayButton: AttendanceDayButton }}
        className="max-h-[640px] rounded-lg border p-4 sm:p-6"
        classNames={{
          root: "w-full",
          months: "relative flex w-full flex-col",
          weekdays: "flex [&>th:nth-last-child(-n+2)]:hidden",
          week: "mt-2 flex h-14 w-full sm:h-18 [&:not(:has(td:not([data-hidden=true])))]:hidden",
          day: "group/day relative h-full w-full p-0 text-center select-none",
          today: "bg-none",
        }}
      />

      <div
        className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"
        aria-label="Capacity legend"
      >
        <span>Capacity is</span>
        <span className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${getCapacityLevelColor("background", "low")}`}
          />
          below 50%
        </span>
        <span className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${getCapacityLevelColor("background", "medium")}`}
          />
          between 50 and 75%
        </span>
        <span className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${getCapacityLevelColor("background", "high")}`}
          />
          more than 75%
        </span>
      </div>
    </>
  );
};
