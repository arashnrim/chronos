import type { LoadState } from "@app-types/data";
import { useCallback, useEffect, useRef, useState } from "react";

const getMonthKey = (date: Date) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export const useAttendanceData = (month: Date) => {
  const [loadCount, setLoadCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const monthKey = getMonthKey(month);
  // Set from a successful sign-in until the API next answers.
  const hasJustSignedIn = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setState((current) =>
      current.status === "loading" ? current : { status: "loading" },
    );

    const load = async () => {
      const urls = ["/api/people", `/api/events?month=${monthKey}`];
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
        setState({ status: "unauthorized", cookiesBlocked });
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
  }, [monthKey, loadCount]);

  const retry = useCallback(() => {
    setState({ status: "loading", isRetry: true });
    setLoadCount((value) => value + 1);
  }, []);

  const loadAfterSignIn = useCallback(() => {
    hasJustSignedIn.current = true;
    setLoadCount((value) => value + 1);
  }, []);

  return { state, retry, loadAfterSignIn };
};
