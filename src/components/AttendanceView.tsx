import { AttendanceCalendar } from "@components/AttendanceCalendar";
import { AuthPopup } from "@components/AuthPopup";
import { GroupFilter } from "@components/GroupFilter";
import { LoadErrorNotice } from "@components/LoadErrorNotice";
import { SelectedDateBreakdown } from "@components/SelectedDateBreakdown";
import { Button } from "@components/ui/Button";
import { toast } from "@components/ui/Toast";
import { WeekStrip } from "@components/WeekStrip";
import AttendanceContext from "@contexts/AttendanceContext";
import { useAttendanceData } from "@hooks/useAttendanceData";
import {
  formatDate,
  getDateFromParams,
  getDateInAdjacentWeek,
  getDefaultDateForMonth,
  getFirstDateOfMonth,
  getNextWeekday,
  isCalendarMonthInPast,
  parseFullDate,
} from "@utils/dateTime";
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import type { ActiveTab } from "@utils/ui";
import { cn } from "cn";
import { useEffect, useState } from "react";
import type { DateInput } from "../types/data";

const AttendanceView = () => {
  const params = new URLSearchParams(window.location.search);
  const dateParam = params.get("date");
  const monthParam = params.get("month");

  const [selected, setSelected] = useState(() => {
    const requestedDate = getDateFromParams(dateParam, monthParam);
    if (!requestedDate) return getNextWeekday(new Date());
    return dateParam === null
      ? getDefaultDateForMonth(requestedDate)
      : requestedDate;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>("all");
  const [isMonthShown, setIsMonthShown] = useState(false);
  const { state, data, retry, loadAfterSignIn } = useAttendanceData(selected);

  const updateSearchParam = (name: string, value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(name, value);
    window.history.replaceState(window.history.state, "", url);
  };

  // Only parameters already in the URL are kept up to date.
  const selectDate = (date: Date) => {
    if (dateParam !== null) {
      updateSearchParam("date", formatDate(date, "date"));
    }
    if (monthParam !== null) {
      updateSearchParam("month", formatDate(date, "month"));
    }
    setSelected(date);
  };

  const previousWeek = getDateInAdjacentWeek(selected, -1);
  const nextWeek = getDateInAdjacentWeek(selected, 1);
  const isRetrying = state.status === "loading" && state.isRetry === true;

  useEffect(() => {
    const requestedDate =
      dateParam !== null
        ? parseFullDate(dateParam)
        : monthParam !== null
          ? getFirstDateOfMonth(monthParam)
          : null;
    const invalidParam: boolean | DateInput =
      dateParam !== null
        ? requestedDate === null && "date"
        : monthParam !== null && requestedDate === null && "month";

    if (invalidParam) {
      toast.add({
        title: "Err something's not right",
        description: `The ${invalidParam} you gave in the URL doesn't look right; showing you today or the next weekday instead.`,
        type: "error",
      });
      return;
    }
    if (requestedDate && isCalendarMonthInPast(requestedDate)) {
      const period: DateInput = dateParam !== null ? "date" : "month";
      toast.add({
        title: "Err something's not right",
        description: `The ${period} you gave in the URL is in a previous month; showing you today or the next weekday instead.`,
        type: "error",
      });
    }
  }, []);

  return (
    <AttendanceContext.Provider
      value={{ state, data, activeTab, setActiveTab }}
    >
      {state.status === "unauthorized" && (
        <AuthPopup
          cookiesBlocked={state.cookiesBlocked}
          onSignedIn={loadAfterSignIn}
        />
      )}
      {(state.status === "error" || isRetrying) && (
        <LoadErrorNotice isRetrying={isRetrying} onRetry={retry} />
      )}
      <div className="mb-3 flex items-start justify-between gap-3 md:mb-6">
        <GroupFilter />
        <Button
          variant="outline"
          className="h-11 px-4 lg:h-9"
          onClick={() => selectDate(getNextWeekday(new Date()))}
        >
          Today
        </Button>
      </div>
      <div className="grid gap-6 md:grid-cols-[19rem_minmax(0,1fr)] lg:grid-cols-[23rem_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0 self-start md:sticky md:top-6">
          <div className="mb-1 flex items-center justify-between md:hidden">
            <Button
              variant="ghost"
              className="-ml-3 h-11"
              onClick={() => setIsMonthShown((isShown) => !isShown)}
            >
              {isMonthShown ? "Show week" : "Show month"}
              <IconChevronDown
                aria-hidden="true"
                className={cn(isMonthShown && "rotate-180")}
              />
            </Button>
            {!isMonthShown && (
              <div className="flex">
                <Button
                  variant="ghost"
                  className="size-11"
                  aria-label="Previous week"
                  disabled={!previousWeek}
                  focusableWhenDisabled
                  onClick={() => previousWeek && selectDate(previousWeek)}
                >
                  <IconChevronLeft aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  className="size-11"
                  aria-label="Next week"
                  disabled={!nextWeek}
                  focusableWhenDisabled
                  onClick={() => nextWeek && selectDate(nextWeek)}
                >
                  <IconChevronRight aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
          {!isMonthShown && (
            <div className="md:hidden">
              <WeekStrip selected={selected} onSelect={selectDate} />
            </div>
          )}
          <div className={cn(!isMonthShown && "max-md:hidden")}>
            <AttendanceCalendar
              selected={selected}
              onSelect={selectDate}
              month={selected}
              onMonthChange={(nextMonth) =>
                selectDate(getDefaultDateForMonth(nextMonth))
              }
            />
          </div>
        </div>
        <SelectedDateBreakdown selectedDate={selected} />
      </div>
    </AttendanceContext.Provider>
  );
};

export default AttendanceView;
