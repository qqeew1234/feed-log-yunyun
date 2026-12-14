---
name: "FeedLog Editorial Paper"
description: "Warm editorial paper design system for FeedLog (@yunyun) Note + News archive with crisp architectural framing."
---

## Overview

FeedLog Editorial Paper pairs warm archival paper surfaces with burnt terracotta primary accents and ink-navy secondary tones. Built for focused reading and curation of short-form Notes and curated News links, the system balances literary serif headlines with clean humanist sans-serif UI copy and monospace metadata.

- **Brand Personality:** Thoughtful, archival, quiet, and deliberate.
- **Target Audience:** Personal knowledge curators, writers, and readers browsing `@yunyun`'s Note + News stream on desktop and mobile.
- **Design Style:** Crisp Architectural Minimalism — 1px hairline borders (`outline-variant`), zero drop shadows, flat tonal surface stepping, and generous editorial whitespace.

## Colors

The palette derives from burnt terracotta (`#C2410C`) and ink navy (`#1E3A5F`) anchored on warm archival paper (`#FFF8F6` / `#FFFFFF`). Primary terracotta marks active navigation, primary actions, and Note highlights; secondary ink navy distinguishes News badges, domain links, and filter states.

```yaml
colors:
  light:
    primary: "#9B2F00"
    on-primary: "#FFFFFF"
    primary-container: "#C2410C"
    on-primary-container: "#FFECE7"
    secondary: "#455F87"
    on-secondary: "#FFFFFF"
    secondary-container: "#B5D0FD"
    on-secondary-container: "#3E5980"
    tertiary: "#0051AF"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#0069DE"
    on-tertiary-container: "#ECF0FF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F6"
    on-background: "#261814"
    surface: "#FFF8F6"
    surface-dim: "#EED5CD"
    surface-bright: "#FFF8F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF1ED"
    surface-container: "#FFE9E3"
    surface-container-high: "#FCE3DB"
    surface-container-highest: "#F7DDD6"
    on-surface: "#261814"
    surface-variant: "#FFDBD0"
    on-surface-variant: "#59413A"
    outline: "#8D7168"
    outline-variant: "#E1BFB5"
    inverse-surface: "#3C2D28"
    inverse-on-surface: "#FFEDE8"
    inverse-primary: "#FFB59D"
  dark:
    primary: "#FFB59D"
    on-primary: "#5D1800"
    primary-container: "#C2410C"
    on-primary-container: "#FFECE7"
    secondary: "#ADC8F5"
    on-secondary: "#133155"
    secondary-container: "#2F4A70"
    on-secondary-container: "#9FBAE6"
    tertiary: "#ADC6FF"
    on-tertiary: "#002E69"
    tertiary-container: "#0069DE"
    on-tertiary-container: "#ECF0FF"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1D100C"
    on-background: "#F7DDD6"
    surface: "#1D100C"
    surface-dim: "#1D100C"
    surface-bright: "#463631"
    surface-container-lowest: "#170B08"
    surface-container-low: "#261814"
    surface-container: "#2A1C18"
    surface-container-high: "#352722"
    surface-container-highest: "#41312C"
    on-surface: "#F7DDD6"
    surface-variant: "#59413A"
    on-surface-variant: "#E1BFB5"
    outline: "#A88A81"
    outline-variant: "#59413A"
    inverse-surface: "#F7DDD6"
    inverse-on-surface: "#3C2D28"
    inverse-primary: "#AC3400"
```

## Typography

**Crimson Pro** brings literary editorial authority to featured headlines and Note titles, **Commissioner** delivers crisp legibility for UI controls and excerpts, and **Spline Sans Mono** handles dates, view counts, domains, and `#tags` with tabular alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Crimson Pro"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Crimson Pro"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Crimson Pro"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop uses a centered max-width reading frame (`1120px`) with a top global header, a featured Note/News hero band, and a two-column magazine grid below. Mobile collapses cleanly into a single-column stream with horizontal filter pills and `16px` page margins. A strict `4px` / `8px` spacing scale keeps card padding (`24px` on desktop, `16px` on mobile) and stream gaps (`16px`) aligned.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Flat architectural layering replaces drop shadows. Hierarchy is established by stepping between `surface` (`#FFF8F6`) and `surface-container-lowest` (`#FFFFFF`) framed by `1px` `outline-variant` borders (`#E1BFB5`), with subtle `surface-container-low` (`#FFF1ED`) hover fills on interactive rows and cards.

## Shapes

Crisp architectural corners (`8px` default on cards and inputs, `6px` on small badges/buttons, `9999px` on count pills and filter chips) keep the feed structured and editorial without feeling overly soft.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are immediate and restrained. Filter tabs, sort toggles, and card hover states respond within `120ms` using `ease-out` on color and opacity only. Nothing bounces or loops.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, concise, and personal — like a well-kept reading notebook. Avoid promotional hype or filler.
- **Terminology:** Keep FeedLog's exact Korean domain labels: `전체` (All), `Note` (short personal notes), `News` (curated links/articles), `저장함` (Saved), `최신순` (Latest), `조회순` (Most viewed), `공유` (Share), `저장` (Save), `관리자` / `어드민 로그인` (Admin).
- **Dates & numbers:** Use dot-separated dates (`2026.12.14`) and `tabular-nums` for view counts and archive totals.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
