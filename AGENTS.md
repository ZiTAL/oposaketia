<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Scraper policy

Scheduled scrapers must start at an official listing, feed, or search and discover
new public employment calls without code changes. A notice, PDF, job title, year,
or fixed set of current calls is evidence for an inventory review, not a recurring
scraper. Keep verified historical calls in the catalogue, but do not poll a
single-call source after its application period closes. Document any missing or
blocked listing without claiming continuous coverage.
Register every reusable scraper in `scripts/recurring-sources.ts` so the
scheduled worker actually runs it.
