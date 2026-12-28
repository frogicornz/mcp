// Builds data/catalog.json from the kit's source: component names, summaries, props and
// usage examples for web (React + Tailwind) and mobile (React Native).
// The catalog holds documentation only; component source stays in the buyer's copy of the kit.
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const kit = join(here, "..", "..", "..");
const PLATFORMS = {
  web: { dir: join(kit, "web/src/components"), demo: join(kit, "web/demo/App.tsx"), importFrom: "./components (copy web/src/components into your app)" },
  native: { dir: join(kit, "mobile/src/components"), demo: join(kit, "mobile/preview/Preview.tsx"), importFrom: "./frogicornz (copy mobile/src into your app)" },
};

const CATEGORY = {
  Button: "actions", Menu: "actions", AccountMenu: "navigation", CommandPalette: "navigation", QuickSearch: "navigation",
  Input: "forms", Select: "forms", Checkbox: "forms", Textarea: "forms", RadioGroup: "forms", MoneyField: "forms", DatePicker: "forms",
  Switch: "forms", SearchField: "forms", Combobox: "forms", TagInput: "forms", QuantityInput: "forms", CodeInput: "forms",
  FileUpload: "forms", AuthForm: "forms", PasswordInput: "forms", SegmentedControl: "forms",
  Card: "layout", SettingsSection: "layout", SettingsPage: "layout", SettingsRow: "layout", Accordion: "layout", Sheet: "overlays",
  Dialog: "overlays", Popover: "overlays", Tooltip: "overlays", Hint: "overlays", ToastProvider: "feedback", useToast: "feedback",
  Alert: "feedback", Progress: "feedback", Skeleton: "feedback", SkeletonList: "feedback", EmptyState: "feedback", Badge: "data display",
  Table: "data display", DataTable: "data display", DataList: "data display", StatCard: "data display", Avatar: "data display",
  BarChart: "data display", Timeline: "data display", DetailList: "data display", NotificationList: "data display", Calendar: "data display",
  Kanban: "data display", useCommandShortcut: "navigation", LineItems: "business", PricingTable: "business", OnboardingChecklist: "business",
  Tabs: "navigation", Pagination: "navigation", Sidebar: "navigation", TabBar: "navigation", Header: "navigation", Breadcrumbs: "navigation", Steps: "navigation",
};

function docAbove(src, idx) {
  const before = src.slice(0, idx).trimEnd();
  if (!before.endsWith("*/")) return "";
  const start = before.lastIndexOf("/**");
  if (start < 0) return "";
  return before.slice(start + 3, -2).split("\n").map((l) => l.replace(/^\s*\*\s?/, "")).join(" ").replace(/\s+/g, " ").trim();
}

function blockFrom(src, start) {
  // Returns the text of a { ... } block that begins at or after `start`.
  const open = src.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  return "";
}

function exportedTypes(src) {
  const out = [];
  const re = /export (interface|type) (\w+)/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[1] === "interface") out.push(blockFrom(src, m.index).replace(/^export /, ""));
    else { const end = src.indexOf(";\n", m.index); out.push(src.slice(m.index, end + 1).replace(/^export /, "")); }
  }
  return out;
}

function usage(demo, name) {
  if (!demo) return "";
  const re = new RegExp(`<${name}[\\s>]`);
  const m = re.exec(demo);
  if (!m) return "";
  let i = m.index, depth = 0, inBrace = 0;
  for (; i < demo.length; i++) {
    const c = demo[i];
    if (c === "{") inBrace++;
    else if (c === "}") inBrace--;
    else if (!inBrace && demo.startsWith("/>", i) && depth === 0) { i += 2; break; }
    else if (!inBrace && demo.startsWith(`</${name}>`, i)) { i += name.length + 3; break; }
    else if (!inBrace && c === ">" && depth === 0 && demo[i - 1] !== "=") { depth = 1; }
  }
  const lines = demo.slice(m.index, i).split("\n");
  const indent = Math.min(...lines.slice(1).filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length), 99);
  const text = [lines[0], ...lines.slice(1).map((l) => l.slice(Math.min(indent, l.match(/^\s*/)[0].length)))].join("\n");
  return lines.length > 18 ? text.split("\n").slice(0, 18).join("\n") + "\n  …" : text;
}

const catalog = {};
for (const [platform, cfg] of Object.entries(PLATFORMS)) {
  const demo = existsSync(cfg.demo) ? readFileSync(cfg.demo, "utf8") : "";
  for (const file of readdirSync(cfg.dir).filter((f) => f.endsWith(".tsx"))) {
    const src = readFileSync(join(cfg.dir, file), "utf8");
    const types = exportedTypes(src);
    const re = /export (?:function (\w+)|const (\w+)\s*=\s*forwardRef)/g;
    let m;
    while ((m = re.exec(src))) {
      const name = m[1] || m[2];
      if (!/^[A-Z]|^use[A-Z]/.test(name)) continue;
      const entry = (catalog[name] ??= { name, category: CATEGORY[name] ?? "other", platforms: {} });
      entry.platforms[platform] = {
        summary: docAbove(src, m.index),
        file: `${platform === "web" ? "web/src/components" : "mobile/src/components"}/${file}`,
        props: types.filter((t) => t.includes(`${name}Props`) || types.length === 1 || !/Props\b/.test(t.split(/[\s{=]/)[1] ?? "")).join("\n\n"),
        example: usage(demo, name),
        importFrom: cfg.importFrom,
      };
    }
  }
}
// Vue 3 and Svelte 5 add-ons: single-file components.
const SFC = {
  vue: { dir: join(kit, "vue/src/components"), ext: ".vue", demo: join(kit, "vue/demo/App.vue"), importFrom: "./components/fz (copy vue/src/components into your app)" },
  svelte: { dir: join(kit, "svelte/src/components"), ext: ".svelte", demo: join(kit, "svelte/demo/App.svelte"), importFrom: "$lib/fz (copy svelte/src/components into your app)" },
};
function sfcProps(src, platform) {
  const out = exportedTypes(src);
  if (platform === "vue") {
    const m = /defineProps<([\s\S]*?)>\(\)/.exec(src);
    if (m) out.push(`props: ${m[1].trim()}`);
    for (const d of src.match(/const \w+ = define(?:Model|Emits)[^\n]*/g) ?? []) out.push(d.replace(/^const \w+ = /, ""));
  } else {
    const m = /let \{[\s\S]*?\}:\s*([\s\S]*?)\s*=\s*\$props\(\);/.exec(src);
    if (m) out.push(`props: ${m[1].trim()}`);
    const b = src.match(/(\w+) = \$bindable/g);
    if (b) out.push(`bindable: ${b.map((x) => x.split(" ")[0]).join(", ")}`);
  }
  return out.join("\n\n");
}
for (const [platform, cfg] of Object.entries(SFC)) {
  if (!existsSync(cfg.dir)) continue;
  const demo = existsSync(cfg.demo) ? readFileSync(cfg.demo, "utf8") : "";
  for (const file of readdirSync(cfg.dir).filter((f) => f.endsWith(cfg.ext))) {
    const name = file.slice(0, -cfg.ext.length);
    const src = readFileSync(join(cfg.dir, file), "utf8");
    const doc = /\/\*\*([\s\S]*?)\*\//.exec(src);
    const entry = (catalog[name] ??= { name, category: CATEGORY[name] ?? "other", platforms: {} });
    entry.platforms[platform] = {
      summary: doc ? doc[1].split("\n").map((l) => l.replace(/^\s*\*\s?/, "")).join(" ").replace(/\s+/g, " ").trim() : "",
      file: `${platform}/src/components/${file}`,
      props: sfcProps(src, platform),
      example: usage(demo, name),
      importFrom: cfg.importFrom,
    };
  }
}
const list = Object.values(catalog).sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(here, "..", "data", "catalog.json"), JSON.stringify(list, null, 1));
const tokens = JSON.parse(readFileSync(join(kit, "packages/tokens/src/tokens.json"), "utf8"));
writeFileSync(join(here, "..", "data", "tokens.json"), JSON.stringify(tokens, null, 1));
console.log(`catalog: ${list.length} entries (` + ["web", "native", "vue", "svelte"].map((p) => `${list.filter((c) => c.platforms[p]).length} ${p}`).join(", ") + ")");
