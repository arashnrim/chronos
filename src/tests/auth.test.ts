import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { env } = vi.hoisted(() => ({ env: { API_SECRET: "" } }));
vi.mock("astro:env/server", () => env);

import {
  createSessionToken,
  isCorrectPassword,
  isValidSession,
  SESSION_COOKIE,
} from "@utils/auth";
import { createContext } from "astro/middleware";
import { onRequest } from "../middleware";
import { POST } from "../pages/api/login";

const THIRTY_DAYS_IN_SECONDS = 2_592_000;
const now = new Date("2026-12-28T12:00:00.000Z");

const setNow = (offsetSeconds: number) =>
  vi.setSystemTime(now.getTime() + offsetSeconds * 1000);

beforeEach(() => {
  env.API_SECRET = "correct horse 电池 🔋";
  vi.useFakeTimers();
  setNow(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("isCorrectPassword", () => {
  it("accepts only the exact password", () => {
    expect(isCorrectPassword(env.API_SECRET)).toBe(true);
    for (const password of [
      "",
      "wrong",
      env.API_SECRET.toUpperCase(),
      `${env.API_SECRET} `,
      env.API_SECRET.slice(0, -1),
    ]) {
      expect(isCorrectPassword(password)).toBe(false);
    }
  });
});

describe("session tokens", () => {
  it("do not contain the password", () => {
    const token = createSessionToken();
    const signature = Buffer.from(token.split(".")[1], "base64url");
    expect(signature).toHaveLength(32);
    expect(token).not.toContain(env.API_SECRET);
    expect(signature.includes(env.API_SECRET)).toBe(false);
  });

  it("are valid until exactly 30 days after they are created", () => {
    const token = createSessionToken();
    expect(isValidSession(token)).toBe(true);
    setNow(THIRTY_DAYS_IN_SECONDS - 1);
    expect(isValidSession(token)).toBe(true);
    setNow(THIRTY_DAYS_IN_SECONDS);
    expect(isValidSession(token)).toBe(false);
  });

  it("are rejected if the expiry is changed", () => {
    const token = createSessionToken();
    const [expiry, signature] = token.split(".");
    expect(isValidSession(token)).toBe(true);
    expect(isValidSession(`${Number(expiry) + 1}.${signature}`)).toBe(false);
    expect(isValidSession(`0${expiry}.${signature}`)).toBe(false);
  });

  it("are rejected if any part of the signature is changed", () => {
    const token = createSessionToken();
    const [expiry, signature] = token.split(".");
    expect(isValidSession(token)).toBe(true);
    for (let index = 0; index < signature.length; index++) {
      const changed = signature[index] === "A" ? "B" : "A";
      const tampered =
        signature.slice(0, index) + changed + signature.slice(index + 1);
      expect(isValidSession(`${expiry}.${tampered}`)).toBe(false);
    }
  });

  it("are rejected after the password changes", () => {
    const token = createSessionToken();
    expect(isValidSession(token)).toBe(true);
    env.API_SECRET = "new password";
    expect(isValidSession(token)).toBe(false);
  });

  it.each([
    undefined,
    "",
    ".",
    "9999999999",
    "9999999999.",
    ".signature",
    "NaN.signature",
    "9999999999.é",
    "9999999999.a.b",
  ])("reject the malformed value %j", (token) => {
    expect(isValidSession(token)).toBe(false);
  });
});

const login = async (body: BodyInit | undefined) => {
  const context = createContext({
    request: new Request("http://localhost/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    }),
    defaultLocale: "",
  });
  const response = await POST(context);
  return { response, setCookies: [...context.cookies.headers()] };
};

const parseSetCookie = (header: string) => {
  const [pair, ...attributes] = header.split("; ");
  const separator = pair.indexOf("=");
  return {
    name: pair.slice(0, separator),
    value: pair.slice(separator + 1),
    attributes: attributes.sort(),
  };
};

describe("login API", () => {
  it("sets a valid 30-day session cookie for the correct password", async () => {
    const { response, setCookies } = await login(
      JSON.stringify({ password: env.API_SECRET }),
    );
    expect(response.status).toBe(204);
    expect(setCookies).toHaveLength(1);
    const cookie = parseSetCookie(setCookies[0]);
    expect(cookie.name).toBe(SESSION_COOKIE);
    expect(isValidSession(cookie.value)).toBe(true);
    expect(cookie.attributes).toEqual([
      "HttpOnly",
      `Max-Age=${THIRTY_DAYS_IN_SECONDS}`,
      "Path=/",
      "SameSite=Lax",
    ]);
  });

  it("marks the cookie as Secure in production", async () => {
    vi.stubEnv("PROD", true);
    const { setCookies } = await login(
      JSON.stringify({ password: env.API_SECRET }),
    );
    expect(setCookies).toHaveLength(1);
    expect(parseSetCookie(setCookies[0]).attributes).toContain("Secure");
  });

  it("rejects an incorrect password without setting a cookie", async () => {
    const { response, setCookies } = await login(
      JSON.stringify({ password: "wrong" }),
    );
    expect(response.status).toBe(401);
    expect(response.headers.has("WWW-Authenticate")).toBe(false);
    expect(setCookies).toEqual([]);
  });

  it.each([
    ["no body", undefined],
    ["an empty body", ""],
    ["invalid JSON", "{"],
    ["invalid UTF-8", new Uint8Array([0xff, 0xfe])],
    ["null", "null"],
    ["a string", '"password"'],
    ["an array", "[]"],
    ["no password", "{}"],
    ["a null password", '{"password":null}'],
    ["a numeric password", '{"password":1}'],
    ["an object password", '{"password":{}}'],
    ["an empty password", '{"password":""}'],
  ])("responds with 400 to %s", async (_, body) => {
    const { response, setCookies } = await login(body);
    expect(response.status).toBe(400);
    expect(setCookies).toEqual([]);
  });
});

describe("middleware", () => {
  const visit = async (path: string, headers?: HeadersInit) => {
    const next = vi.fn(async () => new Response("reached"));
    const response = (await onRequest(
      createContext({
        request: new Request(`http://localhost${path}`, { headers }),
        defaultLocale: "",
      }),
      next,
    )) as Response;
    return { response, reached: next.mock.calls.length > 0 };
  };

  it.each([
    "/api/people",
    "/api/events?month=2026-12",
    "/api/unknown",
    "/api/",
    "/api/login/",
    "/api/login/extra",
    "/api/login2",
    "/api/LOGIN",
    "/api/people?next=/api/login",
  ])("responds to %s with a plain 401 without a session", async (path) => {
    const { response, reached } = await visit(path);
    expect(reached).toBe(false);
    expect(response.status).toBe(401);
    expect(response.headers.has("WWW-Authenticate")).toBe(false);
    expect(await response.text()).toBe("");
  });

  it.each(["/", "/favicon.svg", "/api/login", "/api/login?from=popup"])(
    "allows %s without a session",
    async (path) => {
      expect((await visit(path)).reached).toBe(true);
    },
  );

  // Astro normalises context.url, but firewall rules may only see the raw path.
  it.each(["/api/%6cogin", "/%61pi/login", "/api/%256cogin", "//api/login"])(
    "does not exempt %s, which Astro normalises to the login route",
    async (path) => {
      const next = vi.fn(async () => new Response("reached"));
      const context = createContext({
        request: new Request(`http://localhost${path}`),
        defaultLocale: "",
      });
      context.url.pathname = "/api/login";
      const response = (await onRequest(context, next)) as Response;
      expect(response.status).toBe(401);
      expect(next).not.toHaveBeenCalled();
    },
  );

  it("allows API requests with a valid session", async () => {
    const Cookie = `other=1; ${SESSION_COOKIE}=${createSessionToken()}`;
    expect((await visit("/api/people", { Cookie })).reached).toBe(true);
  });

  it("rejects tampered and expired sessions", async () => {
    const Cookie = `${SESSION_COOKIE}=${createSessionToken()}`;
    expect((await visit("/api/people", { Cookie })).reached).toBe(true);
    expect(
      (await visit("/api/people", { Cookie: `${Cookie}x` })).reached,
    ).toBe(false);
    setNow(THIRTY_DAYS_IN_SECONDS);
    expect((await visit("/api/people", { Cookie })).reached).toBe(false);
  });

  it("does not accept Basic auth", async () => {
    env.API_SECRET = "secret";
    const Authorization = `Basic ${btoa("Person A:secret")}`;
    expect((await visit("/api/people", { Authorization })).reached).toBe(false);
  });
});
