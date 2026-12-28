# News Dispatch architecture decisions

## Scaffold choices

**One screen and one entry point.** Vite serves a React application with a single main landmark. The assessment has one search workflow, so component state is enough for form interactions. A second independently addressable screen would justify revisiting routing.

**Add UI primitives as the design calls for them.** Tailwind runs through the Vite plugin. The shadcn/ui configuration defines TypeScript aliases, neutral CSS tokens and Lucide icons. Adding individual primitives after Paper.design keeps the component inventory small. Copied components become application code that we maintain.

**Keep the build independent of credentials.** The application builds and its test suite runs without a NewsAPI account. For local integration, copy `.env.example` to `.env.local` and set `NEWSAPI_KEY`. The variable has no `VITE_` prefix because Vite exposes prefixed values to client code.

**Separate behavior checks from visual review.** Vitest and React Testing Library exercise the rendered DOM in jsdom. This makes request-state and keyboard tests repeatable. Layout, browser link gestures and visible focus still need a real-browser check.

## Feature architecture

| Decision                                                                     | Reason and trade-off                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Forward search through a fixed NewsAPI endpoint in Vite's development proxy. | The browser can use a same-origin URL while the server adds the API key. This suits a local assessment. Hosting the built site would also require a server-side endpoint.                                                                                           |
| Submit searches explicitly and request sorting from NewsAPI.                 | Submission limits calls while typing. Map relevance to `relevancy`, date to `publishedAt` and popularity to `popularity` so sorting covers the upstream result set.                                                                                                 |
| Use Fetch for transport and TanStack Query for server state.                 | A single QueryClient owns the in-memory cache. Include the trimmed term and sort in the key and pass the query signal to Fetch. Results stay fresh for five minutes. Retries are explicit and window focus does not trigger a fetch, keeping quota use predictable. |
| Keep each article destination in an anchor.                                  | Intercept an ordinary unmodified activation for confirmation, including Enter. Preserve the browser's handling of modified clicks, middle-click and the context menu. Those native paths can open a destination directly.                                           |
| Keep favorites and visits local.                                             | Separate browser storage entries let a reader clear visits while keeping favorites. Neither action makes a NewsAPI call.                                                                                                                                            |

## Search and article interactions

- **Home.** The News Dispatch heading links to `/`. A click or Enter returns to the initial search screen without a reload. This clears the draft, submitted query, sort and date filter while keeping the query cache, favorites and history. Enter moves focus to the search field. Tapping the link leaves the mobile keyboard closed. Modified link gestures keep their browser defaults.
- **Search.** Label the field “Search news”. Enter and Search submit the current text. The example topics are buttons that fill and submit a query. Clear empties the draft and focuses the field. Keep the last submitted results until the next submission.
- **Language.** The proxy sets `language=en` on every NewsAPI request. Filtering upstream keeps result counts and pagination consistent with the English-only search. News Dispatch relies on NewsAPI’s language classification.
- **Feedback.** Announce the submitted term and result count in a polite status region. Hide loading placeholders from assistive technology. Keep the query editable during a request. “Edit search” selects the text after no matches. “Try again” repeats the failed request after a connection error.
- **Sort.** Label the control “Sort by” at both widths. Offer Relevance (default), Newest first and Popularity. A native select exposes the current choice and uses the platform’s keyboard and selection behavior. Choosing another option reorders the submitted search even if the draft has changed. Escape closes the menu without changing the order and returns focus to the control.
- **Pagination.** The proxy validates a positive page number and fixes the page size at 20. A single infinite query owns the pages for each submitted term and sort order. Switching searches or sort orders starts at page one and can reuse its cached first page. Additional pages load only on request, which keeps API use predictable.
- **Result counts.** NewsAPI supplies the total. The footer counts distinct usable URLs in display order. A short raw page or reaching the upstream total ends pagination. Filtering invalid rows and repeated URLs can leave fewer than 20 new stories, especially when the feed changes between requests.
- **Load more.** Keep previous rows mounted during a request and retry only the failed page. Leave the button focusable while busy, announce the number added and focus the first new headline without scrolling if the reader stayed on the button. A provider pagination limit ends the list with an explanation.
- **Article images.** Show the local globe illustration when a thumbnail is missing, invalid or fails to load. Reserve the same space as a photo so headlines stay aligned. The illustration is decorative and has empty alt text.
- **Articles.** Keep the original URL on the headline link. A click or Enter opens a modal titled “Open article?” with the message “This article will open on {hostname} in a new tab. Your results will stay here.” Derive the hostname from the destination URL.
- **Confirmation.** A native modal dialog makes the rest of the page inert. The confirmation link carries the original URL and opens a new tab with opener isolation. Focus “Cancel” first and keep Tab and Shift+Tab inside the dialog. Cancel and Escape dismiss it without navigating. “Open article” opens the destination in a new tab so the search and scroll position survive. Close the dialog and return focus to the originating link on either path. Modified clicks, middle-click and context menus retain browser defaults.

## Publication date

The shortest preset is “Past 3 days” because the [NewsAPI Developer plan](https://newsapi.org/pricing) delays articles by 24 hours. The date filter applies to the submitted search. Typing a draft leaves that search in place. Choosing a preset or submitting a filtered search captures a UTC end time once. The proxy validates the preset and timestamp and subtracts exactly three or seven days to produce NewsAPI’s `from` and `to` bounds. A fixed window keeps retries, sort changes and subsequent pages on the same interval. A new filtered search gets a new window and therefore a separate cache entry. “Any time” carries no timestamp and can reuse its fresh first page.

The native date and sort selects stay mounted after submission. Clearing an empty date filter preserves the draft and sort and returns keyboard focus to the date select. The pagination footer belongs to the full query key so a request from a previous window cannot move focus into the new results.

## Favorite articles

One star beside each article’s open link adds or removes that story from **Favorite articles**. The star has a stable accessible name and exposes its state through `aria-pressed`. The identity key drops the URL fragment and known tracking parameters. Other parameters stay in the key so separate editions can be starred independently. The original link still opens through the confirmation dialog.

The search form stays above the tabs. Switching tabs preserves the draft, submitted query, date window, sort and pages in `useNewsSearch`. Submitting a search returns to Search results. Arrow keys, Home and End activate tabs. The favorites tab shows the most recently starred story first. Removing a row moves focus to a neighboring star or the empty panel.

Reuse `dispatch.savedArticles.v1` so previous bookmarks appear as favorites in the same browser without another NewsAPI request. Validate previews on read. Previews can become outdated and still depend on the publisher for thumbnails and full stories. If a write fails, keep the change in memory and warn the reader.

Publisher preferences in `dispatch.favouriteSources.v1` contain only hostnames. Leave that entry untouched because it cannot identify individual stories.

## Visit history

Both Search results and Favorite articles use the same visit history in App. “Opened” means the reader activated the confirmation link or opened the original link with Ctrl/Cmd-click or middle-click. News Dispatch cannot verify whether the publisher loaded the page or the reader read it. Hovering, dismissing a dialog and opening a context menu record nothing. The browser does not expose which context-menu command the reader chose.

Keep the 500 most recently opened distinct stories in `dispatch.visitHistory.v1`. Match visits with the same normalized URL key as favorites. Derive “Source visited” from retained stories, so the label disappears when the last visit to that publisher expires. Ignore a leading `www.` and keep other subdomains distinct. An opened story shows only “Opened”.

Show **History** once there is at least one visit. Each row shows the publisher, local opening time and headline. Reopening a story moves it to the top. Store the headline, publisher and original URL alongside the identity keys and timestamp so the list works after a reload without another NewsAPI request. Exclude search terms, summaries, images and article bodies. For older visits without headlines, display the stored URL. Only restore an original destination if it matches the normalized article key.

Keep **Clear history** inside the History panel. The confirmation focuses Cancel first. Clearing removes only the visit entry. When the tab disappears, select Search results and restore keyboard focus there. Other open News Dispatch windows refresh their history on browser storage changes. If saving or removing history fails, keep the change in memory and warn the reader that reloading may discard it.
