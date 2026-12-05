# Budgeting style

Budgeting's own look and rules (layer 3). Shared phone behaviour (touch sizes, Back, undo, offline, type scale,
contrast) is in `mobile.md` of the `home-web-app-builder` skill, master in `tusov-home/app-standards`.
The values live at the top of `css/style.css`; this file says what they are for and why.

**Mood:** a clear, trustworthy ledger on warm paper. Calm and factual: numbers first, no decoration, nothing that
makes money feel like a game.

## Colours (light / dark swap values only)

| Token | For |
|---|---|
| `--bg`, `--surface`, `--surface-2` | warm paper page, cards, boxes inside cards |
| `--ink`, `--ink-soft`, `--line` | text, muted text, borders |
| `--accent`, `--accent-soft` | the primary action and the active tab (deep green; light green in dark mode) |
| `--good` / `--warn` / `--bad` (+ `-soft`) | under plan / close to plan / over plan; always with the number or a word |
| `--t-color`, `--k-color`, `--w-color` | Tõnis (blue), Kristiina (magenta), the wallet (olive): who pays or owns a line |

The person colours are the app's signature: anything that belongs to one person carries that person's colour, and
also their name or initial (never colour alone).

## Type, shapes, icons

- **System fonts** (`--font`), no web fonts: fast and familiar. Numbers use the same font (`--num`), right-aligned in
  tables, with the currency or unit next to them.
- Rectangles with slightly rounded corners: `--radius` 12 px panels and dialogs, `--radius-sm` 9 px boxes inside,
  `--r-control` 10 px buttons and inputs, `--r-tag` 6 px tags. Soft shadow in light mode, none in dark.
- Tab icons are simple text symbols (▤ ◎ ⇄ ◇ ⌂ ⚙), no emoji.

## The app's own rules

- **Follows the monthly routine:** Month (until the month is locked) → Wallet → Purchases → Big costs → My money →
  Settings. The app opens on the screen the routine needs next.
- **Two people agree:** locking a month, unlocking, closing down and reopening all need both approvals; the screen
  always shows who has approved and what is still missing.
- **Money is exact:** whole cents in the data, decimal comma accepted, totals that must add up (deposits = wallet
  budget, three pots = the real balance) are shown so the user can see they add up.
- **Private stays private:** device-only data (imported statements, shop memory) and Tõnis-only data (My money) are
  named as such on screen and in Settings → Privacy.
