import type { Person } from "@app-types/config";
import { Skeleton } from "@components/ui/Skeleton";
import {
  IconUserCheck,
  IconUserX,
  type Icon,
} from "@tabler/icons-react";
import {
  formatReason,
  type AbsenceReason,
  type PeriodAttendance,
} from "@utils/attendance";
import { getCapacityLevelColor, getReadableTextColor } from "@utils/ui";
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
        : "grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]",
    )}
  >
    {children}
  </ul>
);

const PeopleSection = ({
  title,
  count,
  countClassName = "text-muted-foreground",
  icon: SectionIcon,
  hasDetails,
  children,
}: {
  title: string;
  // Left out while loading, which shows a placeholder instead.
  count?: number;
  countClassName?: string;
  icon: Icon;
  hasDetails?: boolean;
  children: ReactNode;
}) => {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="relative overflow-hidden rounded-2xl border bg-card p-4 sm:p-5"
    >
      <SectionIcon
        aria-hidden="true"
        className="pointer-events-none absolute -top-6 -right-4 size-36 -rotate-10 opacity-5"
        stroke={2}
      />
      {/* Positioned, so that the text stays above the icon. */}
      <div className="relative">
        <h3
          id={id}
          className="mb-4 flex items-baseline gap-2 text-lg font-semibold"
        >
          {title}{" "}
          {count === undefined ? (
            <Skeleton className="h-5 w-6 self-center bg-foreground/10" />
          ) : (
            <span className={countClassName}>{count}</span>
          )}
        </h3>
        <PeopleGrid hasDetails={hasDetails}>{children}</PeopleGrid>
      </div>
    </section>
  );
};

const Reason = ({ reason }: { reason: AbsenceReason }) => (
  <p className="text-sm wrap-anywhere text-muted-foreground">
    {formatReason(reason)}
  </p>
);

export const PeopleList = ({
  attendance: { peopleIn, peopleOut },
}: {
  attendance: PeriodAttendance;
}) => (
  <div className="space-y-4">
    {peopleIn.length > 0 ? (
      <PeopleSection
        title="In"
        count={peopleIn.length}
        countClassName={
          getCapacityLevelColor(
            "text",
            peopleIn.length,
            peopleIn.length + peopleOut.length,
          ) ?? undefined
        }
        icon={IconUserCheck}
      >
        {peopleIn.map((person) => (
          <PersonRow key={person.name} person={person} />
        ))}
      </PeopleSection>
    ) : (
      <p>Weird leh, no one's in</p>
    )}
    {peopleOut.length > 0 ? (
      <PeopleSection
        title="Out"
        count={peopleOut.length}
        icon={IconUserX}
        hasDetails
      >
        {peopleOut.map((person) => (
          <PersonRow key={person.name} person={person}>
            {person.reason && <Reason reason={person.reason} />}
          </PersonRow>
        ))}
      </PeopleSection>
    ) : (
      <p className="text-muted-foreground">Everyone in liao</p>
    )}
  </div>
);

// Varied, so that the placeholders read as names rather than a block.
const skeletonNameWidths = ["w-20", "w-24", "w-16"];

const SkeletonRows = ({
  count,
  hasDetails = false,
}: {
  count: number;
  hasDetails?: boolean;
}) =>
  Array.from({ length: count }, (_, index) => (
    <li key={index} className={cn("flex gap-2.5", hasDetails && "h-10.5")}>
      <Skeleton className="size-8 shrink-0 rounded-full bg-foreground/10" />
      <div className="flex flex-col justify-center gap-1.5">
        <Skeleton
          className={cn(
            "h-4 bg-foreground/10",
            skeletonNameWidths[index % skeletonNameWidths.length],
          )}
        />
        {hasDetails && <Skeleton className="h-3.5 w-28 bg-foreground/10" />}
      </div>
    </li>
  ));

// Hidden from screen readers, as the day's status already says it is loading.
export const PeopleListSkeleton = () => (
  <div aria-hidden="true" className="space-y-4">
    <PeopleSection title="In" icon={IconUserCheck}>
      <SkeletonRows count={6} />
    </PeopleSection>
    <PeopleSection title="Out" icon={IconUserX} hasDetails>
      <SkeletonRows count={2} hasDetails />
    </PeopleSection>
  </div>
);
