import { beforeEach, describe, expect, it, vi } from "vitest";

const { calendarGet, eventsList } = vi.hoisted(() => ({
  calendarGet: vi.fn(),
  eventsList: vi.fn(),
}));

vi.mock("astro:env/server", () => ({
  CALENDAR_ID: "test-calendar",
  CHRONOS_CONFIG_JSON: "{}",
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
    calendarGet.mockReset().mockResolvedValue({
      data: { timeZone: "Asia/Singapore" },
    });
    eventsList.mockReset().mockResolvedValue({ data: { items: [] } });
  });

  it("requests event date-times in the calendar timezone", async () => {
    const response = await GET({
      request: new Request("http://localhost/api/events?month=2026-11"),
    } as Parameters<typeof GET>[0]);

    expect(eventsList).toHaveBeenCalledWith({
      calendarId: "test-calendar",
      singleEvents: true,
      orderBy: "startTime",
      timeZone: "Asia/Singapore",
      timeMin: "2026-10-31T16:00:00.000Z",
      timeMax: "2026-11-30T16:00:00.000Z",
    });
    await expect(response.json()).resolves.toMatchObject({
      events: [],
      timeZone: "Asia/Singapore",
    });
  });
});
