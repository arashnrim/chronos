import type { Group } from "@app-types/config";
import type { PersonAttendance } from "@utils/attendance";
import type { Event } from "@utils/events";
import { useCallback, useEffect, useState } from "react";

export type CalendarData = {
  people: PersonAttendance[];
  groups: Group[];
  events: Event[];
  timeZone: string;
};
export type LoadState =
  | { status: "loading" }
  | { status: "unauthorized"; attempt: number }
  | { status: "error" }
  | { status: "ready"; data: CalendarData };

const monthParameter = (date: Date, offset: number) => {
  const month = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
};

export const useAttendanceData = (month: Date) => {
  const [authAttempt, setAuthAttempt] = useState(1);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const monthKey = monthParameter(month, 0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    const load = async () => {
      const urls = [
        "/api/people",
        ...[-1, 0, 1].map(
          (offset) => `/api/events?month=${monthParameter(month, offset)}`,
        ),
      ];
      const responses = await Promise.all(
        urls.map((url) =>
          fetch(url, {
            credentials: "same-origin",
            signal: controller.signal,
            headers:
              authAttempt === 1
                ? { "X-Chronos-Suppress-Auth-Challenge": "true" }
                : undefined,
          }),
        ),
      );
      if (responses.some((response) => response.status === 401)) {
        setState({ status: "unauthorized", attempt: authAttempt });
        return;
      }
      if (responses.some((response) => !response.ok))
        throw new Error("Could not load attendance");
      const [peopleResponse, ...eventResponses] = await Promise.all(
        responses.map((response) => response.json()),
      );
      const timeZone = eventResponses[0]?.timeZone;
      if (
        typeof timeZone !== "string" ||
        eventResponses.some((response) => response.timeZone !== timeZone)
      ) {
        throw new Error("Calendar timezone is unavailable or inconsistent");
      }
      if (!controller.signal.aborted) {
        setState({
          status: "ready",
          data: {
            people: peopleResponse.people,
            groups: peopleResponse.groups,
            events: eventResponses.flatMap((response) => response.events),
            timeZone,
          },
        });
      }
    };

    load().catch(() => {
      if (!controller.signal.aborted) setState({ status: "error" });
    });
    return () => controller.abort();
  }, [monthKey, authAttempt]);

  const retry = useCallback(() => setAuthAttempt((value) => value + 1), []);

  return { state, retry };
};
