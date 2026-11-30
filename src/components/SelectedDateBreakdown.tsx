import { periods } from "@app-types/data";
import { PeopleList, PeopleListLoading } from "@components/PeopleList";
import { Button } from "@components/ui/Button";
import AttendanceContext from "@contexts/AttendanceContext";
import { getAttendance } from "@utils/attendance";
import { useContext } from "react";

export const SelectedDateBreakdown = ({
  selectedDate,
  onRetry,
}: {
  selectedDate: Date;
  onRetry: () => void;
}) => {
  const { state, data } = useContext(AttendanceContext);
  const attendance = data
    ? getAttendance(selectedDate, data.people, data.events, data.timeZone)
    : null;
  const totalPeople = data?.people.length ?? 0;

  return (
    <div className="mt-8" aria-live="polite">
      <h2 className="text-xl font-bold">
        {selectedDate.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })}
      </h2>
      {(state.status === "loading" || state.status === "unauthorized") && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          {periods.map((period) => (
            <section key={period} aria-labelledby={`period-${period}`}>
              <h3
                id={`period-${period}`}
                className="mb-3 text-lg font-semibold"
              >
                {period}{" "}
                <span className="text-sm text-muted-foreground">
                  ({period === "AM" ? "before" : "after"} noon)
                </span>
              </h3>
              <div className="flex gap-4 flex-col">
                <PeopleListLoading variant="in" />
                <PeopleListLoading variant="out" />
              </div>
            </section>
          ))}
        </div>
      )}
      {state.status === "error" && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-destructive">
            Cannot load attendance, die liao
          </p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
      {state.status === "ready" && attendance && (
        <>
          {totalPeople === 0 && (
            <p className="mt-3 text-sm text-muted-foreground">
              No one's configured yet
            </p>
          )}
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            {periods.map((period) => (
              <section key={period} aria-labelledby={`period-${period}`}>
                <h3
                  id={`period-${period}`}
                  className="mb-3 text-lg font-semibold"
                >
                  {period}{" "}
                  <span className="text-sm text-muted-foreground">
                    ({period === "AM" ? "before" : "after"} noon)
                  </span>
                </h3>
                <div className="flex gap-4 flex-col">
                  <PeopleList
                    variant="in"
                    people={attendance.periods[period].peopleIn}
                  />
                  <PeopleList
                    variant="out"
                    people={attendance.periods[period].peopleOut}
                  />
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
