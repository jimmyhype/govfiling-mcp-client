#!/usr/bin/env node
/**
 * Zero-dependency MCP stdio-to-Streamable-HTTP bridge for GovFiling x402 (v0.3.0).
 * Connects Claude Desktop, Cursor, Windsurf, or Cline over stdio to:
 *   https://govfiling-x402.hype-support.workers.dev/mcp
 *
 * Environment variables:
 *   GOVFILING_MCP_URL      (optional; defaults to https://govfiling-x402.hype-support.workers.dev/mcp)
 *   GOVFILING_API_KEY      (optional; prepaid Bearer gov_live_... API key)
 *   GOVFILING_X402_PAYMENT (optional; Base64 x402 payment payload — sends PAYMENT-SIGNATURE for v2 or X-PAYMENT for v1)
 *   GOVFILING_X402_VERSION (optional; set to "1" to force legacy X-PAYMENT header, defaults to auto/v2)
 *   GOVFILING_DEBUG        (optional; set to "1" to log x402 settlement headers to stderr only)
 */

import readline from "node:readline";
import { decodeBase64Json, detectX402Version } from "../src/client.mjs";

const MCP_URL =
  process.env.GOVFILING_MCP_URL || "https://govfiling-x402.hype-support.workers.dev/mcp";
const API_KEY = process.env.GOVFILING_API_KEY || "";
const X402_PAYMENT = process.env.GOVFILING_X402_PAYMENT || "";
const X402_VERSION = process.env.GOVFILING_X402_VERSION;
const DEBUG = process.env.GOVFILING_DEBUG === "1";

function buildHeaders() {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (API_KEY) {
    headers.Authorization = `Bearer ${API_KEY}`;
  } else if (X402_PAYMENT) {
    const version = detectX402Version(X402_PAYMENT, X402_VERSION);
    if (version === 1) {
      headers["X-PAYMENT"] = X402_PAYMENT;
    } else {
      headers["PAYMENT-SIGNATURE"] = X402_PAYMENT;
    }
  }
  return headers;
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      }) + "\n",
    );
    return;
  }

  try {
    const res = await fetch(MCP_URL, {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify(msg),
    });

    if (DEBUG) {
      const paymentResp = decodeBase64Json(
        res.headers.get("PAYMENT-RESPONSE") || res.headers.get("X-PAYMENT-RESPONSE"),
      );
      if (paymentResp) {
        process.stderr.write(`[govfiling-mcp] PAYMENT-RESPONSE: ${JSON.stringify(paymentResp)}\n`);
      }
    }

    if (res.status === 202 || msg.id === undefined) {
      return;
    }

    const bodyText = (await res.text()).trim();
    if (bodyText) {
      process.stdout.write(bodyText + "\n");
      return;
    }

    if (res.status === 402) {
      const paymentRequired = decodeBase64Json(res.headers.get("PAYMENT-REQUIRED"));
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          error: {
            code: -32002,
            message: "HTTP 402 Payment Required ($0.03 USDC via x402 v2/v1 or prepaid Bearer key)",
            data: paymentRequired || undefined,
          },
        }) + "\n",
      );
    }
  } catch (err) {
    if (msg.id !== undefined) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          error: {
            code: -32000,
            message: `Bridge network error: ${err instanceof Error ? err.message : String(err)}`,
          },
        }) + "\n",
      );
    }
  }
});
