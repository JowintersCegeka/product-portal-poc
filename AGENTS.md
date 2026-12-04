# Product Portal Prototype Agent Guide

This repository is a static, single-page Q-Park Product Portal prototype. Preserve the existing architecture and extend it incrementally; do not introduce a framework or backend.

## Architecture

- `index.html` contains the application shell and loads `styles.css` and `app.js`.
- `app.js` owns mock data, HTML markup functions, routing, event binding, validation, and client-side state.
- `styles.css` contains all layout and component styling. Use existing CSS variables and class conventions.
- `assets/` contains logos, icons, flags, and decorative SVG assets.
- GitHub Pages deployment copies `index.html`, `app.js`, `styles.css`, and `assets/` unchanged.

Do not split this prototype into framework components or add a build tool unless explicitly requested.

## Navigation and Screens

Navigation is hash-based through `window.location.hash` and `hashchange`, with the central `render()` function in `app.js` choosing the screen.

Existing areas include:

- Permits: issued permits overview, permit details, and permit creation.
- Contracts: contracts overview, contract details, permit administrators, and a four-step contract creation flow.
- Products: products overview and a three-step product creation flow.
- Users: the Permit Administrators view; Residents and Employees are represented in data but are not the currently selected route implementation.

Contract creation steps use general information, facility mapping, policy mapping, and cancellation rules. Product creation uses general information, zone mapping, and permit administrators.

When adding a screen:

1. Inspect existing markup and binding functions before editing.
2. Add mock state and draft data in `app.js`.
3. Add a screen markup function and a dedicated event-binding function.
4. Register the hash route in `render()` and define invalid-state redirects.
5. Add a matching header or sidebar active state.
6. Reuse existing tables, cards, panels, forms, dialogs, and footers.

## Styling Conventions

- Use semantic, existing class names and CSS variables from `:root`.
- Preserve the Jost typeface, Q-Park red/blue/green palette, white surfaces, and bordered cards.
- Reuse existing responsive layouts and fixed header/toolbars.
- Use SVG assets from `assets/` rather than introducing ad hoc image or icon systems.
- Keep custom CSS local to the repository's existing style structure; do not recreate components already present in the prototype.

## Reusable Components

Prefer the existing implementations for:

- Header and primary navigation
- Contract and application sidebars
- Searchable tables and rows
- Status badges and Danish license plates
- Cards and detail grids
- Section dividers
- Form fields, dropdowns, radio cards, validation errors, and add controls
- Slide-out panels
- Confirmation dialogs
- Toast notifications
- Mapped facilities/zones, facility and zone editors, contacts, and administrator cards
- Step creation toolbars and fixed footers

These patterns are primarily implemented as markup functions in `app.js` with matching CSS in `styles.css`.

## QPDS and Third-Party UI

QPDS is preferred for genuinely matching components, but no QPDS package or component imports are currently integrated. Do not claim QPDS compliance or add a design-system dependency without repository evidence and explicit approval.

## Development Guidelines

- Preserve existing functionality and navigation behavior.
- Use mock data and in-memory draft state. Do not add backend, API, authentication, or persistence dependencies.
- Preserve Q-Park terminology and the existing static-site architecture.
- Make controls interactive and keyboard-accessible.
- Escape dynamic values rendered into HTML.
- Follow existing validation, disabled-state, toast, and redirect patterns.
- Keep changes focused; do not rewrite unrelated screens or assets.
- Verify changed routes, CRUD interactions, validation, panels, and responsive layout before completion.
- Do not modify or commit unrelated files.
