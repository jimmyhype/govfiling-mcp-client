#!/usr/bin/env node
/**
 * Zero-dependency MCP stdio-to-Streamable-HTTP bridge for GovFiling x402 (v0.2.0).
 * Connects Claude Desktop, Cursor, Windsurf, or Cline over stdio to:
 *   https://govfiling-x402.hype-support.workers.dev/mcp
 *
 * Environment variables:
 *   GOVFILING_MCP_URL      (optional; defaults to https://govfiling-x402.hype-support.workers.dev/mcp)
 *   GOVFILING_API_KEY      (optional; prepaid Bearer gov_live_... API key)
 *   GOVFILING_X402_PAYMENT (optional; x402 X-PAYMENT header payload)
 */

import readline from "node:readline";

const MCP_URL =
  process.env.GOVFILING_MCP_URL || "https://govfiling-x402.hype-support.workers.dev/mcp";
const API_KEY = process.env.GOVFILING_API_KEY || "";
const X402_PAYMENT = process.env.GOVFILING_X402_PAYMENT || "";

function buildHeaders() {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (API_KEY) {
    headers.Authorization = `Bearer ${API_KEY}`;
  } else if (X402_PAYMENT) {
    headers["X-PAYMENT"] = X402_PAYMENT;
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

    if (res.status === 202 || msg.id === undefined) {
      return;
    }

    const bodyText = await res.text();
    if (bodyText.trim()) {
      process.stdout.write(bodyText.trim() + "\n");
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
