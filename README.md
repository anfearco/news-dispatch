<img src="./src/assets/news-globe.svg" width="112" align="right" alt="" />

# News Dispatch

I built News Dispatch for a frontend assessment. I wanted to make it easy to look up a topic, see what different publications are saying about it, and open a few articles without losing my place in the results.

I used React 19, TypeScript, Vite, and Tailwind CSS. The articles come from NewsAPI.

## Running News Dispatch locally

You’ll need npm, Node.js 24 or newer, and a [free NewsAPI key](https://newsapi.org/register). If you’re using Node.js 22, make sure you’re on 22.13 or higher.

```sh
git clone https://github.com/anfearco/news-dispatch.git
cd news-dispatch
npm ci
cp .env.example .env.local
```

Open `.env.local`, paste your key after `NEWSAPI_KEY=`, and save the file. Git ignores `.env.local`.

```sh
npm run dev
```

Open the URL Vite prints in the terminal, usually [http://localhost:5173](http://localhost:5173). If you change the key while the app is running, restart the dev server.

That’s all you need to run News Dispatch. I added a small [`/api/news` endpoint](server/news.ts) to Vite’s dev server to keep the API key out of the browser.

## A few things to try

If you follow F1 like I do, try **Formula 1** on the home screen.

- Choose **Past 3 days** and sort by **Newest first**. News Dispatch requests 20 English-language articles at a time. **Load more** adds to the list so you can keep scrolling.
- Start typing a different topic, but wait to hit Enter. You can still sort and filter the Formula 1 results without losing what you typed.
- Click a headline or the arrow next to it. You’ll see which site you’re about to visit. Press Escape to go back to the headline or choose **Open article** to read it in a new tab.
- Star an article and check **Favorite articles**. Once you’ve opened a story, you’ll also see **History**. Both lists are saved in your browser. Clearing your history keeps your favorites.
- Click **News Dispatch** at the top to go back home and start a new search. Your favorites and history stay put.

## How I approached it

I designed the desktop and mobile layouts for News Dispatch in Paper.design, [see design here,](https://app.paper.design/file/01MAX3T7P8HZ8MRH74MW8MEVX2/Pa1) before I started coding.

I used Codex to help break down the work, implement features, and write tests. I focused on search, error handling, and keyboard navigation first, then added favorites and history.

I kept the search form simple. You can type as much as you want without using up API requests. [TanStack Query](src/search/useNewsSearch.ts) treats results as fresh for five minutes. If **Load more** fails, you can retry just that page.

I originally had **Past 24 hours** in the publication date filter. When I tried it with “Colombian Coffee,” I got zero results. The [NewsAPI developer plan](DECISIONS.md#publication-date) delays articles by a day, so I changed it to **Past 3 days**. Sorting and loading more articles keep that same 72-hour window.

I kept the [headlines as links](src/search/ArticleHeadline.tsx) so you can still right-click to copy a URL or use Ctrl-click, Cmd-click, or middle-click to open a story directly. A regular click or Enter brings up the confirmation dialog.

I wrote more about these decisions, including how I handled missing article data and browser storage, in [DECISIONS.md](DECISIONS.md).

## Running the tests

I used Vitest and React Testing Library to cover things like a slow search finishing after a newer one, a failed request while loading more articles, and a browser blocking local storage. You don’t need an API key to run the tests.

```sh
npm test
```

## Optional build

If you’d like to build the app, run `npm run build`. It checks the TypeScript types and writes the frontend to `dist/`. The build doesn’t include the dev server’s `/api/news` endpoint, so use `npm run dev` to try live searches.
