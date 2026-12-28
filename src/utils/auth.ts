import { API_SECRET } from "astro:env/server";
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "chronos_session";
export const SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

// The purpose keeps a signature made for one use from being valid for another.
const sign = (purpose: "password" | "session", value: string) =>
  createHmac("sha256", API_SECRET).update(`${purpose}:${value}`).digest();

const getNowInSeconds = () => Math.floor(Date.now() / 1000);

// Comparing digests keeps the lengths equal, so timing reveals nothing about
// the password, including its length.
export const isCorrectPassword = (password: string) =>
  timingSafeEqual(sign("password", password), sign("password", API_SECRET));

export const createSessionToken = () => {
  const expiry = String(getNowInSeconds() + SESSION_LIFETIME_SECONDS);
  return `${expiry}.${sign("session", expiry).toString("base64url")}`;
};

export const isValidSession = (token: string | undefined) => {
  const match = token?.match(/^(\d+)\.([\w-]{43})$/);
  if (!match) return false;

  const [, expiry, signature] = match;
  // Compared as text because different base64url strings can decode to the
  // same bytes.
  const expected = sign("session", expiry).toString("base64url");
  return (
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected)) &&
    Number(expiry) > getNowInSeconds()
  );
};
