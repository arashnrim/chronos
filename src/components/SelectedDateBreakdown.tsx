import { periods } from "@app-types/data";
import { PeopleList, PendingPeopleList } from "@components/PeopleList";
import { Skeleton } from "@components/ui/Skeleton";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { getDayBreakdown, getLoadedAttendance } from "@utils/attendance";
import { filterByGroup, getCapacityLevelColor } from "@utils/ui";
import { useLayoutEffect, useRef, useState } from "react";

export const SelectedDateBreakdown = ({
  selectedDate,
}: {
  selectedDate: Date;
}) => {
  const { state, data, activeTab } = useAttendanceContext();
  const people = filterByGroup(data?.people ?? [], activeTab);
  const attendance = getLoadedAttendance(selectedDate, people, data);
  const hasFailed =
    state.status === "error" ||
    (state.status === "loading" && state.isRetry === true);

  // Holds the last known height until the new day is ready, so that a shorter
  // page does not move the scroll position.
  const listRef = useRef<HTMLDivElement>(null);
  const [heldHeight, setHeldHeight] = useState(0);
  useLayoutEffect(() => {
    if (attendance && listRef.current) {
      setHeldHeight(listRef.current.offsetHeight);
    }
  });

  const date = selectedDate.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year:
      selectedDate.getFullYear() === new Date().getFullYear()
        ? undefined
        : "numeric",
  });

  return (
    <section className="min-w-0" aria-labelledby="selected-date">
      <h2 id="selected-date" className="text-2xl font-bold">
        {date}
      </h2>
      {/* Only this summary is announced, not the whole list. */}
      <p role="status" className="mt-1 text-muted-foreground">
        <span className="sr-only">{date}: </span>
        {attendance
          ? people.length === 0
            ? "No one's configured yet"
            : periods.map((period, index) => {
                const count = attendance[period].peopleIn.length;
                return (
                  <span key={period}>
                    {index > 0 && ", "}
                    {period}{" "}
                    <span
                      className={`font-semibold ${getCapacityLevelColor("text", count, people.length)}`}
                    >
                      {count}
                    </span>{" "}
                    of {people.length} in
                  </span>
                );
              })
          : hasFailed
            ? "Don't know who's in yet, attendance didn't load"
            : "Checking who's in, wait ah..."}
      </p>
      <div
        ref={listRef}
        aria-busy={!attendance && !hasFailed}
        className="mt-6"
        style={attendance ? undefined : { minHeight: heldHeight }}
      >
        {attendance ? (
          people.length > 0 && (
            <PeopleList breakdown={getDayBreakdown(people, attendance)} />
          )
        ) : hasFailed ? null : people.length > 0 ? (
          <PendingPeopleList people={people} />
        ) : (
          <div aria-hidden="true" className="space-y-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-8 max-w-56" />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
