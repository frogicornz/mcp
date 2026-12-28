# Frogicornz MCP server

Lets AI coding agents (Claude Code, Cursor, Windsurf, VS Code, Claude Desktop and any MCP client) use the [Frogicornz](https://frogicornz.com) UI kit correctly: they look up the right component, its exact props, a usage example and the kit's design rules instead of guessing.

Frogicornz: 50 components each for React + Tailwind, React Native, Vue 3 and Svelte 5 (the Vue and Svelte versions are $10 add-ons), for business apps (invoices, billing, data tables, kanban, calendar, settings), in five tested styles.

## Tools

| Tool | What it does |
|---|---|
| `search_components` | Find components for a need in plain words ("invoice with tax", "bottom navigation on mobile") |
| `list_components` | Everything, filterable by platform (`web`, `native`, `vue`, `svelte`) and category |
| `get_component` | Props (TypeScript), a usage example and import path; optionally the source from your copy of the kit |
| `get_design_rules` | Tokens only, one primary button per view, money and status conventions, accessibility rules |
| `get_theme_tokens` | Spacing, type, radius, motion and the colors of each style (ledger, linen, night, mint, studio) |

The server ships documentation only. To let agents read component source, point `FROGICORNZ_KIT_DIR` at the folder where you unzipped the kit.

## Setup

**Claude Code**
```bash
claude mcp add frogicornz -e FROGICORNZ_KIT_DIR=/path/to/frogicornz -- npx -y @frogicornz/mcp
```

**Cursor** (`.cursor/mcp.json`), **Windsurf**, **Claude Desktop** and other clients:
```json
{
  "mcpServers": {
    "frogicornz": {
      "command": "npx",
      "args": ["-y", "@frogicornz/mcp"],
      "env": { "FROGICORNZ_KIT_DIR": "/path/to/frogicornz" }
    }
  }
}
```

**VS Code** (`.vscode/mcp.json`):
```json
{ "servers": { "frogicornz": { "type": "stdio", "command": "npx", "args": ["-y", "@frogicornz/mcp"] } } }
```

Then ask your agent, for example: *"Using Frogicornz, build an invoices page with a searchable, sortable table, status badges and a New invoice button."*

## Install components with the shadcn CLI

`get_component` also returns the install command. The 30 free components install from the public registry:

```sh
npx shadcn@latest add https://frogicornz.com/r/button.json
```

Kit owners install the rest from the kit's `registry/` folder. Details: https://frogicornz.com/shadcn/

## Develop
```bash
npm install
npm run build   # regenerate data/catalog.json from the kit source
npm test        # starts the server and calls every tool
```
