<div align="center">
  <h1><img src="public/favicon.svg" width="40" height="40" alt="Facet icon" align="absmiddle"> Facet 琢面</h1>
  <p><strong>English</strong> · <a href="README.zh-CN.md"><strong>简体中文</strong></a></p>
  <p><strong>Editable cards, posters, and slide decks — by hand in the browser, or with AI via MCP.</strong></p>
  <p>AI tools build real layers using the same document schema, Chrome layout checks, and export engine as the editor. Fix a typo or nudge a headline yourself instead of regenerating a flat PNG.</p>
  <p>
    <a href="https://facet.pages.dev"><strong>Live Demo</strong></a> ·
    <a href="https://facet.pages.dev/en/">Product Page</a> ·
    <a href="docs/mcp.en.md">MCP Guide</a> ·
    <a href="docs/deployment.en.md">Self-Host</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
  <p>
    <a href="CHANGELOG.md"><img src="https://img.shields.io/github/v/tag/ZhuXingcai/Facet?label=version&amp;color=e2570f" alt="Facet version"></a>
    <a href="https://github.com/ZhuXingcai/Facet/actions/workflows/ci.yml"><img src="https://github.com/ZhuXingcai/Facet/actions/workflows/ci.yml/badge.svg" alt="GitHub CI"></a>
    <a href="https://www.npmjs.com/package/facet-mcp"><img src="https://img.shields.io/npm/v/facet-mcp?label=facet-mcp&amp;color=cb3837" alt="facet-mcp on npm"></a>
    <a href="https://facet.pages.dev"><img src="https://img.shields.io/badge/demo-online-2f855a" alt="Live demo"></a>
    <a href="https://glama.ai/mcp/servers/ZhuXingcai/Facet"><img src="https://glama.ai/mcp/servers/ZhuXingcai/Facet/badges/score.svg" alt="Facet MCP server on Glama"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-555555" alt="MIT license"></a>
  </p>
</div>

![The Facet freeform canvas in English: a 3-slide Q3 Product Review keynote with its headline selected next to a live bar chart and the top toolbar showing font, size, alignment, opacity, position and layer stacking](docs/assets/freeform-canvas-en.webp)

<p align="center"><strong>106</strong> templates · <strong>22</strong> MCP tools · <strong>10</strong> preset sizes · <strong>MIT</strong> licensed</p>

## Quick start

- **Browser**: open the [live demo](https://facet.pages.dev) — no account required, saves in your browser, switches between English and Chinese at the top right.
- **Claude Code / Codex**:
  ```bash
  claude mcp add facet -- npx -y facet-mcp
  ```
- **Grok Build (formerly Cursor) / Claude Desktop / Trae / Cherry Studio / Qoder / CodeBuddy** (any stdio MCP client):
  ```json
  {
    "mcpServers": {
      "facet": { "command": "npx", "args": ["-y", "facet-mcp"] }
    }
  }
  ```
- **Shell / CI** (bundled `facet` CLI):
  ```bash
  npx -y --package=facet-mcp facet poster \
    --template og-card-freeform \
    --title "Editable Cards For AI Agents" \
    --out ./out
  ```

Requires **Node.js 22+** and a local **Google Chrome** installation for headless checks and exports.

## Why editable output matters

1. **Same layers, human or AI**: MCP tools produce real text, shape, chart, table, and SVG path nodes rather than flattened images. `open_in_editor` hands the exact document to your browser so you can tweak the last 10% by hand.
2. **Real Chrome layout checks**: `check_document` renders with the actual export fonts and flags clipped glyphs, overlapping text, low contrast (<4.5:1), leftover placeholder copy, and unintentional empty bands. With `fix: true`, overflowing text shrinks automatically.
3. **Zero lock-in**: open JSON format, runs offline in the browser, or self-hosts as one Docker container (Fastify + SQLite) when you want accounts, cross-device sync, and mobile share links.

## Made with Facet MCP

### Built from templates in one CLI/MCP call

<p align="center">
  <img src="docs/assets/showcase-ink-salon-en.webp" width="31%" alt="Song-Dynasty ink mountains poster rendered via Facet with ink-salon-freeform">
  <img src="docs/assets/showcase-sonic-art-en.webp" width="31%" alt="Chromatic audiovisual festival poster rendered via Facet with sonic-art-freeform">
  <img src="docs/assets/showcase-kinetic-type-en.webp" width="31%" alt="Tokyo TDC Op-Art kinetic typography poster rendered via Facet with kinetic-type-freeform">
</p>

<p align="center">
  <img src="docs/assets/showcase-vinyl-en.webp" width="31%" alt="Vinyl record sleeve playlist cover rendered via facet CLI with vinyl-cover-freeform">
  <img src="docs/assets/social-preview.png" width="62%" alt="Die-cut admission ticket banner rendered via facet CLI with event-banner-freeform">
</p>

Pure-vector Song-Dynasty ink mountains (`ink-salon-freeform`), chromatic audiovisual festival (`sonic-art-freeform`), Op-Art kinetic type (`kinetic-type-freeform`), vinyl sleeve (`vinyl-cover-freeform`), and die-cut ticket (`event-banner-freeform`)—zero raster images, every path and layer live in the editor.

### Multi-page decks & editable charts in one call

<p align="center">
  <img src="docs/assets/showcase-deck-spotlight-en.webp" width="96%" alt="Three-slide 16:9 Q3 Product Review keynote generated via Facet MCP using spotlight-freeform: Swiss cover, takeaway slide, and live vector bar chart">
</p>

<p align="center">
  <img src="docs/assets/showcase-deck-blueprint-en.webp" width="96%" alt="Four-card 3:4 Studio Build Budget deck generated via Facet MCP using blueprint-freeform: drafting cover, live donut ring chart, numbered rules, and approved stamp closing">
</p>

Built with `create_document_from_content` and `check_document(fix: true)`—a 16:9 Swiss keynote (`spotlight-freeform`) with a live bar chart and a 3:4 drafting blueprint deck (`blueprint-freeform`) with a live ring chart and automatic page layouts (cover, statement, chart, list, closing). Grab [docs/assets/blueprint-deck-en.json](docs/assets/blueprint-deck-en.json) and drag it into **My projects** to edit any chart value, bar color, or text layer in the browser.

## Two workspaces, one editor

### Freeform canvas

Click any element and edit it directly on the page. Multi-page designs can mix different canvas sizes inside one file.

- **Text & fonts**: inline bold, color, highlight, underline, strikethrough, and per-word font size. Includes 16 text styles (neon, outline, 3D, marker, label backgrounds) and custom font imports (`TTF / OTF / WOFF / WOFF2`) used in both canvas and export.
- **Images**: drag inside the frame or pull the eight crop handles to reframe, add rounded corners, frames, and filters. Self-hosted instances also search commercial-safe stock photos directly in the drawer.
- **Vector & data**: 97 searchable line icons, 48 hand-drawn lines, stickers and labels, editable tables, timelines, QR codes, and bar/ring/line/radar charts (paste whole columns from a spreadsheet).
- **Global styling**: swap the palette or font pairing across an entire deck in one click, or use "Replace all" on any single color or font.
- **Layers & export**: rename, group, lock, hide, and export as PNG, JPG, PDF, ZIP, one stitched long image, or a 3×3 WeChat Moments grid.

### Markdown long reads

Paste Markdown on the left and watch it paginate live to RedNote, Weibo, or X/Twitter card dimensions on the right.

- Use `---` for manual breaks; headings never strand alone at the bottom of a card.
- Tall quotes, code blocks, and tables split cleanly across pages at measured boundaries (continuation tables repeat their header row).
- Images always stay uncropped and scale down when taller than a card; drag handles resize pasted images directly in the preview.
- Switch between 9 looks (Column, Notes, Letter, Midnight, Aurora, Doc, Rice paper, Swiss, Journal) without touching your Markdown text.

![The Facet Markdown workbench in English: Markdown source on the left, the nine long-read looks popover open, and the Midnight look paginated on the right](docs/assets/markdown-looks-en.webp)

## Templates

**106 templates, all maintained in this repository.**

- **9 Markdown looks** for auto-paginated long reads.
- **10 three-page deck series** on the freeform canvas: Editorial, Checklist, Signal, Night Flight, Brutalist, Blueprint, the 16:9 presentation decks Spotlight, Thesis defense, and Founder Pitch, plus the 4:5 LinkedIn Carousel. When MCP builds a deck, inner pages adapt automatically into statement, list, data, or closing layouts.
- **87 single-page templates** in 10 sizes: RedNote `3:4`, story `9:16`, square `1:1`, landscape `16:9`, WeChat header `2.35:1`, A4 portrait and landscape, `3×3` Moments grid, Open Graph `1.91:1` (`1200×630`), and portrait `4:5` (`1080×1350`). Pure-vector centerpiece event posters (Risograph jazz, concrete architecture biennale, 35mm cinema, Op-Art kinetic type, Song ink salon, sonic art), OG previews, Bento grids, release notes, pricing tables, architecture diagrams, YouTube thumbnails, product launches, menus, certificates, résumés, festivals, and invitations.

Templates automatically prioritize your active UI language (English or Chinese) while keeping all 106 searchable by name, tag, use, size, style, color, or favorites—and showcase templates switch their sample copy to English automatically in English mode. Want to add a layout? Send a PR following [docs/templates.md](docs/templates.md).

![The Facet template center in dark mode showing 106 templates (9 Markdown Cards, 97 Freeform): search, use-case categories, filters by size, style and colour, and centerpiece event posters rendered in English at their true aspect ratios](docs/assets/template-center-en.webp)

## MCP automation

`facet-mcp` is published on npm with 22 tools, 4 built-in prompts (`make_card_deck`, `make_poster`, `markdown_to_cards`, `html_to_editable_design`), 7 read-only schema/asset resources, and the `facet` CLI. It is listed in the official MCP Registry as `io.github.zhuxingcai/facet`, and this repo ships an Agent Skill at [skills/facet/SKILL.md](skills/facet/SKILL.md).

| Core tool | What it does |
| --- | --- |
| `list_templates` | Browse templates by size, kind, or keyword; fetch exact slot capacities by ID |
| `create_document_from_content` | Build a full card deck from structured content, replacing all sample text |
| `create_poster_from_content` | Fill any single-page template (OG card, launch banner, poster, menu, chart) |
| `create_document_from_html` | Render custom HTML/CSS in a sandboxed browser and convert it into editable layers |
| `check_document` | Measure every page in headless Chrome for overflow, overlap, contrast, and empty bands (`fix: true` auto-fits text) |
| `render_document` | Export PNG, JPG, multi-page PDF, stitched long image, or 3×3 grid with visual preview thumbnails |
| `open_in_editor` | Open the document in Facet's browser editor for manual polish |

Repeated checks and renders reuse a warm Chromium process (with an isolated `BrowserContext` per call) and cache Google Fonts locally. Full tool reference, environment variables, and security notes live in the [MCP Guide](docs/mcp.en.md).

## Use and deploy

### Online

Open the [live demo](https://facet.pages.dev) with zero setup—work stays in your browser. Or deploy your own static instance to Vercel in one click (no environment variables needed):

<a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZhuXingcai%2FFacet"><img src="https://vercel.com/button" alt="Deploy with Vercel"></a>

### Docker (full app + accounts + share links)

Deploy the Fastify + SQLite backend with bundled Chromium rendering in one container (`ghcr.io/zhuxingcai/facet`, `linux/amd64` and `linux/arm64`). `.env.example` pins a published release via `FACET_VERSION`:

```bash
git clone https://github.com/ZhuXingcai/Facet.git
cd Facet

cp .env.example .env
JWT_SECRET="$(openssl rand -hex 32)"
sed -i "s/^JWT_SECRET=.*/JWT_SECRET=${JWT_SECRET}/" .env
unset JWT_SECRET

docker compose pull
docker compose up -d --no-build
curl -f http://127.0.0.1:8080/api/health
```

When health checks return `{"ok":true}`, open `http://<server>:8080`. Domains, HTTPS (Caddy/Nginx), backups, upgrades, and stock photo keys are covered in the [Deployment Guide](docs/deployment.en.md).

### Where your work lives

The live demo and local dev runs use local mode (`LocalStore`): accounts and designs stay in the current browser and are cleared with site data. Self-hosted deployments use server mode (`RemoteStore`): accounts, designs, and uploads live on your server and sync across devices. The two modes are separate; switching modes does not move existing accounts, designs, or images.

## Local development

Requires Git, Node.js 22+, and npm (no backend needed):

```bash
git clone https://github.com/ZhuXingcai/Facet.git
cd Facet
npm ci
npm run dev
```

See [docs/development.md](docs/development.md) for test commands, local server pairing, and storage internals.

## Documentation

- **English**: [MCP Guide](docs/mcp.en.md) · [Docker Deployment](docs/deployment.en.md) · [Agent Skill](skills/facet/SKILL.md) · [Product Page](https://facet.pages.dev/en/)
- **中文文档**: [MCP 自动化接口](docs/mcp.md) · [Docker 部署与维护](docs/deployment.md) · [开发指南](docs/development.md) · [贡献模板](docs/templates.md) · [自由画布数据模型](docs/freeform-editor.md) · [后端接入方案](docs/backend-plan.md) · [更新日志](CHANGELOG.md)

Built with React, TypeScript, Vite, Fastify, and SQLite. Released under the [MIT](LICENSE) license ([Third-Party Notices](THIRD_PARTY_NOTICES.md)).
