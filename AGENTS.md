# Working on News Dispatch

Use PLAN.md to choose the next assessment task. Design the interface in Paper.design before implementing search or adding shadcn/ui components. Read DECISIONS.md when changing request handling, state ownership, or link behavior.

## Engineering conventions

- Use npm and update package-lock.json with dependency changes. Use `npm ci` to reproduce the locked installation and `npm run dev` to start Vite.
- Keep component state with the interaction that owns it. Put API calls in a small typed module when search is implemented. Introduce shared abstractions when there are concrete callers.
- Treat NewsAPI responses as external input. Handle missing article fields at the API boundary. Keep credentials in the server environment.
- Prefer native forms, labels and anchors. Give icon-only controls accessible names and preserve visible keyboard focus.
- Colocate behavior tests with their components. Use role and accessible-name queries, stub Fetch at the network boundary and give each query test a fresh QueryClient.
- Before handoff, run `npm run lint`, `npm run format:check`, `npm test` and `npm run build`. Record material changes to the trade-offs in DECISIONS.md.
