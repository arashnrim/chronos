import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { calendarGet, eventsList } = vi.hoisted(() => ({
  calendarGet: vi.fn(),
  eventsList: vi.fn(),
}));

vi.mock("astro:env/server", () => ({
  CALENDAR_ID: "test-calendar",
  GOOGLE_CLIENT_EMAIL: "test-client-email",
  GOOGLE_PRIVATE_KEY: "test-private-key",
}));
vi.mock("googleapis", () => ({
  google: {
    auth: { GoogleAuth: vi.fn() },
    calendar: vi.fn(() => ({
      calendars: { get: calendarGet },
      events: { list: eventsList },
    })),
  },
}));

import { GET } from "../pages/api/events";

describe("events API", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T12:00:00.000Z"));
    calendarGet.mockReset().mockResolvedValue({
      data: { timeZone: "Asia/Singapore" },
    });
    eventsList.mockReset().mockResolvedValue({ data: { items: [] } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("requests event date-times in the calendar timezone", async () => {
    const response = await GET({
      request: new Request("http://localhost/api/events?month=2026-12"),
    } as Parameters<typeof GET>[0]);

    expect(eventsList).toHaveBeenCalledWith({
      calendarId: "test-calendar",
      singleEvents: true,
      orderBy: "startTime",
      timeZone: "Asia/Singapore",
      timeMin: "2026-11-30T16:00:00.000Z",
      timeMax: "2026-12-31T16:00:00.000Z",
    });
    await expect(response.json()).resolves.toMatchObject({
      events: [],
      timeZone: "Asia/Singapore",
    });
  });

  it("combines events from every page in order", async () => {
    eventsList
      .mockResolvedValueOnce({
        data: { items: [{ summary: "(AL) First" }], nextPageToken: "page-2" },
      })
      .mockResolvedValueOnce({ data: { nextPageToken: "page-3" } })
      .mockResolvedValueOnce({ data: { items: [{ summary: "(AL) Last" }] } });

    const response = await GET({
      request: new Request("http://localhost/api/events?month=2026-12"),
    } as Parameters<typeof GET>[0]);

    const params = {
      calendarId: "test-calendar",
      singleEvents: true,
      orderBy: "startTime",
      timeZone: "Asia/Singapore",
      timeMin: "2026-11-30T16:00:00.000Z",
      timeMax: "2026-12-31T16:00:00.000Z",
    };
    expect(eventsList.mock.calls).toEqual([
      [params],
      [{ ...params, pageToken: "page-2" }],
      [{ ...params, pageToken: "page-3" }],
    ]);
    const { events } = await response.json();
    expect(events.map(({ subject }: { subject: string }) => subject)).toEqual([
      "First",
      "Last",
    ]);
  });

  it.each(["date=2026-11-30", "month=2026-11"])(
    "rejects a past calendar period: %s",
    async (query) => {
      const response = await GET({
        request: new Request(`http://localhost/api/events?${query}`),
      } as Parameters<typeof GET>[0]);

      expect(response.status).toBe(400);
      expect(eventsList).not.toHaveBeenCalled();
    },
  );

  it("allows an elapsed date in the current month", async () => {
    const response = await GET({
      request: new Request("http://localhost/api/events?date=2026-12-03"),
    } as Parameters<typeof GET>[0]);

    expect(response.status).toBe(200);
    expect(eventsList).toHaveBeenCalledWith(
      expect.objectContaining({
        timeMin: "2026-12-02T16:00:00.000Z",
        timeMax: "2026-12-03T16:00:00.000Z",
      }),
    );
  });
});
