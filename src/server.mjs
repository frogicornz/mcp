#!/usr/bin/env node
// Frogicornz MCP server: lets AI coding agents (Claude Code, Cursor, etc.) look up Frogicornz
// components, their props, usage examples and design rules.
// Component source is read from the buyer's own copy of the kit (FROGICORNZ_KIT_DIR); it is not bundled.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(join(here, "..", "data", "catalog.json"), "utf8"));
const tokens = JSON.parse(readFileSync(join(here, "..", "data", "tokens.json"), "utf8"));
const rules = readFileSync(join(here, "..", "data", "rules.md"), "utf8");
const VERSION = JSON.parse(readFileSync(join(here, "..", "package.json"), "utf8")).version;
const kitDir = process.env.FROGICORNZ_KIT_DIR ? resolve(process.env.FROGICORNZ_KIT_DIR) : null;

const Platform = z.enum(["web", "native", "vue", "svelte"]);
const LABEL = { web: "React + Tailwind", native: "React Native", vue: "Vue 3 + Tailwind (add-on)", svelte: "Svelte 5 + Tailwind (add-on)" };
const FENCE = { web: "tsx", native: "tsx", vue: "vue", svelte: "svelte" };
const text = (t) => ({ content: [{ type: "text", text: t }] });
const find = (name) => catalog.find((c) => c.name.toLowerCase() === String(name).toLowerCase());
const words = (s) => String(s).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
function distance(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase();
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const SYNONYMS = {
  invoice: ["line", "items", "money", "billing", "tax"], billing: ["pricing", "invoice", "plan", "money"], money: ["money", "currency", "price"],
  table: ["data", "table", "list", "sort"], list: ["data", "list", "table"], modal: ["dialog", "sheet"], popup: ["dialog", "popover", "sheet"],
  dropdown: ["menu", "select", "combobox"], toggle: ["switch", "segmented"], date: ["calendar", "date", "picker"], login: ["auth", "sign", "password"],
  signup: ["auth", "sign"], nav: ["sidebar", "tab", "bar", "header", "breadcrumbs"], navigation: ["sidebar", "tab", "bar", "header", "breadcrumbs"],
  chart: ["bar", "chart"], loading: ["skeleton", "progress"], notification: ["toast", "alert", "notification"], error: ["alert", "toast"],
  search: ["search", "command", "combobox", "quick"], kpi: ["stat", "card"], metric: ["stat", "card"], board: ["kanban"], todo: ["onboarding", "checklist", "kanban"],
  upload: ["file", "upload"], otp: ["code"], verify: ["code"], tags: ["tag"], settings: ["settings", "switch"], profile: ["account", "avatar"],
};

function score(entry, q) {
  const terms = words(q).flatMap((w) => [w, ...(SYNONYMS[w] ?? [])]);
  const p = Object.values(entry.platforms)[0];
  const hay = [...words(entry.name), ...words(entry.category), ...words(p.summary)];
  let s = 0;
  for (const t of terms) {
    if (words(entry.name).includes(t)) s += 5;
    else if (hay.includes(t)) s += 2;
    else if (hay.some((h) => h.startsWith(t) && t.length > 2)) s += 1;
  }
  return s;
}

const server = new McpServer(
  { name: "frogicornz", version: VERSION },
  {
    instructions:
      "Frogicornz is a UI kit for business apps (React + Tailwind and React Native, with Vue 3 and Svelte 5 add-ons). Pass platform vue or svelte when the project uses those. Before building UI, call get_design_rules once, " +
      "then use search_components or list_components to pick components and get_component for exact props and an example. " +
      "Prefer Frogicornz components over custom markup and only use the kit's tokens for color and spacing.",
  }
);

const FREE_WEB = new Set(["Alert", "Avatar", "Badge", "Button", "Card", "Checkbox", "EmptyState", "Input", "Progress", "RadioGroup", "Select", "Skeleton", "Switch", "Tabs", "Textarea", "Table", "Dialog", "Toast", "DatePicker", "Pagination", "SearchField", "Menu", "Tooltip", "Breadcrumbs", "Accordion", "Popover", "SegmentedControl", "Steps", "QuantityInput", "DetailList"]);

server.registerTool(
  "list_components",
  {
    title: "List Frogicornz components",
    description: "List every Frogicornz component with a one-line summary, its category and which platforms it supports (web = React + Tailwind, native = React Native, vue = Vue 3 add-on, svelte = Svelte 5 add-on). Optionally filter by platform or category.",
    inputSchema: { platform: Platform.optional(), category: z.string().optional().describe("e.g. forms, data display, navigation, overlays, feedback, business, layout, actions") },
    annotations: { readOnlyHint: true },
  },
  async ({ platform, category }) => {
    const rows = catalog
      .filter((c) => (!platform || c.platforms[platform]) && (!category || c.category === category.toLowerCase()))
      .map((c) => `- ${c.name} [${c.category}] (${Object.keys(c.platforms).join(", ")}): ${(c.platforms[platform ?? "web"] ?? Object.values(c.platforms)[0]).summary}`);
    return text(`${rows.length} components:\n${rows.join("\n")}`);
  }
);

server.registerTool(
  "search_components",
  {
    title: "Find the right Frogicornz component",
    description: "Find Frogicornz components for a UI need described in plain words, e.g. 'invoice with tax', 'sortable table with bulk actions', 'date input', 'login form', 'bottom navigation on mobile'. Returns the best matches with summaries.",
    inputSchema: { query: z.string().min(2), platform: Platform.optional(), limit: z.number().int().min(1).max(15).optional() },
    annotations: { readOnlyHint: true },
  },
  async ({ query, platform, limit = 6 }) => {
    const hits = catalog
      .filter((c) => !platform || c.platforms[platform])
      .map((c) => ({ c, s: score(c, query) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, limit);
    if (!hits.length) return text(`No component matched "${query}". Call list_components to browse everything.`);
    return text(hits.map(({ c }) => `- ${c.name} (${Object.keys(c.platforms).join(", ")}): ${(c.platforms[platform ?? "web"] ?? Object.values(c.platforms)[0]).summary}`).join("\n") +
      "\n\nCall get_component with a name for props and an example.");
  }
);

server.registerTool(
  "get_component",
  {
    title: "Get a Frogicornz component's props and example",
    description: "Get the exact TypeScript props, a usage example and where to import a Frogicornz component from, for web (React + Tailwind), native (React Native), vue (Vue 3) or svelte (Svelte 5). If FROGICORNZ_KIT_DIR points at the user's copy of the kit, set includeSource to also return the component's source.",
    inputSchema: { name: z.string().describe("Component name, e.g. DataTable, LineItems, Button"), platform: Platform.default("web"), includeSource: z.boolean().optional() },
    annotations: { readOnlyHint: true },
  },
  async ({ name, platform, includeSource }) => {
    const c = find(name);
    if (!c) {
      const close = catalog.map((x) => ({ x, d: distance(x.name, name) - score(x, name) })).sort((a, b) => a.d - b.d).slice(0, 3).map((h) => h.x.name);
      return text(`No component named "${name}". Did you mean: ${close.join(", ")}?`);
    }
    const p = c.platforms[platform];
    if (!p) return text(`${c.name} is not available for ${platform}. Available: ${Object.keys(c.platforms).join(", ")}.`);
    let out = `# ${c.name} (${LABEL[platform]})\n\n${p.summary}\n\nImport: import { ${c.name} } from "${p.importFrom}"\nFile in the kit: ${p.file}\n`;
    if (platform === "vue" || platform === "svelte") out += `The ${platform === "vue" ? "Vue" : "Svelte"} version is a $10 add-on: https://frogicornz.com/${platform}/\n`;
    if (p.props) out += `\n## Props\n\`\`\`ts\n${p.props}\n\`\`\`\n`;
    if (p.example) out += `\n## Example\n\`\`\`${FENCE[platform]}\n${p.example}\n\`\`\`\n`;
    if (platform === "web") {
      const slug = c.name.replace(/(?<!^)(?=[A-Z])/g, "-").toLowerCase();
      const free = FREE_WEB.has(c.name);
      out += `\n## Install with the shadcn CLI\n`;
      if (free) {
        out += `Free (MIT):\n\`\`\`sh\nnpx shadcn@latest add https://frogicornz.com/r/${slug}.json\n\`\`\`\nThis also adds the Frogicornz theme. Then import from "@/components/ui/fz-${slug}" and, on Tailwind v4, add @import "./frogicornz.css"; after @import "tailwindcss"; (details: https://frogicornz.com/shadcn/).\n`;
      } else {
        out += kitDir
          ? `From the user's kit:\n\`\`\`sh\nnpx shadcn@latest add ${join(kitDir, "registry", "theme.json")} ${join(kitDir, "registry", slug + ".json")}\n\`\`\`\nThen import from "@/components/ui/fz-${slug}".\n`
          : `Part of the paid kit (https://frogicornz.com). With the kit unzipped: npx shadcn@latest add ./frogicornz/registry/${slug}.json\n`;
      }
    }
    const others = Object.keys(c.platforms).filter((k) => k !== platform);
    if (others.length) out += `\nAlso available for: ${others.map((k) => `${k} (${LABEL[k]})`).join(", ")}.\n`;
    if (includeSource) {
      const f = kitDir && join(kitDir, p.file);
      out += f && existsSync(f)
        ? `\n## Source\n\`\`\`${FENCE[platform]}\n${readFileSync(f, "utf8")}\n\`\`\`\n`
        : `\n(Source not returned: set FROGICORNZ_KIT_DIR to the folder where you unzipped the Frogicornz kit.)\n`;
    }
    return text(out);
  }
);

server.registerTool(
  "get_design_rules",
  {
    title: "Frogicornz design rules",
    description: "Rules for building screens with Frogicornz: setup, tokens only (no hard-coded colors), one primary button per view, money and status conventions, accessibility requirements and mobile patterns. Read once before generating UI.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  async () => text(rules)
);

server.registerTool(
  "get_theme_tokens",
  {
    title: "Frogicornz design tokens",
    description: "Design tokens (spacing, radius, font sizes, control heights, motion) and the colors, fonts and radii of one of the five styles: ledger, linen, night, mint, studio.",
    inputSchema: { theme: z.enum(["ledger", "linen", "night", "mint", "studio"]).optional() },
    annotations: { readOnlyHint: true },
  },
  async ({ theme }) => {
    const { themes, ...base } = tokens;
    const out = theme ? { ...base, theme: { name: theme, ...themes[theme] } } : { ...base, themes: Object.keys(themes) };
    return text("```json\n" + JSON.stringify(out, null, 2) + "\n```");
  }
);

await server.connect(new StdioServerTransport());
