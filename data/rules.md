# Frogicornz design rules for AI agents

Follow these when building screens with Frogicornz. They keep generated UI consistent, accessible and on-brand.

## Setup
- Web: React + Tailwind CSS 3.4+. Add the Frogicornz preset (`presets: [require('@frogicornz/tokens/tailwind-preset')]`), import `tokens.css` before the Tailwind directives, and set a style on the root: `<html data-theme="ledger">` (also `linen`, `night`, `mint`, `studio`).
- React Native (Expo): wrap the app in `<ThemeProvider theme="ledger">` and `<ToastProvider>`. Load fonts with expo-font using space-free keys (Inter, SourceSerif4, Geist, GeistMono, Manrope, IBMPlexMono, IBMPlexSans, SpaceGrotesk).
- Use Frogicornz components before writing custom markup. Look them up with `search_components` / `get_component` instead of guessing props.

## Styling
- Only use the kit's tokens: Tailwind classes like `bg-surface`, `text-text`, `text-muted`, `border-border`, `bg-accent text-on-accent`, `rounded-card`, `rounded-button`, `h-control-md`. Never hard-code hex colors, and don't mix in Tailwind's default palette (`bg-blue-500` etc.).
- Spacing comes in steps of 4px (Tailwind 1, 2, 3, 4, 5, 6, 8, 10, 12). Section gaps 24–48px; inside cards 16–20px.
- Body text 14–16px, weight 400; emphasis weight 500–600. Headings use `font-heading`.
- Limit text width to about 70 characters (`max-w-text`) for paragraphs.

## Hierarchy
- One primary `Button` per view or dialog. Other actions are `secondary` or `ghost`. Destructive actions use `variant="danger"` and need a confirmation (`Dialog`).
- Use `Card` titles (not bold paragraphs) for section headings. Page titles are a single `h1`/heading.
- Prefer an `EmptyState` with one clear action over a blank list.

## Data
- Money: store cents as integers; use `MoneyField` for input and format with `toLocaleString(..., { style: "currency" })`. Right-align money and counts in tables (`align: "right"`), which also switches to tabular numbers.
- Status is shown with `Badge` text ("Paid", "Overdue"), never color alone.
- Large lists: `DataTable` on web (search, sort, paging, selection), `DataList` on React Native.
- Use `lineTotals()` for invoice math so subtotal, tax and total always add up.

## Feedback
- `Toast` for short confirmations that disappear ("Invoice sent"). `Alert` for problems that stay until fixed ("Card payment failed"). Don't use a toast for errors the user must act on.
- Show `Skeleton`/`SkeletonList` while loading lists; `Progress` for known progress.

## Accessibility (required)
- Every field has a visible label (`label` prop). Icon-only buttons need an accessible name (`aria-label` on web, `aria-label`/`role` props on native).
- Keep keyboard support: don't wrap interactive components in click-only divs. Dialogs, menus, tabs, comboboxes and the calendar already manage focus and keys.
- Don't put essential information only in a `Tooltip`/`Hint`.
- Respect reduced motion; the components already do.

## Mobile (React Native)
- Touch targets are at least 44pt (the components handle this). Use `Select`/`Combobox` sheets instead of dropdowns, `TabBar` for top-level navigation and `Header` with a back button instead of breadcrumbs.
- Tables become list rows on phones (`Table` native, `DataList`).
