# FeedLog Main Feed Redesign — Creativity Scratchpad

## Locked
- Product: FeedLog (`@yunyun`) — personal Note + News archive & micro-feed
- Deliverable: Redesigned main Note & News feed
- Platforms: Both desktop (1280px) and mobile (390px)
- Core entities & flows: All / Note / News / Saved (`저장함`) filtering, search (`Note, News, 도메인, #태그 검색...`), sort (`최신순` / `조회순`), feed cards (type badge, date, views, title/summary, domain/tags, share/save), RSS, theme toggle, admin login (`어드민 로그인`)

## Open
- Visual direction (color palette, typography, surface shape) and feed layout/density.
- Cliché default to avoid: generic SaaS 3-column dashboard or heavy bordered boxes with floating glass orbs.

## Options

### Color
- Warm Editorial Paper (0.35): surface `#FAF7F2`, primary `#C2410C` (burnt terracotta), accent `#1E3A5F` (ink navy)
- Crisp Studio Ink (0.25): surface `#FFFFFF`, primary `#0F766E` (deep teal), accent `#D97706` (warm amber)
- Sage Archive (0.2): surface `#F4F6F3`, primary `#2D5A3C` (forest green), accent `#B45309` (ochre)
- Cool Slate Reader (0.1): surface `#F8FAFC`, primary `#2563EB` (cobalt blue), accent `#0D9488` (teal)
- High-Contrast Vermilion (0.1): surface `#FBFBFB`, primary `#DC2626` (crimson), accent `#1F2937` (charcoal)

### Typography
- Editorial Serif + Clean Sans (0.35): Noto Serif KR / Newsreader for headlines + Pretendard / Plus Jakarta Sans for body, strong 2.2x title-to-meta contrast
- Crisp Geometric Sans + Mono (0.3): Noto Sans KR / Space Grotesk for headlines + Inter for body + JetBrains Mono for dates/domains
- Humanist Reader Pair (0.2): Gowun Batang for Note quotes/titles + Noto Sans KR for UI + IBM Plex Mono for metadata
- Modernist Grotesk (0.15): Plus Jakarta Sans + Noto Sans KR across all levels with tight tracking and tabular numerals

### Shape
- Soft Tactile Cards (0.35): `rounded-2xl` (16px) cards, hairline 1px border, flat tinted surface elevation
- Crisp Architectural (0.3): `rounded-lg` (8px) cards, 1px crisp border, zero shadow, subtle hover fill
- Editorial List-First (0.2): `rounded-none` / `rounded-md` divider-separated stream, zero card boxes, pill badges
- Elevated Paper Sheets (0.15): `rounded-xl` (12px) cards, soft ambient shadow, borderless surface contrast

### Layout
- Asymmetric Two-Column Reader (0.4): Sticky slim left rail (220px) + wide 680px feed stream with inline search/sort bar; mobile collapses rail to top horizontal filter chips + compact header
- Top-Bar Editorial Stream (0.3): Centered single-column 760px feed with segmented type tabs + search bar at top, no left sidebar on desktop or mobile
- Split Archive + Quick Reader (0.2): Left category rail + center feed stream + right `#태그` / monthly archive index
- Magazine Grid + Stream (0.1): Top featured Note/News hero card above a two-column News/Note masonry grid

### Density
- Airy Editorial Rhythm (0.45): Generous 24px card padding, 16px stream gap, concise 2-line excerpt on News, full short paragraph on Note
- Compact Scannable Index (0.3): Tight 14px row padding, single-line metadata, high-signal list rows
- Balanced Journal (0.25): Medium 20px padding, clear typographic hierarchy, breathing room around domain previews

## Selected

- Color: Warm Editorial Paper: surface `#FAF7F2`, primary `#C2410C` (burnt terracotta), accent `#1E3A5F` (ink navy)
- Typography: Editorial Serif + Clean Sans: Noto Serif KR / Newsreader for headlines + Pretendard / Plus Jakarta Sans for body, strong 2.2x title-to-meta contrast
- Shape: Crisp Architectural: `rounded-lg` (8px) cards, 1px crisp border, zero shadow, subtle hover fill
- Layout: Magazine Grid + Stream: Top featured Note/News hero card above a two-column News/Note masonry grid
- Density: Airy Editorial Rhythm: Generous 24px card padding, 16px stream gap, concise 2-line excerpt on News, full short paragraph on Note
