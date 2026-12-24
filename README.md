# VTS Reimagined prototype

This is a design prototype, not a production app. It runs on sample data and is hosted on GitHub Pages only so people can click through it. It is not connected to a real backend, and nothing here is meant to be deployed as is.

To use this work, the screens and the `src/api/` data layer need to be moved into the real Reimagined codebase and run in a proper environment (for example Reimagined on the acceptance environment), where they read real data. The "Doc vault and Abstraction: handing off to Reimagined" section below, and the Confluence pages it points to, describe how.

React 19, TypeScript, Vite, Tailwind v4 and shadcn on `@base-ui/react`. Deployed to GitHub Pages. The design system files are copied from Reimagined with provenance headers (synced at commit 149b3d52).

```bash
npm install
npm run dev        # http://localhost:5174/vts_lookfeel_nav_concept_1-0/
npm run build      # tsc -b && vite build
npm run lint:badges
npm run lint:data-layer
npm run lint:routes
```

## Versions (hash addresses)

- `#/complete` or `#/full-prototype`: the full prototype.
- `#/docs` or `#/doc-vault-only`: Doc vault and Abstraction only.
- Every URL carries `mode=full` or `mode=docs`.

## Doc vault and Abstraction: handing off to Reimagined

These pages read and write only through hooks in `src/api/`. Mock mode (default) serves the real wire shapes from in-memory stores. `VITE_API_MODE=live` calls the routes in `src/api/routes.ts`. Those are placeholders until an engineer fills them in (see the route key page in Confluence); `npm run lint:routes:live` fails while any placeholder is left.

The handoff documentation lives in Confluence (space TSP), as three pages titled "Doc vault and Abstraction: data layer", "handoff gaps" and "API verification".


Host app hook points (all in `src/api/`): `client.ts` (`http`, `ApiError`), `session.tsx` (`SessionProvider`), `uploads/file-uploader.ts` (`configureFileUploader`), `capabilities.ts` (fields hidden in live until the backend ships them).

## Rules for contributors

Design rules are in `VTS_DESIGN_RULES.md` and `VTS_DESIGN_PRINCIPLES.md`: shadcn components first, theme tokens only (no inline styles), sentence case copy, badge variants by role (`src/lib/badge-guide.ts`).
