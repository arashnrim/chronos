import { isValidSession, SESSION_COOKIE } from "@utils/auth";
import { defineMiddleware } from "astro:middleware";

const LOGIN_PATH = "/api/login";

export const onRequest = defineMiddleware((context, next) => {
  const { pathname } = context.url;
  // Astro decodes context.url, so the original path is checked too. Otherwise,
  // spellings such as /api/%6cogin could avoid a firewall rule for this route.
  const isLogin =
    pathname === LOGIN_PATH &&
    new URL(context.request.url).pathname === LOGIN_PATH;

  if (
    pathname.startsWith("/api/") &&
    !isLogin &&
    !isValidSession(context.cookies.get(SESSION_COOKIE)?.value)
  ) {
    return new Response(null, { status: 401 });
  }

  return next();
});
