import {
  DayCounts,
  getDayCountLabel,
  useDayCount,
} from "@components/DayCounts";
import { Calendar, CalendarDayButton } from "@components/ui/Calendar";
import { getCapacityLevelColor } from "@utils/ui";
import { cn } from "cn";
import type { DayButton } from "react-day-picker";

const AttendanceDayButton = (props: React.ComponentProps<typeof DayButton>) => {
  const count = useDayCount(props.day.date);

  return (
    <CalendarDayButton
      {...props}
      className={cn(
        "mx-auto w-full max-w-14 !gap-0",
        // An outline, as the selected day already uses a fill.
        props.modifiers.today &&
          "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-2 after:border-current",
      )}
      aria-label={getDayCountLabel(props["aria-label"] ?? "", count)}
    >
      <span className="!text-xl/6 font-semibold !opacity-100">
        {props.children}
      </span>
      <DayCounts count={count} isSelected={props.modifiers.selected} />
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
        className="rounded-lg border p-2 [--cell-size:--spacing(11)] sm:p-4 md:[--cell-size:--spacing(9)]"
        classNames={{
          root: "w-full",
          months: "relative flex w-full flex-col",
          weekdays: "flex [&>th:nth-last-child(-n+2)]:hidden",
          week: "mt-2 flex h-14 w-full [&:not(:has(td:not([data-hidden=true])))]:hidden",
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
