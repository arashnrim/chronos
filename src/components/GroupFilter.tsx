import { Tabs, TabsList, TabsTrigger } from "@components/ui/Tabs";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { IconChevronDown } from "@tabler/icons-react";

// One row of pills where there is room, and a native dropdown everywhere else,
// so that long group names never push people off the first screen.
export const GroupFilter = () => {
  const { data, activeTab, setActiveTab } = useAttendanceContext();
  const groups = data?.groups ?? [];
  const value = activeTab === "all" ? "all" : activeTab.id;
  const selectGroup = (id: string) =>
    setActiveTab(groups.find((group) => group.id === id) ?? "all");

  return (
    <>
      <div className="relative min-w-0 flex-1 sm:max-w-xs lg:hidden">
        <select
          aria-label="Group"
          value={value}
          onChange={(event) => selectGroup(event.target.value)}
          className="h-11 w-full cursor-pointer appearance-none truncate rounded-4xl border bg-background pr-10 pl-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <option value="all">All groups</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
        <IconChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      <Tabs
        className="min-w-0 max-lg:hidden"
        value={value}
        onValueChange={selectGroup}
      >
        <TabsList
          aria-label="Group"
          className="h-auto! max-w-full flex-wrap justify-start rounded-2xl"
        >
          <TabsTrigger value="all" className="h-7 flex-none">
            All
          </TabsTrigger>
          {groups.map((group) => (
            <TabsTrigger
              key={group.id}
              value={group.id}
              className="h-auto min-h-7 max-w-full flex-none wrap-anywhere whitespace-normal"
            >
              {group.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </>
  );
};
