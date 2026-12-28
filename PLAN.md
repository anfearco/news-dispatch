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
- [x] Exercise the loading, refresh, empty and error states under network throttling and with missing images.

## 165–195 min · External navigation and accessibility

- [x] Confirm ordinary article navigation. Verify keyboard activation, dismissal and focus restoration.
- [x] Verify real link destinations, context menus, middle-click and modifier-click.
- [x] Check narrow-screen reflow, accessible names, contrast and announcements of search status.

## 195–240 min · Verification and interview handoff

- [x] Verify the development endpoint with a local API key. A live search for `climate` returned HTTP 200 and an article list.
- [x] Run deterministic tests for rapid searches, caching, sorting, errors and confirmation, then verify the full flow in the browser.
- [x] Reserve the last 15 minutes for lint, formatting, tests, a production build and a walkthrough of the trade-offs.
- [x] Defer favorite sources and reading history to keep the assessment focused on search and accessible navigation.

## Follow-up · Pagination, publication date, favourite sources and visit history

### 1. Fetch 20 articles per request and add “Load more”

- [ ] Design a “Load more” button below the last result in Paper for desktop and mobile. Include loading, retry and end-of-results states.
- [ ] Start at page 1. Pass `page` through the search client and validate it as a positive integer in `server/news.ts`. Set `pageSize=20` on the server for every NewsAPI request.
- [ ] Use TanStack Query’s `useInfiniteQuery` in `useNewsSearch`, keyed by submitted term and sort order. Start from page 1 when either changes and cancel obsolete requests. Editing the draft alone leaves the results intact.
- [ ] Each click requests one more page. Append unique articles in order, preserve scroll position and announce how many were added. Show “Loading…” and prevent duplicate requests while the page is pending.
- [ ] Hide the button when the raw page is short or the requested pages cover `totalResults`. Use the API count before filtering invalid or duplicate articles. If a request fails, keep earlier results visible and offer a retry for that page. Explain any API pagination limit and stop requesting further pages.
- [ ] Test 45 results arriving as 20, 20 and 5, plus exact multiples of 20, empty pages, duplicate articles, rapid clicks, failed requests and search or sort changes during loading.

### 2. Filter by publication date with a compact dropdown

- [ ] Design the compact dropdown in Paper beside “Sort by” on desktop and below the result count alongside sorting on mobile. Use a native select labelled “Publication date” with “Any time” (default), “Past 24 hours” and “Past 7 days”. Highlight active ranges in Dispatch blue and keep the selected text visible.
- [ ] Apply changes immediately to the submitted search. Preserve the sort order and any unsubmitted edits. Include the date range in the TanStack Query key, cancel obsolete requests and restart at page 1 when the range changes.
- [ ] Validate the selected range in the proxy and apply it to the full NewsAPI search. Use the same UTC time window for every 20-article page of that search, including retries. Omit date restrictions for “Any time”.
- [ ] Announce the filtered result count. If no articles match, keep the dropdown visible and offer “Clear date filter” to return to “Any time” without changing the query or sort order.
- [ ] Test both time boundaries with a fixed clock, keyboard selection, clearing an empty result, switching ranges during “Load more” and preserving the filter across sorting and pagination.

### 3. Design favourite and visit states in Paper

Favourites and visits stay in this browser without additional NewsAPI calls. A favourite is an explicit choice. A visit records an attempt to open an article from Dispatch, with no claim that the page loaded or the user read it.

- [ ] Place a star button beside the publisher. Use an outline for an unselected source and a filled Dispatch-blue star for a favourite. Keep the existing top-right arrow dedicated to opening the article.
- [ ] Show “Opened” on articles the user has opened. On other stories from the same publisher, show “Source visited” instead. Keep the star independent of both labels.
- [ ] Check desktop and mobile layouts with long publisher names, missing dates and no image. Include a visible “Clear history” action with confirmation that explains favourites will be kept.

### 4. Establish identity and local storage

- [ ] In `src/search/news.ts`, derive a source key from the article hostname, lowercased and stripped of a leading `www.`. Use the publisher name for display and fall back to the hostname. This groups articles consistently when NewsAPI omits source metadata. Other subdomains and separate domains remain distinct.
- [ ] Derive an article key from the parsed URL without the fragment or known tracking parameters (`utm_*`, `gclid`, `fbclid`). Preserve other query parameters and leave the original link destination untouched.
- [ ] Use one React hook in `App` to share state across results. Keep favourites and visits in separate versioned `localStorage` entries, outside the TanStack Query cache. Validate stored data and fall back to in-memory state if storage fails.
- [ ] Store favourite source keys and the 500 most recently opened distinct articles with their source keys and last-opened times. Derive visited sources from retained visits. Reopening an article updates its timestamp. Keep search terms and article content out of storage.

### 5. Implement favourites and visit tracking

- [ ] In `ArticleResult`, use a native toggle button with a stable accessible name such as “Favourite The Verge” and `aria-pressed`. Toggling it updates every matching result immediately without opening a dialog, changing sort order or refetching.
- [ ] In `ArticleHeadline`, record a visit when the user activates “Open article” in the dialog. Opening the dialog, cancelling, pressing Escape and hovering must leave history unchanged.
- [ ] Also record direct Ctrl/Cmd-click and middle-click opens on the headline or arrow while preserving native navigation. Leave context-menu actions untracked because Dispatch cannot observe the chosen command. Keep the existing keyboard focus restoration.
- [ ] Clear only Dispatch visit records when the user confirms “Clear history”. Remove both visit labels immediately and keep favourites intact.

### 6. Verify before handoff

- [ ] Verify that newly loaded articles reflect existing favourites and visits. Toggling a favourite updates matching sources across all loaded pages without resetting the list.
- [ ] Test two stories from one source and one from another. Starring one marks both from that source. Opening one marks only that story “Opened” and its sibling “Source visited”. The third stays unchanged. Removing the star preserves both visit states.
- [ ] Test URL variants, missing metadata, repeat visits, eviction, failed storage and persistence across searches, sorting and reloads. Verify that clearing history persists after reload.
- [ ] Check keyboard and pointer behaviour in the browser, including the arrow, modified clicks, cancellation and narrow layouts. Run lint, formatting checks, tests and a production build. Record the implemented trade-offs in `DECISIONS.md`.
