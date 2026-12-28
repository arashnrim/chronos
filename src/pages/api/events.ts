export const prerender = false;

import { dateInputs, type DateInput } from "@app-types/data";
import { chronosConfig } from "@utils/config";
import {
  getCalendarPeriodBounds,
  getFirstDateOfMonth,
  isCalendarMonthInPast,
  parseFullDate,
} from "@utils/dateTime";
import { normalizeEvents } from "@utils/events";
import type { APIRoute } from "astro";
import {
  CALENDAR_ID,
  GOOGLE_CLIENT_EMAIL,
  GOOGLE_PRIVATE_KEY,
} from "astro:env/server";
import { google, type calendar_v3 } from "googleapis";

const badRequest = (error: string) =>
  new Response(JSON.stringify({ error }), {
    status: 400,
    headers: { "Content-Type": "application/json" },
  });

export const GET = (async ({ request }) => {
  const searchParams = new URL(request.url).searchParams;
  const allowedParams: readonly string[] = dateInputs;
  const unsupportedParam = [...searchParams.keys()].find(
    (name) => !allowedParams.includes(name),
  );
  if (unsupportedParam) {
    return badRequest(`Unsupported query parameter: ${unsupportedParam}`);
  }

  const dates = searchParams.getAll("date");
  const months = searchParams.getAll("month");
  if (dates.length > 1 || months.length > 1) {
    return badRequest("date and month may only be provided once");
  }
  if (dates.length > 0 && months.length > 0) {
    return badRequest("date and month cannot be used together");
  }

  const period: DateInput | null =
    dates.length > 0 ? "date" : months.length > 0 ? "month" : null;
  const periodValue =
    period === "date" ? dates[0] : period === "month" ? months[0] : null;

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: GOOGLE_CLIENT_EMAIL,
      private_key: GOOGLE_PRIVATE_KEY,
    },
    scopes: ["https://www.googleapis.com/auth/calendar.readonly"],
  });
  const calendar = google.calendar({ version: "v3", auth });
  let bounds: { timeMin: string; timeMax: string } | null = null;

  const metadata = await calendar.calendars.get({ calendarId: CALENDAR_ID });
  const timeZone = metadata.data.timeZone;
  if (!timeZone) {
    return new Response(
      JSON.stringify({ error: "Calendar timezone is unavailable" }),
      {
        status: 502,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  if (period && periodValue !== null) {
    const requestedDate =
      period === "date"
        ? parseFullDate(periodValue)
        : getFirstDateOfMonth(periodValue);
    if (!requestedDate) {
      return badRequest(
        `Invalid ${period}; expected ${period === "date" ? "YYYY-MM-DD" : "YYYY-MM"}`,
      );
    }
    if (isCalendarMonthInPast(requestedDate, timeZone)) {
      return badRequest(`The requested ${period} cannot be in the past`);
    }

    bounds = getCalendarPeriodBounds(periodValue, period, timeZone);
    if (!bounds) {
      return badRequest(
        `Invalid ${period}; expected ${period === "date" ? "YYYY-MM-DD" : "YYYY-MM"}`,
      );
    }
  }

  const items: calendar_v3.Schema$Event[] = [];
  let pageToken: string | null | undefined;
  do {
    const result: { data: calendar_v3.Schema$Events } =
      await calendar.events.list({
        calendarId: CALENDAR_ID,
        singleEvents: true,
        orderBy: "startTime",
        timeZone,
        ...(bounds && { ...bounds }),
        ...(pageToken && { pageToken }),
      });
    items.push(...(result.data.items ?? []));
    pageToken = result.data.nextPageToken;
  } while (pageToken);
  const events = normalizeEvents(items, chronosConfig);

  return new Response(JSON.stringify({ events, timeZone }), {
    headers: {
      "Content-Type": "application/json",
    },
  });
}) satisfies APIRoute;
