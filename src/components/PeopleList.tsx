import type { Person } from "@app-types/config";
import { periods } from "@app-types/data";
import { Badge } from "@components/ui/Badge";
import {
  formatAllDayReason,
  formatReason,
  type DayBreakdown,
} from "@utils/attendance";
import { getReadableTextColor } from "@utils/ui";
import { cn } from "cn";
import { useId, type ReactNode } from "react";

const PersonRow = ({
  person,
  children,
}: {
  person: Person;
  children?: ReactNode;
}) => (
  <li className="flex min-w-0 gap-2.5">
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold"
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
    {/* Without details below it, the name lines up with the initials. */}
    <div className={cn("min-w-0", !children && "pt-1")}>
      <p className="leading-snug font-medium wrap-anywhere">{person.name}</p>
      {children}
    </div>
  </li>
);

// Fits as many columns as the width allows, so long lists stay short. Entries
// with details need wider columns to keep reasons readable.
const PeopleGrid = ({
  hasDetails = false,
  children,
}: {
  hasDetails?: boolean;
  children: ReactNode;
}) => (
  <ul
    className={cn(
      "grid gap-x-4 gap-y-3",
      hasDetails
        ? "grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))]"
        : "grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]",
    )}
  >
    {children}
  </ul>
);

const PeopleSection = ({
  title,
  count,
  hasDetails,
  children,
}: {
  title: string;
  count: number;
  hasDetails?: boolean;
  children: ReactNode;
}) => {
  const id = useId();

  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="mb-3 font-semibold">
        {title}{" "}
        <span className="font-normal text-muted-foreground">{count}</span>
      </h3>
      <PeopleGrid hasDetails={hasDetails}>{children}</PeopleGrid>
    </section>
  );
};

export const PeopleList = ({ breakdown }: { breakdown: DayBreakdown }) => {
  const { inAllDay, halfDay, outAllDay } = breakdown;

  return (
    <div className="space-y-7">
      {inAllDay.length === 0 && halfDay.length === 0 && (
        <p>Weird leh, no one's in</p>
      )}
      {inAllDay.length > 0 && (
        <PeopleSection title="In all day" count={inAllDay.length}>
          {inAllDay.map((person) => (
            <PersonRow key={person.name} person={person} />
          ))}
        </PeopleSection>
      )}
      {halfDay.length > 0 && (
        <PeopleSection
          title="In for half the day"
          count={halfDay.length}
          hasDetails
        >
          {halfDay.map((person) => (
            <PersonRow key={person.name} person={person}>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                {periods.map((period) => (
                  <Badge
                    key={period}
                    variant={period === person.periodOut ? "outline" : "secondary"}
                    className={
                      period === person.periodOut
                        ? "text-muted-foreground"
                        : undefined
                    }
                  >
                    {period} {period === person.periodOut ? "out" : "in"}
                  </Badge>
                ))}
                <span className="text-sm wrap-anywhere text-muted-foreground">
                  {formatReason(person.reason)}
                </span>
              </p>
            </PersonRow>
          ))}
        </PeopleSection>
      )}
      {outAllDay.length > 0 ? (
        <PeopleSection title="Out all day" count={outAllDay.length} hasDetails>
          {outAllDay.map((person) => (
            <PersonRow key={person.name} person={person}>
              <p className="text-sm wrap-anywhere text-muted-foreground">
                {formatAllDayReason(person.reasons)}
              </p>
            </PersonRow>
          ))}
        </PeopleSection>
      ) : (
        halfDay.length === 0 && (
          <p className="text-muted-foreground">Everyone in liao</p>
        )
      )}
    </div>
  );
};

// Names only, for when it is not yet known who is in.
export const PendingPeopleList = ({ people }: { people: Person[] }) => (
  <div className="text-muted-foreground">
    <PeopleGrid>
      {people.map((person) => (
        <PersonRow key={person.name} person={person} />
      ))}
    </PeopleGrid>
  </div>
);
