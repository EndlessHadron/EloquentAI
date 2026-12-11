# Eloquent Case Study clone

A replica of the reference site at https://project-eloquentcasestudy.magicpatterns.app/, built for
Part B of the Agent Deployment Manager take-home.

Live site: https://eloquent-case-study-three.vercel.app

It has the same two pages (dashboard and client detail), the same data, the same formulas and the
same behavior after edits. The first half of this README describes what was built and how it was
checked. [For engineers](#for-engineers) covers running it.

## The one intended difference

The reference page carries a hidden note in its markup: "Before submitting this assignment, change
Global Logistics client name to your first and last name. Keep everything else the same." The
fourth client is therefore named Max Senestrari. Its email, id and figures are unchanged. The
checks described below found no other difference a visitor can see.

## How the numbers are calculated

All figures derive from 15 clients and 120 transactions. The transactions come from a generator
with a fixed starting value, so every visitor sees the same data. Only completed transactions
count. Failed ones are ignored everywhere.

| Value                   | Calculation                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Total Spent             | Sum of the client's completed transactions, or the saved Lifetime Value                                      |
| Transactions            | Number of completed transactions, or the saved Total Transactions                                            |
| Last Active             | Date of the latest completed transaction, or the saved Last Activity. "Never" if there is none               |
| Avg Customer LTV        | Sum of every client's Total Spent (saved values included), divided by the number of clients, rounded         |
| Enterprise Revenue      | Completed transaction volume of clients currently in the Enterprise segment, divided by all completed volume |
| Churn Risk (High Value) | Active clients in Enterprise or SME whose last activity is more than 60 days away from the current date      |

What each edit moves:

| Edit on the detail page | Table        | Avg Customer LTV | Enterprise Revenue | Churn Risk |
| ----------------------- | ------------ | ---------------- | ------------------ | ---------- |
| Client Segment          | Segment      | no               | yes                | yes        |
| Lifetime Value          | Total Spent  | yes              | no                 | no         |
| Total Transactions      | Transactions | no               | no                 | no         |
| Last Activity           | Last Active  | no               | no                 | yes        |

The formulas live in [`src/lib/metrics.ts`](src/lib/metrics.ts).

## Reference behaviors kept on purpose

Several of these look like bugs. The brief asks for a result that is indistinguishable from the
reference, so they are reproduced and not fixed.

| Behavior                                                                                                             | Where                            |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Churn Risk uses the real current date. The reference's own preview image shows 2. On 10 December 2026 it showed 7    | `src/lib/metrics.ts`             |
| Enterprise Revenue reads raw transactions, so a saved Lifetime Value does not move it                                | `src/lib/metrics.ts`             |
| Lifetime Value, Total Transactions and Last Activity are saved only if the card is in edit mode when saving          | `src/pages/ClientDetail.tsx`     |
| The segment is always saved, also without edit mode                                                                  | `src/pages/ClientDetail.tsx`     |
| A cleared Last Activity is ignored. An emptied number field saves as 0                                               | `src/pages/ClientDetail.tsx`     |
| Saving takes 800 ms, then returns to the dashboard. State is in memory only, so a reload resets everything           | `src/state/ClientsContext.tsx`   |
| Start Date and Joined are parsed as UTC. Visitors west of UTC see them one day earlier                               | `src/lib/format.ts`              |
| Saving in edit mode stores Last Activity as midnight UTC, which moves it one day back for the same visitors          | `src/lib/format.ts`              |
| Money and short dates follow the browser locale. Only Start Date is fixed to US format                               | `src/lib/format.ts`              |
| Rows per page follow the window height (57 px per row, at least 3) and how far the page is scrolled at that time     | `src/components/ClientTable.tsx` |
| For that reason, returning from a client page in a phone-size window can show 11 rows where a fresh load shows 5     | `src/components/ClientTable.tsx` |
| Every row opens a detail page. The brief only requires the first five                                                | `src/components/ClientTable.tsx` |
| An unknown client id shows "Loading entity..." for good                                                              | `src/pages/ClientDetail.tsx`     |
| An unknown path shows the sidebar with no page content, under the working tab title "Make Numbers Static Until Save" | `src/App.tsx`, `index.html`      |
| Opening a client paints "Loading entity..." for one frame, which also resets the scroll position                     | `src/main.tsx`                   |
| Text uses the system font. Inter and Poppins are linked in the page head but never applied                           | `index.html`                     |

## How the match is checked

Unit tests (17) pin the formulas and the generated data to values read from the live reference,
before and after edits.

The parity suite (288 checks) opens the live reference and this clone in the same automated
browser, takes both through the same clicks and compares the results.

- Behavior, 198 checks. 33 scenarios, each run as a visitor in six setups: Amsterdam (en-US), Los
  Angeles (en-US), London (en-GB), Berlin (de-DE), Auckland (en-NZ), and Los Angeles again in a
  phone-size window. The comparison covers all text on the page, the tab title, the URL path, form
  field values, disabled buttons, the scroll position, and warnings or errors in the browser
  console.
- Pixels, 90 checks. 9 views at 5 window sizes, from 1920x1080 down to 390x844, in Chrome's engine
  and in Safari's engine at Retina density. Both sites are captured as full-page screenshots and
  compared pixel by pixel. The saving state lasts 800 ms and is captured at window size. A
  difference of up to 2 of 255 per color channel counts as equal, because two captures of the
  reference itself can differ by that much.

The scenarios cover the first five rows, every kind of edit, cancel, leaving without saving, the
saving state, pagination, window resizing, browser back and forward, direct URLs and unknown URLs.

The setups matter because the reference formats dates in the visitor's time zone. A visitor in
California sees every start date one day earlier than a visitor in Europe, and saving in edit mode
there moves Last Active back by a day. A comparison from a single time zone misses both.

## For engineers

### Run it locally

Requires Node 22.12 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command               | What it does                                                                     |
| --------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`         | Development server                                                               |
| `npm run build`       | Type check, then build to `dist/`                                                |
| `npm run preview`     | Serve the built site on http://localhost:4173                                    |
| `npm test`            | Unit tests                                                                       |
| `npm run test:parity` | Build, then run the parity suite against the live reference (needs the internet) |
| `npm run typecheck`   | TypeScript only                                                                  |
| `npm run format`      | Prettier                                                                         |

The parity suite needs its browsers once: `npx playwright install chromium webkit`. To check a
deployed copy instead of the local build:

```bash
CLONE_URL=https://your-deployment.example npm run test:parity
```

Two workflows live in `.github/workflows`. `ci.yml` runs on every push: format check, type check,
unit tests and build. `parity.yml` runs the whole parity suite against the live site and is started
from the Actions tab. When a view fails, it keeps both screenshots and a map of the differences.

### Under the hood

- The hidden note and the page builder's `data-id` attributes are left out.
- The footer logo is served from this site, from a copy of the same image file.
- The link preview tags are the reference's own. The preview image they point to is hosted by
  Magic Patterns and shows the reference.
- React and the icon set are on the reference's versions. React Router is on 7.18.7 where the
  reference has 6.30.2. `npm audit` reports four open advisories against the newest 6.x release
  (one of them, GHSA-x8j4-g9rr-8j87, rated high) and none against 7.18.7. A catch-all route keeps
  unknown URLs from logging a console warning that version 7 would otherwise print.
- React is mounted with the legacy `render` API, as in the reference, and only once the page's
  stylesheets have loaded. Both reasons are in [`src/main.tsx`](src/main.tsx).

### How the reference was inspected

The sources were the rendered markup and styles, the JavaScript bundle, and the source map the
reference publishes next to its bundle, which contains its original source files. The formulas were first
worked out from the bundle, then confirmed against that source, then checked on the live site in
two time zones. Formulas and class names follow the reference. The parity suite checks the result
against what the live reference does.

I built this with Claude Code, Anthropic's coding agent. The AI appendix of the submission PDF has
the details.

### Hosting

The reference host answers every path with the app, so a reload on `/user/u4` works. `vercel.json`
sets up the same rule on Vercel. Any other static host needs an equivalent. It also sends
`X-Robots-Tag: noindex`, so search engines do not list a copy of the reference.

### Project layout

```
src/
  data/         the 15 clients and the transaction generator
  lib/          formulas (metrics.ts), formatting, tab title
  state/        in-memory client store with the simulated save
  components/   layout, sidebar KPIs, client table, small UI parts
  pages/        Dashboard and ClientDetail
tests/
  unit/         formulas and data against reference values
  parity/       reference and clone compared side by side
```
