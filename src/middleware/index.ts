import { isAuthorized } from "@root/src/utils/auth";
import { chronosConfig } from "@utils/config";
import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware((context, next) => {
  if (context.url.pathname.startsWith("/api/")) {
    const authorized = isAuthorized(
      context.request.headers.get("Authorization"),
      chronosConfig.people,
    );

    if (!authorized) {
      const suppressChallenge =
        context.request.headers.get("X-Chronos-Suppress-Auth-Challenge") ===
        "true";
      return new Response(null, {
        status: 401,
        headers: suppressChallenge
          ? {}
          : { "WWW-Authenticate": 'Basic charset="UTF-8"' },
      });
    }
  }

  return next();
});
