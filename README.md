# GovFiling MCP Client (`v0.3.0`)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-jimmyhype-govfiling-mcp-client-079357ed/badge.svg)](https://www.tensorblock.co/mcp/servers/github-jimmyhype-govfiling-mcp-client-079357ed)
[![x402scan Indexed](https://img.shields.io/badge/x402scan-7%2F7%20Routes%20Indexed-10b981)](https://www.x402scan.com/server/94c5c9e7-0507-4d66-b814-dcc76a010751)
[![Apify Store PPE](https://img.shields.io/badge/Apify%20Store-Pay--Per--Event-f59e0b)](https://apify.com/fetching_xerus_i4d/govfiling-regulatory-intel)
[![Listed on awesome-x402](https://img.shields.io/badge/x402blockchains-Listed-38bdf8)](https://x402blockchains.com/ai-agents-apps/?project=govfiling-x402)

Zero-dependency **MCP stdio bridge**, **CLI**, **Node.js ESM SDK**, and **n8n regulatory monitoring workflow** for **[GovFiling x402](https://govfiling-x402.hype-support.workers.dev)** by **Hype Support**.

[![Production API](https://img.shields.io/badge/API-Live%20v0.11.0-10b981)](https://govfiling-x402.hype-support.workers.dev)
[![npm version](https://img.shields.io/npm/v/govfiling-mcp-client.svg)](https://www.npmjs.com/package/govfiling-mcp-client)
[![x402 Protocol](https://img.shields.io/badge/x402-v2%20%2B%20v1%20(Base%20%7C%20Polygon%20%7C%20Solana)-38bdf8)](https://govfiling-x402.hype-support.workers.dev/.well-known/x402)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

## What Is GovFiling x402?

A 100% public-domain regulatory, filings & vendor due-diligence API + Remote Streamable HTTP MCP server hosted at:

- **Portal & Interactive Playground**: https://govfiling-x402.hype-support.workers.dev
- **Remote Streamable HTTP MCP**: `https://govfiling-x402.hype-support.workers.dev/mcp`
- **Free Live Sample**: `https://govfiling-x402.hype-support.workers.dev/api/public/sample`
- **x402 Discovery**: `https://govfiling-x402.hype-support.workers.dev/.well-known/x402` & `/.well-known/x402.json`
- **OpenAPI 3.1**: `https://govfiling-x402.hype-support.workers.dev/openapi.json`
- **LLMs Index**: `https://govfiling-x402.hype-support.workers.dev/llms.txt`

### Verified Listings & Marketplaces

- **x402scan (7/7 REST endpoints indexed)**: https://www.x402scan.com/server/94c5c9e7-0507-4d66-b814-dcc76a010751
- **X402blockchains / `awesome-x402`**: https://x402blockchains.com/ai-agents-apps/?project=govfiling-x402 ([PR #104](https://github.com/X402blockchains/awesome-x402/pull/104))
- **Apify Store Actor (Public Pay-Per-Event — no wallet or API key required)**: https://apify.com/fetching_xerus_i4d/govfiling-regulatory-intel
- **Official MCP Registry**: `io.github.jimmyhype/govfiling-mcp-client` (`v0.3.0`, active)
- **npm Package**: https://www.npmjs.com/package/govfiling-mcp-client

### Tools Exposed via Remote MCP (`POST /mcp`)

| MCP Tool | REST Endpoint | Data Source |
| --- | --- | --- |
| `get_sec_filings` | `GET /api/v1/sec/filings?ticker=AAPL` | Daily-synced U.S. SEC EDGAR 10-K/10-Q/8-K/Form 4 & XBRL facts (D1 `<20ms`, zero 403) |
| `search_us_gov_awards` | `GET /api/v1/usaspending/awards?q=cloud&days=30` | U.S. Treasury USAspending.gov federal contracts & grants |
| `search_federal_register` | `GET /api/v1/federal-register?q=AI&days=14` | Daily U.S. Federal Register rules, proposed rules & executive notices |
| `search_fda_compliance` | `GET /api/v1/fda/regulatory?q=ventilator` | openFDA 510(k) clearances & recalls (CC0, GMDN excluded) + ClinicalTrials.gov |
| `search_eu_tenders` | `GET /api/v1/eu-ted/tenders?q=software` | Active EU TED v3 public procurement tenders (CC BY 4.0) |
| `screen_ofac_sdn` | `GET /api/v1/ofac/screen?name=Microsoft+Corporation` | Informational U.S. Treasury OFAC SDN entity screening (D1 `<15ms`) |
| `run_vendor_diligence_brief` | `GET /api/v1/diligence/brief?ticker=MSFT&domain=microsoft.com` | Composite SEC + USAspending + OFAC SDN + DNS/SPF/DMARC/CAA/`security.txt` brief |

## Install via npm / npx

```bash
# Run CLI directly with npx (no global install needed)
npx -y --package=govfiling-mcp-client govfiling-cli sample

# Or install as an ESM SDK / CLI in your project
npm install govfiling-mcp-client
```

## Quick Connect: Claude Desktop / Cursor / Windsurf

### Option A: Native Streamable HTTP Remote MCP (Recommended)

```json
{
  "mcpServers": {
    "govfiling-x402": {
      "url": "https://govfiling-x402.hype-support.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer gov_live_YOUR_PREPAID_KEY"
      }
    }
  }
}
```

### Option B: Local Zero-Dependency Stdio Bridge (`npx`)

```json
{
  "mcpServers": {
    "govfiling-x402": {
      "command": "npx",
      "args": ["-y", "--package=govfiling-mcp-client", "govfiling-mcp"],
      "env": {
        "GOVFILING_API_KEY": "gov_live_YOUR_PREPAID_KEY"
      }
    }
  }
}
```

You can also authenticate the stdio bridge with x402 pay-per-call via `GOVFILING_X402_PAYMENT` (sends x402 v2 `PAYMENT-SIGNATURE` by default, or auto-detects / sets `X-PAYMENT` when `GOVFILING_X402_VERSION=1`).

### Option C: Autonomous x402 v2 Agents (`@x402/mcp`)

GovFiling x402 natively speaks **x402 v2** (`PAYMENT-REQUIRED`, `PAYMENT-SIGNATURE`, `PAYMENT-RESPONSE`) on **Base**, **Polygon**, and **Solana**, so autonomous `@x402/mcp` agents can pay `$0.03 USDC` per tool call automatically:

```js
import { createx402MCPClient } from "@x402/mcp";

const mcp = await createx402MCPClient({
  url: "https://govfiling-x402.hype-support.workers.dev/mcp",
  // Provide your Base (eip155:8453), Polygon (eip155:137), or Solana signer
  signer,
});

const brief = await mcp.callTool("run_vendor_diligence_brief", {
  ticker: "MSFT",
  domain: "microsoft.com",
});
```

### Option D: Zero-Setup on Apify Store (No Wallet or API Key Needed)

Prefer managed marketplace billing with Apify credits or credit card? Run the public Pay-Per-Event Actor directly:

- **[govfiling-regulatory-intel on Apify Store](https://apify.com/fetching_xerus_i4d/govfiling-regulatory-intel)**
- `regulatory-query`: `$0.05` (Bronze `$0.045`, Silver `$0.04`, Gold `$0.035`)
- `diligence-brief`: `$0.10` (Bronze `$0.09`, Silver `$0.08`, Gold `$0.07`)

## Node.js ESM SDK Usage

```js
import { GovFilingClient, PaymentRequiredError } from "govfiling-mcp-client";

// Prepaid Bearer key OR x402 v2 PAYMENT-SIGNATURE / v1 X-PAYMENT
const client = new GovFilingClient({
  apiKey: process.env.GOVFILING_API_KEY,
  // Or pay-per-call:
  // x402Payment: process.env.GOVFILING_X402_PAYMENT,
  // x402Version: 2, // default: 2 (PAYMENT-SIGNATURE), or 1 (X-PAYMENT)
});

try {
  const { data, paymentResponse, creditsRemaining } = await client.getSecFilings("AAPL", {
    forms: ["10-K", "10-Q", "8-K", "4"],
  });
  console.log({ filings: data.filingsCount, creditsRemaining, paymentResponse });
} catch (err) {
  if (err instanceof PaymentRequiredError) {
    // Decoded Base64 PAYMENT-REQUIRED header (v2) + JSON challenge body
    console.error("Payment required:", err.paymentRequired || err.challenge);
  }
}
```

## CLI Usage

```bash
# Free endpoints (no API key required)
npx -y --package=govfiling-mcp-client govfiling-cli health
npx -y --package=govfiling-mcp-client govfiling-cli sample
npx -y --package=govfiling-mcp-client govfiling-cli mcp-tools

# Paid intelligence endpoints ($0.03 USDC via x402 v2/v1 OR prepaid Bearer key)
GOVFILING_API_KEY=gov_live_YOUR_KEY govfiling-cli sec AAPL 10-K,10-Q,8-K,4
GOVFILING_API_KEY=gov_live_YOUR_KEY govfiling-cli diligence MSFT microsoft.com
GOVFILING_API_KEY=gov_live_YOUR_KEY govfiling-cli awards cloud 30
GOVFILING_API_KEY=gov_live_YOUR_KEY govfiling-cli fedreg AI 14
GOVFILING_API_KEY=gov_live_YOUR_KEY govfiling-cli fda ventilator
GOVFILING_API_KEY=gov_live_YOUR_KEY govfiling-cli eu-ted software DEU
```

## Dual-Rail Pricing (Card / Apple Pay, USDC & Apify Store PPE)

- **x402 v2 + v1 Pay-Per-Call (`scheme: "exact"`)**: `$0.03` native USDC (`30000` atomic units, 6 decimals) per call via PayAI facilitator (`https://facilitator.payai.network`):
  - **x402 v2 Headers**: `PAYMENT-REQUIRED` (HTTP 402 Base64 challenge), `PAYMENT-SIGNATURE` (request payment header), `PAYMENT-RESPONSE` (HTTP 200 Base64 settlement receipt)
  - **x402 v1 Header**: `X-PAYMENT` (backward-compatible)
  - **Base Mainnet** (`eip155:8453` / `base`): Native USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` -> `0xD805A61848AB5c9254e02D5b959dF867279Ac53E`
  - **Polygon Mainnet** (`eip155:137` / `polygon`): Native USDC `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` -> `0xD805A61848AB5c9254e02D5b959dF867279Ac53E`
  - **Solana Mainnet** (`solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`): SPL USDC `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` -> `B1WD1azQAf5UjRFdebEcXJZNJ7tP38C3Cs7dyFRQCD4x`
- **Prepaid API Keys (`gov_live_...`, Card / Apple Pay OR Zero-KYC USDC)**:
  - `starter_9`: **$9 USD / USDC** = 300 calls
  - `pro_29`: **$29 USD / USDC** = 1,500 calls (`$0.019/call`)
  - **Card / Apple Pay (Creem.io)**: `POST https://govfiling-x402.hype-support.workers.dev/api/creem/checkout` -> redirect checkout -> `GET /api/creem/verify`
  - **1-Click Zero-Approval USDC**: `POST https://govfiling-x402.hype-support.workers.dev/api/orders` — supports **Base USDC**, **Polygon USDC / USDC.e**, and **Solana SPL USDC** via MetaMask/Rabby (`ERC-20 transfer()` only — zero `approve()` / Permit2) and Phantom (SPL `TransferChecked`).
- **Apify Store Pay-Per-Event**: [apify.com/fetching_xerus_i4d/govfiling-regulatory-intel](https://apify.com/fetching_xerus_i4d/govfiling-regulatory-intel) (`$0.05` query / `$0.10` diligence brief; tier discounts down to `$0.035` / `$0.07`).

## n8n Regulatory Alert Workflow

Import [`workflows/n8n-regulatory-alert.json`](./workflows/n8n-regulatory-alert.json) into n8n and set `GOVFILING_API_KEY` to receive automated weekday SEC + Federal Register Markdown digests.

## Run Unit Tests

```bash
npm test
```

## Public-Domain Attribution & Disclaimers

- **U.S. Federal Public Domain (17 U.S.C. § 105)**: SEC EDGAR, USAspending.gov, Federal Register, OFAC SDN, ClinicalTrials.gov.
- **openFDA**: CC0 1.0 Public Domain (trademarked GMDN codes excluded; NOT medical advice).
- **EU TED**: © European Union, https://ted.europa.eu (CC BY 4.0).
- Operated independently by **Hype Support** (`jimmywosupport@proton.me`; official X/Twitter profile: None). Not affiliated with any government agency; all regulatory screening and due-diligence outputs are strictly informational and do **not** constitute compliance certification, regulatory clearance, or investment, legal, medical, or formal KYC/AML advice.
