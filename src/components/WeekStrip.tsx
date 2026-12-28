import {
  DayCounts,
  getDayCountLabel,
  useDayCount,
} from "@components/DayCounts";
import { Button } from "@components/ui/Button";
import { getWeekdays, isCalendarMonthInPast } from "@utils/dateTime";
import { cn } from "cn";

const WeekStripDay = ({
  date,
  isSelected,
  onSelect,
}: {
  date: Date;
  isSelected: boolean;
  onSelect: (date: Date) => void;
}) => {
  const count = useDayCount(date);
  const isToday = date.toDateString() === new Date().toDateString();

  return (
    <Button
      variant="ghost"
      aria-label={getDayCountLabel(
        date.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        count,
      )}
      aria-pressed={isSelected}
      aria-current={isToday ? "date" : undefined}
      disabled={isCalendarMonthInPast(date)}
      onClick={() => onSelect(date)}
      className={cn(
        "relative h-auto min-w-0 flex-1 flex-col gap-0.5 rounded-2xl px-0 py-1.5",
        isSelected &&
          "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary",
        // An outline, as the selected day already uses a fill.
        isToday &&
          "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-2 after:border-current",
      )}
    >
      <span
        className={cn("text-xs font-normal", !isSelected && "text-muted-foreground")}
      >
        {date.toLocaleDateString(undefined, { weekday: "short" })}
      </span>
      <span className="text-xl/6 font-semibold">{date.getDate()}</span>
      <DayCounts count={count} isSelected={isSelected} />
    </Button>
  );
};

export const WeekStrip = ({
  selected,
  onSelect,
}: {
  selected: Date;
  onSelect: (date: Date) => void;
}) => (
  <div role="group" aria-label="Days of the week" className="flex gap-1">
    {/* Keyed by position, so that focus stays put when the week changes. */}
    {getWeekdays(selected).map((date, index) => (
      <WeekStripDay
        key={index}
        date={date}
        isSelected={date.toDateString() === selected.toDateString()}
        onSelect={onSelect}
      />
    ))}
  </div>
);
