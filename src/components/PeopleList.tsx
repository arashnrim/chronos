import { Badge } from "@components/ui/Badge";
import { Spinner } from "@components/ui/Spinner";
import { useAttendanceContext } from "@contexts/AttendanceContext";
import { IconUserCheck, IconUserX } from "@tabler/icons-react";
import { type PersonAttendance } from "@utils/attendance";
import {
  getCapacityLevelColor,
  getPeopleLabel,
  getReadableTextColor,
} from "@utils/ui";
import { type ReactNode } from "react";

type ListVariant = "in" | "out";

const titles: Record<ListVariant, string> = {
  in: "People in",
  out: "People out",
};

const PeopleListShell = ({
  variant,
  loading = false,
  headerContent,
  children,
}: {
  variant: ListVariant;
  loading?: boolean;
  headerContent?: ReactNode;
  children: ReactNode;
}) => {
  const title = titles[variant];

  return (
    <section
      className="min-w-0 rounded-lg border bg-card p-5 relative overflow-hidden h-fit"
      aria-label={loading ? `${title} loading` : title}
      aria-busy={loading || undefined}
    >
      {variant === "in" ? (
        <IconUserCheck
          className="absolute rotate-350 -right-0 -top-10 opacity-5 dark:opacity-2.5 z-0 w-3/5 h-auto"
          stroke={2}
        />
      ) : (
        <IconUserX
          className="absolute rotate-350 -right-0 -top-10 opacity-5 dark:opacity-2.5 z-0 w-3/5 h-auto"
          stroke={2}
        />
      )}
      <div className="flex items-center justify-between gap-4 border-b pb-4 z-10">
        <h2 className="text-lg font-semibold">{title}</h2>
        {headerContent}
      </div>
      {children}
    </section>
  );
};

export const PeopleList = ({
  variant,
  people,
  groupTotal,
}: {
  variant: ListVariant;
  people: PersonAttendance[];
  groupTotal: number;
}) => {
  const { data } = useAttendanceContext();
  const totalPeople = people.length;

  return (
    <PeopleListShell
      variant={variant}
      headerContent={
        <span className="text-muted-foreground">
          <span
            className={`font-semibold ${(variant === "in" && getCapacityLevelColor("text", people.length, groupTotal)) || "text-foreground"}`}
          >
            {people.length}
          </span>{" "}
          {totalPeople
            ? `of ${groupTotal} ${getPeopleLabel(totalPeople)}`
            : getPeopleLabel(people.length)}{" "}
        </span>
      }
    >
      {people.length === 0 ? (
        <p className="py-5 text-center text-muted-foreground z-10">
          {variant === "in" ? "Weird leh, no one's in" : "Everyone in liao"}
        </p>
      ) : (
        <ul className="divide-y z-10">
          {people.map((person) => (
            <li key={person.name} className="flex items-center gap-3 py-3">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold"
                style={{
                  backgroundColor: person.color,
                  color: getReadableTextColor(person.color),
                }}
              >
                {person.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere">{person.name}</p>
                {person.groups.length > 0 && (
                  <div className="my-1 flex flex-wrap gap-1">
                    {person.groups.map((group, index) => (
                      <Badge
                        key={`${index}-${group}`}
                        variant="outline"
                        className="h-auto max-w-full shrink text-xs wrap-anywhere whitespace-normal"
                      >
                        {group}
                      </Badge>
                    ))}
                  </div>
                )}
                {variant === "out" && person.reason && (
                  <p className="text-xs wrap-anywhere text-muted-foreground">
                    {person.reason.type?.label ?? "Reason unavailable"}
                    {person.reason.type?.showSubject &&
                      person.reason.subject &&
                      ` (${person.reason.subject})`}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </PeopleListShell>
  );
};

export const PeopleListLoading = ({ variant }: { variant: ListVariant }) => {
  const title = titles[variant];

  return (
    <PeopleListShell variant={variant} loading>
      <div className="flex min-h-24 items-center justify-center">
        <Spinner aria-label={`Loading ${title.toLowerCase()}`} />
      </div>
    </PeopleListShell>
  );
};
