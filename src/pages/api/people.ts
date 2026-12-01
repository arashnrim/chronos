export const prerender = false;

import { chronosConfig } from "@utils/config";
import type { APIRoute } from "astro";

export const GET = (() => {
  const people = chronosConfig.people;
  const groups = [
    ...new Set(chronosConfig.people.flatMap((person) => person.groups)),
  ].map((group) => ({
    id: group
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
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
