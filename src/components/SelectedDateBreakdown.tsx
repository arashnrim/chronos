import { type Period } from "@app-types/data";
import { PeopleList, PeopleListLoading } from "@components/PeopleList";
import { Button } from "@components/ui/Button";
import { Tabs, TabsList, TabsTrigger } from "@components/ui/Tabs";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { getAttendanceForDate } from "@utils/attendance";
import { useState } from "react";

export const SelectedDateBreakdown = ({
  selectedDate,
  onRetry,
}: {
  selectedDate: Date;
  onRetry: () => void;
}) => {
  const { state, data, activeTab, setActiveTab } = useAttendanceContext();
  const [selectedPeriod, setSelectedPeriod] = useState<Period>(() =>
    new Date().getHours() >= 12 ? "PM" : "AM",
  );
  const attendance = data
    ? getAttendanceForDate(
        selectedDate,
        data.people,
        data.events,
        data.timeZone,
      )
    : null;
  const totalPeople = data
    ? activeTab === "all"
      ? data.people.length
      : data.people.filter((person) => person.groups.includes(activeTab.name))
          .length
    : 0;

  return (
    <section className="mt-8" aria-live="polite">
      <h2 className="text-xl font-bold">
        {selectedDate.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })}
      </h2>
      <div className="mt-4 flex items-center flex-wrap gap-4">
        <Tabs value={selectedPeriod} onValueChange={setSelectedPeriod}>
          <TabsList>
            <TabsTrigger value="AM">
              AM{" "}
              <span className="text-xs text-muted-foreground">
                (before lunch)
              </span>
            </TabsTrigger>
            <TabsTrigger value="PM">
              PM{" "}
              <span className="text-xs text-muted-foreground">
                (after lunch)
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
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
        <div
          key={selectedPeriod}
          aria-labelledby={`period-${selectedPeriod}`}
          className="mt-4 grid gap-6 lg:grid-cols-2"
        >
          <PeopleListLoading variant="in" />
          <PeopleListLoading variant="out" />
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
            <p className="mt-4 text-sm text-muted-foreground">
              No one's configured yet
            </p>
          )}
          <div
            key={selectedPeriod}
            aria-labelledby={`period-${selectedPeriod}`}
            className="mt-4 grid gap-6 lg:grid-cols-2"
          >
            <PeopleList
              variant="in"
              people={attendance[selectedPeriod].peopleIn.filter(
                (person) =>
                  activeTab === "all" || person.groups.includes(activeTab.name),
              )}
              groupTotal={totalPeople}
            />
            <PeopleList
              variant="out"
              people={attendance[selectedPeriod].peopleOut.filter(
                (person) =>
                  activeTab === "all" || person.groups.includes(activeTab.name),
              )}
              groupTotal={totalPeople}
            />
          </div>
        </>
      )}
    </section>
  );
};
