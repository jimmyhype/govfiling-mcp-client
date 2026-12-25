#!/usr/bin/env node
/**
 * Zero-dependency CLI for GovFiling x402 (v0.3.0)
 *
 * Examples:
 *   npx govfiling-cli health
 *   node bin/govfiling-cli.mjs sample
 *   node bin/govfiling-cli.mjs mcp-tools
 *   GOVFILING_API_KEY=gov_live_... node bin/govfiling-cli.mjs sec AAPL
 *   GOVFILING_X402_PAYMENT=<base64> node bin/govfiling-cli.mjs diligence MSFT microsoft.com
 */

import { CLIENT_VERSION, GovFilingClient, PaymentRequiredError } from "../src/client.mjs";

const client = new GovFilingClient();
const [cmd, arg1, arg2] = process.argv.slice(2);

function printHelp() {
  console.log(`GovFiling x402 CLI v${CLIENT_VERSION} (${client.baseUrl})

Usage:
  govfiling-cli health
  govfiling-cli sample
  govfiling-cli mcp-tools
  govfiling-cli sec <TICKER> [FORMS]
  govfiling-cli awards <QUERY> [DAYS]
  govfiling-cli fedreg <QUERY> [DAYS]
  govfiling-cli fda <QUERY>
  govfiling-cli eu-ted <QUERY> [COUNTRY]
  govfiling-cli diligence <TICKER> [DOMAIN]

Auth env vars (for paid endpoints):
  GOVFILING_API_KEY=gov_live_...    (Prepaid USDC key from /api/orders)
  GOVFILING_X402_PAYMENT=<base64>   (x402 $0.03 USDC payment: v2 PAYMENT-SIGNATURE default, v1 X-PAYMENT)
  GOVFILING_X402_VERSION=2|1        (Optional explicit x402 header version override)
`);
}

async function main() {
  if (!cmd || cmd === "-h" || cmd === "--help") {
    printHelp();
    return;
  }

  try {
    let out;
    switch (cmd) {
      case "health":
        out = (await client.health()).data;
        break;
      case "sample":
        out = (await client.publicSample()).data;
        break;
      case "mcp-tools":
        out = (await client.mcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" })).data;
        break;
      case "sec":
        if (!arg1) throw new Error("Ticker required, e.g. govfiling-cli sec AAPL");
        out = (await client.getSecFilings(arg1, { forms: arg2 })).data;
        break;
      case "awards":
        out = (await client.searchUsaspending({ q: arg1 || "cloud", days: arg2 ? Number(arg2) : 30 })).data;
        break;
      case "fedreg":
        out = (await client.searchFederalRegister({ q: arg1 || "AI", days: arg2 ? Number(arg2) : 14 })).data;
        break;
      case "fda":
        out = (await client.searchFdaRegulatory(arg1 || "ventilator")).data;
        break;
      case "eu-ted":
        out = (await client.searchEuTenders({ q: arg1 || "software", country: arg2 })).data;
        break;
      case "diligence":
        out = (await client.runDiligenceBrief({ ticker: arg1, domain: arg2 })).data;
        break;
      default:
        printHelp();
        process.exit(1);
    }
    console.log(JSON.stringify(out, null, 2));
  } catch (err) {
    if (err instanceof PaymentRequiredError) {
      console.error("HTTP 402 Payment Required ($0.03 USDC via x402 v2/v1 or prepaid Bearer key):");
      console.error(JSON.stringify(err.paymentRequired || err.challenge, null, 2));
      process.exit(2);
    }
    console.error("Error:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

main();
