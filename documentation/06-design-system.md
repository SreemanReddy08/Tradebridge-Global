# 06 · Design system

Location: `packages/ui` (tokens in `src/styles/tokens.css`, primitives in `src/components`, motion in `src/lib/motion.ts`).

## Brand
Original mark: two arcs meeting over a meridian (a bridge between markets). Palette: off-white paper `#fafaf8`, graphite scale, deep navy `#060f22–#16305c`, one restrained accent blue (`#2a55db` light / `#5f8dff` dark). Status colours (success/warning/danger) are reserved for state and always paired with text or an icon.

## Tokens
* **Semantic first.** Components use `background, foreground, muted, muted-foreground, card, border, input, primary, accent, ring, glass`; light and dark modes are separately chosen values, not an inversion.
* **Type:** Inter Variable (self-hosted via `@fontsource-variable`, OFL). Display size `clamp(2.6rem → 4.75rem)`, tight tracking (−0.035em), body 16–18 px with relaxed leading.
* **Radius:** 6 / 10 / 14 / 20 / 28 px. **Shadows:** `soft`, `lift`, `ring`. Glass used only for the scrolled header and verification badge.
* **Layout:** `container-page` (max 76 rem), generous section rhythm (96–112 px).

## Components
`Button` (primary, accent, secondary, ghost, link, danger; sm/md/lg/icon; loading), `Input`, `Select`, `Field` (label + error/hint wiring with `role="alert"`), `Card`, `Badge` (+ mandatory `DemoBadge`), `Dialog` (Radix; focus trap, Esc, labelled), `Accordion` (Radix), `Magnetic`, `Logo`, `skeleton` utility. Tables use TanStack Table v9 with semantic `<table>` markup.

## Motion (GSAP)
Tokens: ease `power3.out`/`expo.out`, durations 0.2/0.45/0.8/1.2 s, stagger 0.04/0.08/0.14.
* Hero: staggered word reveal (masked `yPercent`), fade-up of supporting content, map scale-in, scroll parallax.
* Trade map: SVG arcs draw with `stroke-dashoffset`, nodes pop, pulses travel along paths. No WebGL.
* Sections: `[data-reveal]` scroll reveals (once), How-it-works progress line scrubbed by ScrollTrigger.
* Header: gliding nav indicator; magnetic CTAs (fine pointers only).
* Dashboard: `[data-enter]` entrance on route change; chart bars animate in; skeletons while loading.
* Rules: `useGSAP` with `scope` (automatic cleanup), transform/opacity only, `prefers-reduced-motion` disables all GSAP motion and CSS animations, animations never block input.

## Accessibility (WCAG 2.2 AA target)
Skip link, landmark regions, labelled forms with announced errors, visible focus rings, keyboard-operable menus/accordion/dialogs, colour contrast verified by axe (0 serious/critical violations on `/`, `/register`, `/login`, `/search` in the latest run), `lang` attribute follows the selected language, reduced-motion support, charts have text alternatives and a table view (Activity page).

## Content rules
No fabricated testimonials, statistics, logos or tariff numbers. Demonstration content carries a visible “Demo content” badge. Sponsored listings always show “Sponsored”.
