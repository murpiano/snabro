# Snabro

<img src="docs/screenshots/orders.png" width="49.6%" alt="Request list"><img src="docs/screenshot-gap.png" width="4" height="1" alt=""><img src="docs/screenshots/order.png" width="49.6%" alt="Request details">

---

A buyer portal for following purchase requests, comparing supplier offers and downloading invoices in a web browser on a computer or phone.

[![CI](https://github.com/murpiano/snabro/actions/workflows/ci.yml/badge.svg)](https://github.com/murpiano/snabro/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-informational)](LICENSE)

[Demo](https://murpiano.github.io/snabro/)&emsp;[How it works](#how-it-works)&emsp;[Install](#install)&emsp;[Testing](#testing)&emsp;[Deployment](#deployment)

## What you can do

- Follow a request from receipt through supplier selection, approval, payment and completion.
- Inspect the original customer description alongside each proposed product.
- Compare price, available quantity and dispatch time; choose a supplier or apply a selection priority.
- Download a real PDF containing the selected products, quantities, prices and payer details.
- Switch between two independent demonstration companies.
- Inspect empty, partially processed, completed and cancelled requests.

The interface is in Russian. Open the [partial request](https://murpiano.github.io/snabro/#order/853933) in a fresh browser session to inspect the supplied **9 of 10** state. The priced items total **131,786 RUB**; the pending item has an unknown price and is excluded from that total.

The top-right arrows move between stages and pause playback. Play runs the demonstration; Reset restarts the selected company's scenario. A fresh visit to the request list starts the scenario automatically unless reduced motion is enabled. Previously saved company state is restored with playback paused.

## How it works

### Statuses and next actions

| Stage              | What the buyer sees                                                   | Next action                                                   |
| ------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| Received           | The list of ten requested products has arrived                        | Wait for matching                                             |
| Matching           | Found products appear with prices; unmatched products remain explicit | Inspect available offers                                      |
| Price confirmation | All ten products are found; availability and prices are being checked | Wait for confirmation                                         |
| Awaiting approval  | Confirmed products, total and dispatch estimates                      | Approve the proposal or download its current invoice          |
| Approved           | Supplier choices are locked; payment is shown separately              | Download the frozen invoice and confirm the simulated payment |
| In progress        | Payment received; products are being prepared and delivered           | Follow fulfilment                                             |
| Completed          | The request is finished                                               | Review its history and invoice                                |
| Cancelled          | Processing has stopped; previous details remain visible               | Review the cancelled request                                  |

Matching includes the supplied partial state: nine found products and one pending product. The demonstration eventually finds the tenth item at 4 × 1,785 RUB, bringing the cheapest complete proposal to **138,926 RUB**. Alternative suppliers, the tenth offer and the second company are fictional extensions of the sample data.

Processing and payment are separate concepts. Payment appears only after approval. Dispatch estimates are working days **after payment**, not promised arrival dates. The summary uses the latest dispatch among the selected offers.

Prices are integer kopecks, with totals derived from quantity × unit price. Offers with insufficient stock cannot be selected, including by automatic priority selection. Approving a proposal captures an invoice snapshot; subsequent payment, cancellation or company switching cannot change it. Rewinding the demonstration to an editable stage discards the snapshot.

### Technology choices

| Technology               | Why it is used                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| React + TypeScript       | Reusable state-driven screens and explicit types for offers, lifecycle states and invoices                                          |
| Vite                     | Fast local development and a static production bundle; this prototype does not need server rendering                                |
| Zustand                  | One small store for independent company states, guarded transitions and local persistence                                           |
| Tailwind CSS + shadcn/ui | Shared tokens and accessible button, dialog, menu and popover primitives                                                            |
| Penpot                   | Desktop/mobile layouts and reusable components designed before implementation; exported tokens are mapped manually to CSS variables |
| jsPDF                    | On-demand invoice creation with embedded Cyrillic fonts; loaded only when a PDF is requested                                        |
| Vitest + Playwright      | Calculation/state tests and real browser journeys, including PDF content and accessibility scans                                    |
| GitHub Actions + Pages   | Reproducible checks and public HTTPS hosting from the same repository                                                               |

The source uses a small Feature-Sliced Design structure: `app` initializes the application; `pages` compose the two primary screens; `widgets` provide the shared shell and lifecycle display; `features/invoice` exports documents; `entities/order` owns data, calculations and state; `shared` contains UI primitives, tokens and utilities. Imports point down these layers through slice entry points.

Hash navigation keeps direct links and browser history working on static hosting without server rewrites. The company details and invoice list are sections of the cabinet shell. There is no backend, router package or network data cache because the prototype uses a fixed local dataset.

## Install

### For users

[Demo](https://murpiano.github.io/snabro/)

No installation or account is required. All names, company details and documents are fictional. There are no real payments.

### For developers

Use Node.js 24 and npm.

```bash
git clone https://github.com/murpiano/snabro.git
cd snabro
npm ci
npm run dev
```

Open `http://localhost:5173/snabro/`. For a production build:

```bash
npm run build
npm run preview
```

Open `http://localhost:4173/snabro/`. To return to a clean first visit, clear this site's local storage. Reset affects only the selected demonstration company.

## Testing

```bash
npm run lint
npm run format:check
npm test
npm run build
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e
```

The PDF content assertion also needs `pdftotext` from Poppler (`sudo apt-get install poppler-utils` on Ubuntu; `brew install poppler` on macOS). CI installs it automatically.

Browser projects cover Chromium, Firefox, WebKit and an emulated mobile viewport. Tests exercise supplier selection, totals, approval/payment, invoice contents, cancellation and focus restoration, company isolation, PDF failure/retry, responsive layouts and automated accessibility checks. Mobile emulation is not a physical-device test, and automated accessibility checks are not WCAG certification.

## Deployment

The production base path is `/snabro/` in `vite.config.ts`.

1. In GitHub repository **Settings → Pages**, select **GitHub Actions** as the source.
2. Push a branch and open a pull request. CI runs lint, formatting, unit tests, dependency auditing, a production build and browser tests.
3. Merge the passing pull request into `main`. The same workflow uploads `dist/` and deploys to Pages after checks pass.
4. Open the public address and verify the request flow and PDF download. The workflow verifies an HTTP response before removing superseded deployment records.

For a fork, change Vite's `base` to `/<repository-name>/` and update the demonstration URLs. At a domain root, use `/`. No application secrets or server configuration are needed.

## Rough edges

- This is a frontend prototype, with no authentication, server-side validation, accounting integration or actual payment processing.
- Local storage is scoped to the current browser and origin. It is not secure business storage or synchronisation between devices.
- Playback simulates supplier processing and buyer actions, including approval and payment. Manual controls remain available for inspection.
- PDF resources must load successfully at least once; failures show a retryable inline message.
- Production would require tenant-aware authentication, server-owned order transitions and totals, persistent invoice snapshots and an audit history. Those services are intentionally outside this prototype.
- Laboratory performance and browser checks do not establish real-user Core Web Vitals or full accessibility conformance.

---

<a href="https://github.com/murpiano"><img src="resources/murpiano-signature.gif" alt="Authored by murpiano" height="95"></a>
