# Dispatch architecture decisions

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
| Defer persistent preferences.                                                | Favorite sources and reading history can use browser storage if time permits. Device-local data is sufficient for a single-user assessment.                                                                                                                         |

## Search and article interactions

- **Search.** Label the field “Search news”. Enter and Search submit the current text. The example topics are buttons that fill and submit a query. Clear empties the draft and focuses the field. Keep the last submitted results until the next submission.
- **Feedback.** Announce the submitted term and result count in a polite status region. Hide loading placeholders from assistive technology. Keep the query editable during a request. “Edit search” selects the text after no matches. “Try again” repeats the failed request after a connection error.
- **Sort.** Label the control “Sort by” at both widths. Offer Relevance (default), Newest first and Popularity. A native select exposes the current choice and uses the platform’s keyboard and selection behavior. Choosing another option reorders the submitted search even if the draft has changed. Escape closes the menu without changing the order and returns focus to the control.
- **Articles.** Omit missing images and let the headline use the available width. Keep the original URL on the headline link. A click or Enter opens a modal titled “Open article?” with the message “This article will open on {hostname} in a new tab. Your results will stay here.” Derive the hostname from the destination URL.
- **Confirmation.** A native modal dialog makes the rest of the page inert. The confirmation link carries the original URL and opens a new tab with opener isolation. Focus “Cancel” first and keep Tab and Shift+Tab inside the dialog. Cancel and Escape dismiss it without navigating. “Open article” opens the destination in a new tab so the search and scroll position survive. Close the dialog and return focus to the originating link on either path. Modified clicks, middle-click and context menus retain browser defaults.
