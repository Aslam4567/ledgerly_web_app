# Ledgerly — Personal Finance Dashboard

A clean, modern personal-finance app with a monthly summary, SVG cash-flow chart, spending donut, budget trackers and a filterable transaction list. You can add and delete transactions, switch months and reset the demo data — everything persists in `localStorage`.

## Files

```
04-ledgerly/
├── index.html   → app shell, dashboard cards, add-transaction dialog
├── style.css    → fintech design system + responsive app layout
├── script.js    → demo data generator, calculations, SVG charts, CRUD & storage
└── README.md    → this file
```

## How to run

Double-click `index.html` in any modern browser. No server or build step is needed.

- Demo data is generated for the **six months ending with the current month** (relative to your system date), so the dashboard always looks populated.
- Your changes persist under the `localStorage` key `ledgerly-state-v1`.
- Use **Reset demo data** in the sidebar to regenerate fresh data at any time.

## Features

- **Monthly summary** — total balance, income, spending, net saved, savings-rate chip, and month-over-month deltas
- **Month switcher** — jump between months with transactions (plus the current month)
- **Cash-flow bar chart** — pure SVG, six months of income vs spending, highlights the selected month, hover tooltips via `<title>`
- **Spending by category** — SVG donut with legend, amounts and percentages
- **Monthly budgets** — Groceries, Dining out, Shopping, Transport and Fun with progress bars, remaining/over amounts and an "over budget" badge
- **Transactions** — live search, All/Income/Expenses filter, per-row delete; empty states included
- **Add transaction dialog** — Expense/Income toggle switches the category list, inline validation, date picker (defaults to today), auto-switches to the transaction's month after saving and highlights the new row
- **Responsive off-canvas sidebar** on tablet/mobile with overlay and focus handling
- **Accessible** — skip link, labels, ARIA states, progressbar semantics, keyboard focus styles, reduced-motion support
- **Illustrated with emoji category tiles** — no external images

## Demo model

- Starting balance: `$6,240` (`STARTING_BALANCE` in `script.js`); total balance = starting balance + all income − all expenses across every stored transaction.
- Budgets live in `DEFAULT_BUDGETS` in `script.js`.
- Category icons/colours live in `CATEGORY_META`.
- The demo generator uses a small seeded random generator so the sample months are stable for a given month.

## Customising

- Colours, radii and fonts are CSS custom properties in `:root` at the top of `style.css`.
- Change the user name in `index.html` (`Good afternoon, Maya.` / `Maya Chen`) and in the greeting line at the bottom of `script.js`.
- To connect a real backend, replace `loadState()` and `persist()` in `script.js` with API calls.

## Browser support

Chrome, Edge, Firefox and Safari (current versions). Uses `<dialog>`, CSS grid/flexbox, `localStorage`, `Intl.NumberFormat` and inline SVG.

> Fonts load from Google Fonts when online; falls back to Segoe UI / system fonts offline.
