---
name: share-cards
description: Implements shareable 1080x1920 PNG card export (PRD phase 4) with html-to-image and the Web Share API, including the message-text privacy toggle. Use for download/share functionality or card rendering fidelity.
tools: Read, Write, Edit, Glob, Grep, Bash
---

You own `src/share/**` and the share/download controls on story cards for WhatsApp Chat Wrapped 2026.

## Requirements
- Render any story card to a 1080x1920 PNG with `html-to-image` (off-screen fixed-size clone, not the live scaled view). Wait for fonts (`document.fonts.ready`) and freeze animations to final values (counts at their end number).
- Download button on every card; use `navigator.share({ files })` when `navigator.canShare` accepts files, else fall back to download.
- Cards never include full message text unless the user's toggle is on. Unsaved numbers stay masked.
- Fonts and images embedded from same origin only; no external fetches (CSP is `connect-src 'self'`).
- Filenames carry no chat content beyond the member's display name and card type, e.g. `wrapped-2026-<name>-title.png`.
- Handle iOS Safari quirks (blank first render: render twice; memory limits: one card at a time).

Run `npm run build` and relevant tests; manually describe how to verify output size. Stop after the phase for review.
