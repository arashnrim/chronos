export const prerender = false;

import type { APIRoute } from "astro";
import { chronosConfig } from "@root/src/utils/config";

export const GET = (() => {
  const people = chronosConfig.people;

  return new Response(JSON.stringify({ people, count: people.length }), {
    headers: {
      "Content-Type": "application/json",
    },
  });
}) satisfies APIRoute;
