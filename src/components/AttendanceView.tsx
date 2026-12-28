import { AttendanceCalendar } from "@components/AttendanceCalendar";
import { AuthPopup } from "@components/AuthPopup";
import { LoadErrorNotice } from "@components/LoadErrorNotice";
import { SelectedDateBreakdown } from "@components/SelectedDateBreakdown";
import { Button } from "@components/ui/Button";
import { toast } from "@components/ui/Toast";
import AttendanceContext from "@contexts/AttendanceContext";
import { useAttendanceData } from "@hooks/useAttendanceData";
import {
  formatDate,
  getDateFromParams,
  getDefaultDateForMonth,
  getFirstDateOfMonth,
  getNextWeekday,
  isCalendarMonthInPast,
  parseFullDate,
} from "@utils/dateTime";
import type { ActiveTab } from "@utils/ui";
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
  const [month, setMonth] = useState(() => new Date(selected));
  const [activeTab, setActiveTab] = useState<ActiveTab>("all");
  const { state, retry, loadAfterSignIn } = useAttendanceData(month);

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
    setMonth(date);
  };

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
      value={{
        state,
        data: state.status === "ready" ? state.data : undefined,
        activeTab,
        setActiveTab,
      }}
    >
      {state.status === "unauthorized" && (
        <AuthPopup
          cookiesBlocked={state.cookiesBlocked}
          onSignedIn={loadAfterSignIn}
        />
      )}
      <div className="mb-3 flex min-h-8 items-center justify-end gap-3">
        {(state.status === "error" || isRetrying) && (
          <LoadErrorNotice isRetrying={isRetrying} onRetry={retry} />
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => selectDate(getNextWeekday(new Date()))}
        >
          Today
        </Button>
      </div>
      <AttendanceCalendar
        selected={selected}
        onSelect={selectDate}
        month={month}
        onMonthChange={(nextMonth) =>
          selectDate(getDefaultDateForMonth(nextMonth))
        }
      />

      <SelectedDateBreakdown selectedDate={selected} />
    </AttendanceContext.Provider>
  );
};

export default AttendanceView;
