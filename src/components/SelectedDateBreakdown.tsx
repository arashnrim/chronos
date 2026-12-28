import { periods, type Period } from "@app-types/data";
import { PeopleList, PeopleListSkeleton } from "@components/PeopleList";
import { Badge } from "@components/ui/Badge";
import { Skeleton } from "@components/ui/Skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@components/ui/Tabs";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { getLoadedAttendance } from "@utils/attendance";
import { filterByGroup, getCapacityLevelColor } from "@utils/ui";
import { cn } from "cn";
import { useLayoutEffect, useRef, useState } from "react";

export const SelectedDateBreakdown = ({
  selectedDate,
}: {
  selectedDate: Date;
}) => {
  const { state, data, activeTab } = useAttendanceContext();
  const people = filterByGroup(data?.people ?? [], activeTab);
  const [period, setPeriod] = useState<Period>(() =>
    new Date().getHours() < 12 ? "AM" : "PM",
  );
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
      {/* Only this summary is announced, not the whole list. The tabs already
          show the counts and the loading state. */}
      <p
        role="status"
        className={
          hasFailed || (attendance && people.length === 0)
            ? "mt-1 text-muted-foreground"
            : "sr-only"
        }
      >
        <span className="sr-only">{date}: </span>
        {attendance
          ? people.length === 0
            ? "No one's configured yet"
            : periods
                .map(
                  (period) =>
                    `${period} ${attendance[period].peopleIn.length} of ${people.length} in`,
                )
                .join(", ")
          : hasFailed
            ? "Don't know who's in yet, attendance didn't load"
            : "Checking who's in, wait ah..."}
      </p>
      <Tabs
        value={period}
        onValueChange={(value) => setPeriod(value as Period)}
        className="mt-3 gap-4"
      >
        <TabsList className="h-11! gap-1 lg:h-10!" aria-label="Time of day">
          {periods.map((period) => {
            const count = attendance?.[period].peopleIn.length;
            return (
              <TabsTrigger key={period} value={period} className="pr-3 pl-1.5">
                <Badge variant="outline" className="border-current/30 text-current">
                  {period}
                </Badge>
                {count !== undefined && people.length > 0 ? (
                  <span>
                    <span
                      className={cn(
                        "font-semibold",
                        getCapacityLevelColor("text", count, people.length),
                      )}
                    >
                      {count}
                    </span>{" "}
                    of {people.length} in
                  </span>
                ) : (
                  !attendance &&
                  !hasFailed && (
                    <Skeleton aria-hidden="true" className="h-4 w-14 bg-foreground/10" />
                  )
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
        <div
          ref={listRef}
          aria-busy={!attendance && !hasFailed}
          style={attendance ? undefined : { minHeight: heldHeight }}
        >
          {attendance ? (
            people.length > 0 &&
            periods.map((period) => (
              <TabsContent
                key={period}
                value={period}
                className="rounded-2xl text-base focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <PeopleList attendance={attendance[period]} />
              </TabsContent>
            ))
          ) : (
            !hasFailed && <PeopleListSkeleton />
          )}
        </div>
      </Tabs>
    </section>
  );
};
