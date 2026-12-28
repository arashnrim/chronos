export const prerender = false;

import { chronosConfig } from "@utils/config";
import type { APIRoute } from "astro";

export const GET = (() => {
  const people = chronosConfig.people;
  const groups = [
    ...new Set(chronosConfig.people.flatMap((person) => person.groups)),
  ].map((group) => ({
    // Prefixed so that no group can take the reserved "all" tab value.
    id: `group:${group}`,
    name: group,
  }));

  return new Response(
    JSON.stringify({ people, groups, count: people.length }),
    {
      headers: {
        "Content-Type": "application/json",
      },
    },
  );
}) satisfies APIRoute;
