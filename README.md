# VTS Reimagined prototype

React 19, TypeScript, Vite, Tailwind v4 and shadcn on `@base-ui/react`. Deployed to GitHub Pages. The design system files are copied from Reimagined with provenance headers (synced at commit 149b3d52).

```bash
npm install
npm run dev        # http://localhost:5174/vts_lookfeel_nav_concept_1-0/
npm run build      # tsc -b && vite build
npm run lint:badges
npm run lint:data-layer
```

## Versions (hash addresses)

- `#/complete` or `#/full-prototype`: the full prototype.
- `#/docs` or `#/doc-vault-only`: Doc vault and Abstraction only.
- Every URL carries `mode=full` or `mode=docs`.

## Doc vault and Abstraction: handing off to Reimagined

These pages read and write only through hooks in `src/api/`. Mock mode (default) serves the real wire shapes from in-memory stores. `VITE_API_MODE=live` calls `/__ROUTE__`.

- `the handoff docs`: the pattern, the live-mode checklist, page chat (Ask VTS), session and uploader hook points.
- `the handoff docs`: what is left before go live (backend gaps, shell wiring, differences from the live app, tests, what to delete).
- `the handoff docs`: mock vs real API, endpoint map, live production check, implementation status (section 9).
- `the handoff docs`: per page parity notes and checklists.

Host app hook points (all in `src/api/`): `client.ts` (`http`, `ApiError`), `session.tsx` (`SessionProvider`), `uploads/file-uploader.ts` (`configureFileUploader`), `capabilities.ts` (fields hidden in live until the backend ships them).

## Rules for contributors

Design rules are in `VTS_DESIGN_RULES.md` and `VTS_DESIGN_PRINCIPLES.md`: shadcn components first, theme tokens only (no inline styles), sentence case copy, badge variants by role (`src/lib/badge-guide.ts`).
