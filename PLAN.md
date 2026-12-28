# News Dispatch · four-hour implementation checklist

The 240-minute budget includes setup and design. The time ranges are elapsed minutes from the start of the assessment.

## Codex CLI handoff

Read `AGENTS.md` and `DECISIONS.md`, then inspect `git status --short` and the current diff. Preserve existing work, including untracked files. The numbered follow-up checklists below track progress. For a single implementation session, take the first unfinished milestone unless the prompt specifies another.

| Milestone         | Scope             | Done when                                                                                                   |
| ----------------- | ----------------- | ----------------------------------------------------------------------------------------------------------- |
| Publication date  | Follow-up 2       | A reader can filter, load more, retry and clear a date range without losing their draft.                    |
| Favorite articles | Follow-ups 3–7    | One star per story adds or removes it from Favorite articles. The list survives a reload.                   |
| Visit history     | Follow-ups 4–6, 8 | History appears after the first open. Readers can revisit stories and clear visits while keeping favorites. |

Start each UI change in the linked News Dispatch Paper file. Use the existing Geist headings, Karma summaries and News Dispatch blue. Keep the text-only masthead, blue arrow hover and focus states, confirmation dialog, globe fallback, English-only results and 20-article pages intact.

At each handoff, verify the changed flow at desktop and phone widths with the keyboard and pointer. Run `npm run lint`, `npm run format:check`, `npm test` and `npm run build`. Mark only verified tasks complete here, record material trade-offs in `DECISIONS.md` and report changed files, checks, any gaps and the next milestone.

## 0–25 min · Project foundation

- [x] Initialize Git on main and verify that Git ignores local environment files and build output.
- [x] Configure the React and TypeScript scaffold, dependencies, environment template and engineering notes.
- [x] Build the empty application and run its render smoke test.

## 25–55 min · Paper.design

- [x] Design narrow and wide layouts for the search form, sort control and article list.
- [x] Sketch initial, pending, empty, error and success states, including an article with missing media.
- [x] Specify confirmation copy, focus placement and keyboard dismissal before implementing the interface.

[News Dispatch in Paper](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1) contains the desktop and mobile layouts and mobile feedback states. Stories, illustrations and counts are sample content. Artboards 08 and 09 are unfinished. See [interaction decisions](DECISIONS.md#search-and-article-interactions) for the sort menu and confirmation dialog.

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

## Follow-up · Pagination, publication date, favorite articles and visit history

### 1. Fetch 20 articles per request and add “Load more”

- [x] Design the [desktop and mobile pagination states in Paper](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1/bXP), including Load more, loading, retry and end of results.
- [x] Start at page 1. Pass `page` through the search client and validate it as a positive integer in `server/news.ts`. Set `pageSize=20` on the server for every NewsAPI request.
- [x] Request English-language articles only. Enforce `language=en` in the proxy for all searches, sort orders and pages, even if a client supplies another language.
- [x] Show the local globe illustration for missing, invalid or broken article images. Match the dimensions of loaded thumbnails on desktop and mobile.
- [x] Use TanStack Query’s `useInfiniteQuery` in `useNewsSearch`, keyed by submitted term and sort order. Start from page 1 when either changes and cancel obsolete requests. Editing the draft alone leaves the results intact.
- [x] Each click requests one more page. Append unique articles in order, preserve scroll position and announce how many were added. Show “Loading…” and prevent duplicate requests while the page is pending.
- [x] Hide the button when the raw page is short or the requested pages cover `totalResults`. Use the API count before filtering invalid or duplicate articles. If a request fails, keep earlier results visible and offer a retry for that page. Explain any API pagination limit and stop requesting further pages.
- [x] Test 45 results arriving as 20, 20 and 5, plus exact multiples of 20, empty pages, duplicate articles, rapid clicks, failed requests and search or sort changes during loading.

### 2. Filter by publication date with a compact dropdown

#### Design and interaction

- [x] Design the [compact dropdown in Paper](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1/aZL) beside “Sort by” on desktop and below the result count alongside sorting on mobile. Use a native select labelled “Publication date” with “Any time” (default), “Past 3 days” and “Past 7 days”. Highlight active ranges in News Dispatch blue and keep the selected text visible.
- [x] In `src/App.tsx` and `src/index.css`, keep both controls mounted during range changes, loading, errors and empty filtered results. Revisit the current `sortedTerm` visibility check so filtering works before the first sort.
- [x] In `src/search/SearchFeedback.tsx`, announce the filtered count and range. For zero matches, offer “Clear date filter” and restore focus to the date select after clearing. Keep “Edit search” for unfiltered empty results.

#### Search and pagination

- [x] Define the allowed ranges in `src/search/parameters.ts`. In `src/search/useNewsSearch.ts`, apply a selection immediately to the submitted term. Preserve the draft and sort order. For a filtered search, capture one UTC end time when starting the search and reuse it across sorting, pagination and retries.
- [x] In `src/search/news.ts`, send the preset and end time to the proxy. In `server/news.ts`, validate both before fetching and derive the upstream `from` and `to` bounds for the full result set. “Any time” omits both parameters. Keep `language=en` and `pageSize=20` server-controlled.
- [x] Include the range and fixed end time in the query key, the cached first-page lookup in `startSearch` and the `Pagination` key. Cancel superseded requests, reset to page 1 and prevent a late response from appending stories or moving focus. Preserve fresh cache reuse for “Any time”.

#### Acceptance checks

- [x] In `server/news.test.ts`, fix the clock and verify exact UTC bounds for 3 days and 7 days, unchanged bounds on the next page and retry, no bounds for “Any time”, and rejection of malformed inputs before calling NewsAPI. Check English and page size in every mode.
- [x] In `src/search/useNewsSearch.test.tsx`, start loading page 2, change the range and verify cancellation, page 1 and isolation from stale results. Change sort and confirm the selected window remains fixed.
- [x] In `src/App.test.tsx`, submit “space”, type “weather” without submitting, then filter “space” to zero results. Clear the filter and verify “space” returns with the same sort, “weather” stays in the field and focus returns to “Publication date”. Check keyboard selection and readable labels at narrow widths in the browser.

Verified in Chromium at 320, 390 and 1440 pixels with keyboard and pointer input. A live seven-day request also passed through the development proxy.

### 3. Design favorite and visit states in Paper

Use the [article star and tabs](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1/a13C) for favorites. The [earlier visit history concept](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1/a13B) still illustrates the visit labels and clear history flow. Its publisher stars are retired.

Favorites and visits stay in this browser without additional NewsAPI calls. A favorite is an explicit choice. A visit records an attempt to open an article from News Dispatch, with no claim that the page loaded or the user read it.

- [x] Place one star button beside the open-article arrow. Use an outline by default and a filled blue star for a favorite article. Keep the existing top-right arrow dedicated to opening the article.
- [x] Show “Opened” on articles the user has opened. On other stories from the same publisher, show “Source visited” instead. Keep the star independent of both labels.
- [x] Check desktop and mobile layouts with long publisher names, missing dates and no image. Include a visible “Clear history” action with confirmation that explains favorites will be kept.

### 4. Establish identity and local storage

- [x] In `src/search/news.ts`, derive a source key from the article hostname, lowercased and stripped of a leading `www.`. Use the publisher name for display and fall back to the hostname. This groups articles consistently when NewsAPI omits source metadata. Other subdomains and separate domains remain distinct.
- [x] Derive an article key from the parsed URL without the fragment or known tracking parameters (`utm_*`, `gclid`, `fbclid`). Preserve other query parameters and leave the original link destination untouched.
- [x] Share favorites across results through a single hook in App. Validate the versioned browser-storage entry and keep toggles usable in memory when storage fails. Keep article previews in the existing saved-article storage entry so previous bookmarks carry over.
- [x] Store visits in a separate versioned entry. Keep the 500 most recently opened distinct articles with their source keys and last-opened times. Derive visited sources from retained visits. Reopening an article updates its timestamp. Keep search terms, summaries, images and article bodies out of visit storage.

### 5. Implement favorites and visit tracking

- [x] In `ArticleResult`, use a native toggle button with a stable accessible name such as “Favorite article” followed by the headline and `aria-pressed`. Toggling it updates the selected article and the count immediately without opening a dialog, changing sort order or refetching.
- [x] In `ArticleHeadline`, record a visit when the user activates “Open article” in the dialog. Opening the dialog, cancelling, pressing Escape and hovering must leave history unchanged.
- [x] Also record direct Ctrl/Cmd-click and middle-click opens on the headline or arrow while preserving native navigation. Leave context-menu actions untracked because News Dispatch cannot observe the chosen command. Keep the existing keyboard focus restoration.
- [x] Clear only News Dispatch visit records when the user confirms “Clear history”. Remove both visit labels immediately and keep favorites intact.

### 6. Verify before handoff

- [x] Verify that a star affects only that article, even for stories from the same publisher. Check that adding and removing favorites preserves loaded pages and makes no search request.
- [x] Verify favorite persistence across searches, sorting and reloads, and fallback with invalid or unavailable storage. Exercise keyboard and pointer toggles at 320, 390 and 1440 pixels with a long publisher name, missing dates and the globe thumbnail.
- [x] Verify that newly loaded articles reflect earlier visits. Opening one story marks it “Opened” and its sibling “Source visited”. A third story from another publisher stays unchanged. Removing the star preserves both visit states.
- [x] Test article URL variants, repeat visits, eviction, failed storage and visit persistence across searches, sorting and reloads. Verify that clearing history persists after reload and keeps favorites.
- [x] Check visit tracking in the browser, including the arrow, modified clicks, cancellation and narrow layouts. Run lint, formatting checks, tests and a production build. Record the implemented trade-offs in `DECISIONS.md`.

### 7. Search results and favorite articles

- [x] Design [desktop and mobile tabs in Paper](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1/a13C) with the favorite count, article star and empty list.
- [x] Make both tabs available before the first search. Preserve the draft, filters, sort and loaded pages on tab changes. Return to results when submitting a search.
- [x] Star individual stories. Restore the list in the same browser, most recently starred first, without another NewsAPI request. Validate stored data and handle unavailable storage.
- [x] Verify keyboard navigation, removal focus, the article confirmation dialog and narrow layouts. Cover persistence, distinct URL parameters and tracking variants in tests.

### 8. History tab

- [x] Design [History on desktop and mobile in Paper](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1/a1AO). Show the tab only when there is at least one opened article. Keep the active tab when the first visit is recorded.
- [x] List distinct articles by most recent opening, with headline, publisher and local opening time. Reuse the article confirmation and original link. Reopening moves a story to the top. Show the stored URL for older entries that lack a headline.
- [x] Put “Clear history” only in History. On confirmation remove the tab and return to Search results. Keep favorites and the current search intact.
- [x] Verify the conditional tab, keyboard navigation, narrow layouts, reopening, reloads, existing records, unavailable storage and clearing from another window.

All planned implementation milestones are complete. Verified visit tracking with local sample stories at 320, 390 and 1440 pixels. The browser checks covered keyboard confirmation, the arrow, Command-click, middle-click, cancellation, reloads and clearing history with favorites. Automated tests also cover Ctrl-click, pagination, URL variants, storage failures and eviction.
