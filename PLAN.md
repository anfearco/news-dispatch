# Dispatch · four-hour implementation checklist

The 240-minute budget includes setup and design. The time ranges are elapsed minutes from the start of the assessment.

## 0–25 min · Project foundation

- [x] Initialize Git on main and verify that Git ignores local environment files and build output.
- [x] Configure the React and TypeScript scaffold, dependencies, environment template and engineering notes.
- [x] Build the empty application and run its render smoke test.

## 25–55 min · Paper.design

- [x] Design narrow and wide layouts for the search form, sort control and article list.
- [x] Sketch initial, pending, empty, error and success states, including an article with missing media.
- [x] Specify confirmation copy, focus placement and keyboard dismissal before implementing the interface.

[Dispatch in Paper](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1) contains the desktop and mobile layouts and mobile feedback states. Stories, illustrations and counts are sample content. Artboards 08 and 09 are unfinished. See [interaction decisions](DECISIONS.md#search-and-article-interactions) for the sort menu and confirmation dialog.

## 55–110 min · Search and request lifecycle

- [x] Forward the approved search parameters to NewsAPI through a local development proxy. Keep the key server-side.
- [x] Use native Fetch, check HTTP status and normalize nullable article fields.
- [x] Key TanStack Query by submitted term and sort order. Pass its abort signal through to Fetch and test a superseded slow request.
- [x] Set cache freshness and retry behavior. Verify repeat searches, authentication failures and rate-limit feedback.

## 110–165 min · Results and sorting

- [x] Implement the designed form and responsive results with images, titles and descriptions.
- [x] Connect relevance, date and popularity to the upstream sort values. Render the corresponding result set after each change.
- [ ] Exercise the loading, refresh, empty and error states under network throttling and with missing images.

## 165–195 min · External navigation and accessibility

- [ ] Confirm ordinary article navigation. Verify keyboard activation, dismissal and focus restoration.
- [ ] Verify real link destinations, context menus, middle-click and modifier-click.
- [ ] Check narrow-screen reflow, accessible names, contrast and announcements of search status.

## 195–240 min · Verification and interview handoff

- [x] Verify the development endpoint with a local API key. A live search for `climate` returned HTTP 200 and an article list.
- [ ] Run deterministic tests for rapid searches, caching, sorting, errors and confirmation, then verify the full flow in the browser.
- [ ] Reserve the last 15 minutes for lint, formatting, tests, a production build and a walkthrough of the trade-offs.
- [ ] Optional, only with time left before the final checks, implement a favorite source or reading history and verify persistence. Otherwise record it as deferred.
