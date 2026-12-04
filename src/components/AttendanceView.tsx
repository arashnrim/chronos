import { AttendanceCalendar } from "@components/AttendanceCalendar";
import { AuthPopup } from "@components/AuthPopup";
import { SelectedDateBreakdown } from "@components/SelectedDateBreakdown";
import { toast } from "@components/ui/Toast";
import AttendanceContext from "@contexts/AttendanceContext";
import { useAttendanceData } from "@hooks/useAttendanceData";
import {
  getDateFromParams,
  getFirstDateOfMonth,
  isCalendarMonthInPast,
  getNextWeekday,
  parseFullDate,
  formatDate,
} from "@utils/dateTime";
import type { ActiveTab } from "@utils/ui";
import { useEffect, useState } from "react";
import type { DateInput } from "../types/data";

const AttendanceView = () => {
  const params = new URLSearchParams(window.location.search);
  const dateParam = params.get("date");
  const monthParam = params.get("month");

  const [selected, setSelected] = useState(() => {
    return (
      getDateFromParams(params.get("date"), params.get("month")) ??
      getNextWeekday(new Date())
    );
  });
  const [month, setMonth] = useState(() => new Date(selected));
  const [activeTab, setActiveTab] = useState<ActiveTab>("all");
  const { state, retry } = useAttendanceData(month);
  const [authAttempt, setAuthAttempt] = useState<number | null>(null);

  const updateSearchParam = (name: string, value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(name, value);
    window.history.replaceState(window.history.state, "", url);
  };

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

  useEffect(() => {
    if (state.status === "unauthorized") {
      setAuthAttempt(state.attempt);
    } else {
      setAuthAttempt(null);
    }
  }, [state]);

  return (
    <AttendanceContext.Provider
      value={{
        state,
        data: state.status === "ready" ? state.data : undefined,
        activeTab,
        setActiveTab,
      }}
    >
      {authAttempt !== null && (
        <AuthPopup attempt={authAttempt} onRetry={retry} />
      )}
      <AttendanceCalendar
        selected={selected}
        onSelect={(selected: Date) => {
          if (dateParam !== null) {
            updateSearchParam("date", formatDate(selected, "date"));
          }
          setSelected(selected);
        }}
        month={month}
        onMonthChange={(nextMonth) => {
          if (monthParam !== null) {
            updateSearchParam(
              "month",
              `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`,
            );
          }
          setMonth(nextMonth);
          setSelected(
            getNextWeekday(
              new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1),
            ),
          );
        }}
      />

      <SelectedDateBreakdown selectedDate={selected} onRetry={retry} />
    </AttendanceContext.Provider>
  );
};

export default AttendanceView;
