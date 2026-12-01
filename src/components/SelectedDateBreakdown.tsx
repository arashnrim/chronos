import { periods } from "@app-types/data";
import { PeopleList, PeopleListLoading } from "@components/PeopleList";
import { Button } from "@components/ui/Button";
import { Tabs, TabsList, TabsTrigger } from "@components/ui/Tabs";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { getAttendance } from "@utils/attendance";

export const SelectedDateBreakdown = ({
  selectedDate,
  onRetry,
}: {
  selectedDate: Date;
  onRetry: () => void;
}) => {
  const { state, data, activeTab, setActiveTab } = useAttendanceContext();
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
      <div className="mt-4">
        <Tabs
          value={activeTab === "all" ? "all" : activeTab.id}
          onValueChange={(value) => {
            if (value === "all") {
              setActiveTab("all");
              return;
            }
            const group = data?.groups.find(({ id }) => id === value);
            if (group) setActiveTab(group);
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            {data?.groups.map((group) => (
              <TabsTrigger key={group.id} value={group.id}>
                {group.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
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
                  ({period === "AM" ? "before" : "after"} lunch)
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
                    ({period === "AM" ? "before" : "after"} lunch)
                  </span>
                </h3>
                <div className="flex gap-4 flex-col">
                  <PeopleList
                    variant="in"
                    people={attendance.periods[period].peopleIn.filter(
                      (person) =>
                        activeTab === "all" ||
                        person.groups.includes(activeTab.name),
                    )}
                  />
                  <PeopleList
                    variant="out"
                    people={attendance.periods[period].peopleOut.filter(
                      (person) =>
                        activeTab === "all" ||
                        person.groups.includes(activeTab.name),
                    )}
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
