import { AttendanceCalendar } from "@components/AttendanceCalendar";
import { AuthPopup } from "@components/AuthPopup";
import { SelectedDateBreakdown } from "@components/SelectedDateBreakdown";
import { toast } from "@components/ui/Toast";
import AttendanceContext from "@contexts/AttendanceContext";
import { useAttendanceData } from "@hooks/useAttendanceData";
import {
  getCalendarDateFromParams,
  getFirstDateOfMonth,
  isCalendarMonthInPast,
  nextWeekday,
  parseCalendarDate,
} from "@utils/dateTime";
import type { ActiveTab } from "@utils/ui";
import { useEffect, useState } from "react";

const AttendanceView = () => {
  const params = new URLSearchParams(window.location.search);
  const dateParam = params.get("date");
  const monthParam = params.get("month");

  const [selected, setSelected] = useState(() => {
    return (
      getCalendarDateFromParams(params.get("date"), params.get("month")) ??
      nextWeekday(new Date())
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

  const formatDateParam = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  useEffect(() => {
    const requestedDate =
      dateParam !== null
        ? parseCalendarDate(dateParam)
        : monthParam !== null
          ? getFirstDateOfMonth(monthParam)
          : null;
    const invalidParam =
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
      const period = dateParam !== null ? "date" : "month";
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
            updateSearchParam("date", formatDateParam(selected));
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
            nextWeekday(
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
