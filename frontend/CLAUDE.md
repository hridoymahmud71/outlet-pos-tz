# Frontend — OutletPOS web app

Vite 6 + React 19 + TypeScript (strict). One app, two consoles: **HQ** (`/hq/*`) and **Outlet** (`/outlet/$outletSlug/*`), with a single login.
Planned stack (M6): TanStack Router (file-based) · TanStack Query · Redux Toolkit + redux-persist · axios · React Hook Form + Zod · Tailwind v4 + Sera UI · TanStack Table · Recharts · Tests: Vitest + React Testing Library + MSW, plus Playwright for the end-to-end sell flow.

## Commands
`npm run dev` (port 5173; proxies `/api` → `VITE_API_PROXY_TARGET`) · `npm run build` · `npm run lint`

## Where state lives (strict)
| State | Tool |
|---|---|
| Server data (products, sales, stock, reports) | TanStack Query. **Never copy it into Redux.** |
| Global, persisted (auth, POS carts, theme) | Redux Toolkit slices `authSlice`, `posSlice`, `uiSlice` + redux-persist |
| Shared by one page's child components | Context + `useReducer` per page |
| One component only | `useState` |
- **No prop drilling** past one level. Use page context instead: `pages/<Page>/{Page.tsx, <page>.context.tsx, <page>.reducer.ts}`, and the `use<Page>()` hook throws outside its provider.

## Routing & permissions
- Each route declares `staticData: { permission, nav }`. `beforeLoad` checks login, console and permission, and redirects to `/login` or `/forbidden`.
- Sidebars are generated from route `staticData`. Never hard-code menu items or role names; only permission codes are checked (`can('pos.sell')`).
- Outlet users may only open their own `$outletSlug`; HQ users may open any.
- Filters and pagination live in URL search params, validated with Zod.

## POS cart rules (posSlice, keyed by outletSlug)
- One active cart and **at most 5 held**. A 6th hold is blocked. Resume swaps a non-empty active cart into the hold slot.
- Send only `{product_slug, quantity}`. The server computes prices.
- `idempotency_key` is created at checkout, reused on retry, and cleared on any cart change.

## Styling (Tailwind v4 + Sera UI)
- Keep inline class lists to about 5 utilities. Longer ones become named classes in `src/styles/components.css` (`@layer components` + `@apply`) or a feature CSS file using `@reference`.
- Use semantic tokens only (`bg-primary`, `h-control`) defined with `@theme inline`. Each console sets its own values via `data-console="hq" | "outlet"`. Never use raw colour values in components.
- Use `cn()` (clsx + tailwind-merge) for conditional classes. Dark mode via `@custom-variant dark`.
- Sera UI components are copied into `src/components/ui/`, and we own and edit them.

## Conventions
- API types in `src/types/api.ts` mirror backend **snake_case**; no camelCase mapping layer.
- Every page has loading, empty and error states. 401 → logout; 403 → `/forbidden`; field errors (400) map to form fields.
- Env: `VITE_API_BASE_URL` (empty in dev), `VITE_API_PROXY_TARGET`. Never put secrets in `VITE_*` variables; they ship to the browser.
