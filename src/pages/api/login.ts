export const prerender = false;

import {
  createSessionToken,
  isCorrectPassword,
  SESSION_COOKIE,
  SESSION_LIFETIME_SECONDS,
} from "@utils/auth";
import type { APIRoute } from "astro";

export const POST = (async ({ request, cookies }) => {
  const body = await request.json().catch(() => null);
  const password: unknown = body?.password;
  if (typeof password !== "string" || password === "") {
    return new Response(JSON.stringify({ error: "A password is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!isCorrectPassword(password)) return new Response(null, { status: 401 });

  cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    maxAge: SESSION_LIFETIME_SECONDS,
    path: "/",
    sameSite: "lax",
    // Local development runs over plain HTTP.
    secure: import.meta.env.PROD,
  });
  return new Response(null, { status: 204 });
}) satisfies APIRoute;
