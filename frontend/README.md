# OutletPOS — Frontend

React + TypeScript app built with Vite. One app with two consoles (HQ and Outlet) behind a single login. Done so far: setup, theming, login, permission-based route guards and console shells; the pages come milestone by milestone.

```powershell
npm install
npm run dev     # http://localhost:5173, proxies /api to VITE_API_PROXY_TARGET (default http://localhost:4000)
npm run build   # type-check + production build to dist/
npm run lint
npm test        # Vitest + Testing Library + MSW
```

Environment variables (see `.env.example`):
- `VITE_API_PROXY_TARGET`: where the dev server forwards `/api`.
- `VITE_API_BASE_URL`: API origin for production builds. Leave it empty in development.

Planned stack (milestone M6): TanStack Router + Query, Redux Toolkit + redux-persist, Tailwind v4 + Sera UI. Conventions are in `CLAUDE.md`.
