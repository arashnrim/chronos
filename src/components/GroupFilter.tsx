import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@components/ui/Select";
import { Tabs, TabsList, TabsTrigger } from "@components/ui/Tabs";
import { useAttendanceContext } from "@contexts/AttendanceContext";

// One row of pills where there is room, and a dropdown everywhere else,
// so that long group names never push people off the first screen.
export const GroupFilter = () => {
  const { data, activeTab, setActiveTab } = useAttendanceContext();
  const groups = data?.groups ?? [];
  const value = activeTab === "all" ? "all" : activeTab.id;
  const options = [
    { value: "all", label: "All groups" },
    ...groups.map(({ id, name }) => ({ value: id, label: name })),
  ];
  const selectGroup = (id: string | null) =>
    setActiveTab(groups.find((group) => group.id === id) ?? "all");

  return (
    <>
      <Select items={options} value={value} onValueChange={selectGroup}>
        <SelectTrigger
          aria-label="Group"
          className="min-w-0 flex-1 border-border bg-background px-4 text-base data-[size=default]:h-11 *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate sm:max-w-xs lg:hidden"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="lg:hidden">
          <SelectGroup>
            {options.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className="min-h-11 text-base *:whitespace-normal"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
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
