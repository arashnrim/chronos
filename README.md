# chronos

Welcome to the repository for Chronos, a web UI for seeing at-a-glance info of availability based on a shared calendar in Google Calendar. The idea is pretty rudimentary and it's likely that you'll find other implementations that do all this and more, but this serves the use case I'm looking for with my specific requirements.

<details>

<summary>AI-assisted development disclaimer</summary>

This repo contains contributions from agentic AI systems, primarily used to build on existing features. Each contribution was iteratively made with me in the loop and was reviewed before being published. These systems' contributions to this repo include:

- Implementing aliasing for people;
- Implementing and extensively testing the switch to a password-only interface from Basic Auth;
- Redesigning the UI using skills exclusively designed for critiquing UI; and
- Identifying and executing fixes, including data-fetching patches, capacity colours, and more clarity in error handling + messages.

</details>

## Motivations

My current team keeps track of offs, leaves, and other general unavailabilities through a shared calendar on Google Calendar. While this gives easy-to-see, at-a-glance info of who would be unavailable, there isn't a way to see who's left. This little tool was therefore built to quickly determine this, based on a config file.

## Getting started

You'll need to do some setting up before you're able to use this project. Work is underway to make it easier to set up — stay tuned!

1. [Calendar set-up](#calendar-set-up)
2. [Service account set-up](#service-account-set-up)
3. [Project configuration](#project-configuration)
4. [Deployment](#deployment)

### Calendar set-up

1. [Create a new calendar](https://support.google.com/calendar/answer/37095). Open Google Calendar, select "Add other calendars", then "Create new calendar". Enter a name for the calendar, then click on the "Create calendar" button.
2. Once created, select "Configure" at the bottom of the screen or select the name of the calendar under "Settings for my calendars".
3. Navigate to the "Integrate calendar" tab and note the calendar ID. You'll need this for later!
4. Share the calendar with other people.

When creating events in the calendar, keep in mind the following:

- Events can be all-day or timed. Timed events affect each AM/PM period their
  duration overlaps, with AM ending at 12:00 and PM starting at 12:00 in the
  calendar's timezone.
- Use all-day events with an `-AM` or `-PM` title suffix to mark half-day
  absences. For timed events, the event's duration determines which periods
  are affected.
- Use the following format for event names:

  ```
  (<TYPE>[-AM|-PM]) <SUBJECT/PERSON>
  ```

  where:
  - `<TYPE>` refers to a shorthand code that you can configure later (e.g. `OFF` for offs, `AL` for annual leaves)
  - `[-AM|-PM]` are optional modifiers to denote half-day events (e.g. `OFF-AM`)
  - `<SUBJECT/PERSON>` refers to the name of the event or person (e.g. `John Smith`, `New Year's Day`). The entire subject must match a configured name or alias, ignoring case.

### Service account set-up

0. [Create a new project](https://console.cloud.google.com/projectcreate) if you don't have one.
1. Navigate to the [service accounts page](https://console.cloud.google.com/iam-admin/serviceaccounts) and select "Create service account".
2. Fill in the service account name and ID fields with an appropriate name of your choosing, then select "Create and continue". Select "Done".
3. Select the service account you just created, then navigate to the "Keys" tab.
4. Select "Add key", then choose "Create new key". Choose JSON as the key type.
5. Save the generated file as `credentials.json` somewhere you can access it.
6. Open `credentials.json` and note the value of `client_email`.
7. Navigate to your created calendar's settings, then select the "Shared with" tab.
8. Select "Add people and groups", then enter the `client_email` with the permission minimally at "See event details". Select "Send" once done.

### Project configuration

To run this project, you'll need any Node.js package manager with a Node.js runtime. At least [`pnpm@12`](https://pnpm.io/) is recommended.

0. Clone this repository at a location of your choosing.

   ```sh
   cd [location]
   git clone https://github.com/arashnrim/chronos.git
   cd chronos
   ```

1. Create a copy of `chronos-config.template.json` as `chronos-config.json`, and fill it with the following schema. This configures Chronos to match the name of the person in the event to the right event type.

   ```json
   {
     "people": [
       { "name": "Person A", "aliases": ["Alpha", "A. One"], "color": "#1A2B3C", "groups": ["Group 1"] },
       { "name": "Person B", "color": "#4D5E6F" }
     ],
     "eventTypes": [
       { "code": "AL", "label": "Annual Leave", "priority": 1 },
       { "code": "MC", "label": "Medical Certificate" },
       { "code": "EVENT", "label": "Event", "showSubject": true }
     ]
   }
   ```

   A person must have a `name` and `color`. `groups` is an optional list that specifies additional groups that the people list can later be filtered with.

   Optional `aliases` are alternative spellings or nicknames. Each entry must be a string with at least one non-whitespace character. Chronos trims entries and rejects duplicate names or aliases ignoring case, even within one person. The alias `everyone` is reserved for matching all people and cannot be assigned to one person.

   For example, `(AL) alpha` and a description containing `Away: A. One, Alpha` both identify Person A once. Descriptions match names and aliases literally, ignoring case. An adjacent Unicode letter, number or underscore prevents a match, so `Alphabet` does not match `Alpha`. The special description word `everyone` still includes all people.

   Event types must include a `code`, which must match `<TYPE>` in the event name, and `label`. They may also include a numeric `priority` (defaults to `0`); if a person has overlapping events, Chronos displays only the reason with the highest priority. `showSubject` can be specified to indicate that the name of the event should be shown, particularly helpful if disambiguation is needed.

2. Create a copy of `.env.template` as `.env`, then populate the values as such:
   - `API_SECRET` is the shared password that everyone enters to sign in. Use a long, random value, such as the output of `openssl rand -base64 32`, since it also signs the session cookies.
   - `CALENDAR_ID` is the ID found in the "Integrate calendar" tab of the calendar's settings page.
   - `GOOGLE_CLIENT_EMAIL` is the `client_email` value from `credentials.json`.
   - `GOOGLE_PRIVATE_KEY` is the `private_key` value from `credentials.json`.

   Chronos reads `chronos-config.json` directly and includes it in the server build. Keep the file in the project root, beside `package.json`; it does not need to be copied into `.env` or placed in `public/`. Changes to the config take effect after rebuilding and redeploying.

#### Signing in

Signing in only needs the password. Each browser then stays signed in for 30 days, after which Chronos asks for the password again.

Changing `API_SECRET` signs everyone out, as existing sessions stop being valid. On a hosted site, the change takes effect once you redeploy.

### Deployment

If running locally, run the `dev` script:

```sh
pnpm run dev
# or
npm run dev
```

Alternatively, if building for hosting, run the `build` script:

```sh
pnpm run build
# or
npm run build
```

The build environment must have `chronos-config.json` in the project root. For Vercel Git deployments, make the file available in the repository or create it during the build step. The repository ignores `chronos-config.json` by default, so a local copy alone will not be present in a Git-based build. If you commit it, consider whether the names and group information in it are appropriate for that repository.

## Licence

This project is made open source with the [MIT Licence](https://github.com/arashnrim/chronos/blob/main/LICENSE.md). Have a look at the licence to know what you're allowed to do.
