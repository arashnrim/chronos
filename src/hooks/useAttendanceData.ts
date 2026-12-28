import type { CalendarData, Event, LoadState } from "@app-types/data";
import { getMonthsToLoad } from "@utils/dateTime";
import { useCallback, useEffect, useRef, useState } from "react";

export const useAttendanceData = (selected: Date) => {
  const [loadCount, setLoadCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [data, setData] = useState<CalendarData | null>(null);
  const monthsKey = getMonthsToLoad(selected).join();
  // Set from a successful sign-in until the API next answers.
  const hasJustSignedIn = useRef(false);

  useEffect(() => {
    const months = monthsKey.split(",");
    if (data && months.every((month) => data.eventsByMonth[month])) {
      setState({ status: "ready" });
      return;
    }

    const controller = new AbortController();
    setState((current) =>
      current.status === "loading" ? current : { status: "loading" },
    );
    // People and groups stay on screen. Months that are no longer needed are
    // dropped, so that returning to one loads it afresh.
    setData(
      (current) =>
        current && {
          ...current,
          eventsByMonth: Object.fromEntries(
            Object.entries(current.eventsByMonth).filter(([month]) =>
              months.includes(month),
            ),
          ),
        },
    );

    const load = async () => {
      const urls = [
        "/api/people",
        ...months.map((month) => `/api/events?month=${month}`),
      ];
      const responses = await Promise.all(
        urls.map((url) =>
          fetch(url, {
            credentials: "same-origin",
            signal: controller.signal,
          }),
        ),
      );
      if (controller.signal.aborted) return;
      const cookiesBlocked = hasJustSignedIn.current;
      hasJustSignedIn.current = false;
      if (responses.some((response) => response.status === 401)) {
        setData(null);
        setState({ status: "unauthorized", cookiesBlocked });
        return;
      }
      // Only the selected date's month, which comes first, is essential. Another
      // month only fills in the rest of the week, so its days are left blank.
      const [peopleResponse, monthResponse] = responses;
      if (!peopleResponse.ok || !monthResponse.ok)
        throw new Error("Could not load attendance");
      const [peopleBody, ...eventBodies] = await Promise.all(
        responses.map((response) => (response.ok ? response.json() : null)),
      );
      const timeZone = eventBodies[0]?.timeZone;
      if (
        typeof timeZone !== "string" ||
        eventBodies.some((body) => body && body.timeZone !== timeZone)
      ) {
        throw new Error("Calendar timezone is unavailable or inconsistent");
      }
      if (!controller.signal.aborted) {
        const eventsByMonth: Record<string, Event[]> = {};
        for (const [index, month] of months.entries()) {
          const body = eventBodies[index];
          if (body) eventsByMonth[month] = body.events;
        }
        setData({
          people: peopleBody.people,
          groups: peopleBody.groups,
          eventsByMonth,
          timeZone,
        });
        setState({ status: "ready" });
      }
    };

    load().catch(() => {
      if (!controller.signal.aborted) setState({ status: "error" });
    });
    return () => controller.abort();
    // `data` is only read to skip loading months that are already on screen.
  }, [monthsKey, loadCount]);

  const retry = useCallback(() => {
    setState({ status: "loading", isRetry: true });
    setLoadCount((value) => value + 1);
  }, []);

  const loadAfterSignIn = useCallback(() => {
    hasJustSignedIn.current = true;
    setLoadCount((value) => value + 1);
  }, []);

  return { state, data, retry, loadAfterSignIn };
};
