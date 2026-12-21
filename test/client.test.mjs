import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_BASE_URL, GovFilingClient, PaymentRequiredError } from "../src/client.mjs";

test("GovFilingClient defaults to production URL and attaches Bearer header", async () => {
  let capturedUrl = "";
  let capturedAuth = "";

  const mockFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedAuth = init?.headers?.Authorization || "";
    return new Response(JSON.stringify({ ticker: "AAPL", filingsCount: 2 }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "X-Credits-Remaining": "299",
        "X-Auth-Mode": "api_key",
      },
    });
  };

  const client = new GovFilingClient({
    apiKey: "gov_live_test_key",
    fetchImpl: mockFetch,
  });

  assert.equal(client.baseUrl, DEFAULT_BASE_URL);
  const res = await client.getSecFilings("AAPL", { forms: ["10-K", "8-K"], limit: 5 });
  assert.equal(
    capturedUrl,
    "https://govfiling-x402.hype-support.workers.dev/api/v1/sec/filings?ticker=AAPL&forms=10-K%2C8-K&limit=5",
  );
  assert.equal(capturedAuth, "Bearer gov_live_test_key");
  assert.equal(res.creditsRemaining, "299");
  assert.equal(res.data.filingsCount, 2);
});

test("GovFilingClient surfaces PaymentRequiredError with x402 challenge on HTTP 402", async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        x402Version: 1,
        priceUsd: "0.03",
        error: "Payment required",
        accepts: [{ network: "base", maxAmountRequired: "30000" }],
      }),
      { status: 402, headers: { "Content-Type": "application/json" } },
    );

  const client = new GovFilingClient({ fetchImpl: mockFetch });
  await assert.rejects(
    () => client.runDiligenceBrief({ ticker: "MSFT", domain: "microsoft.com" }),
    (err) => {
      assert.ok(err instanceof PaymentRequiredError);
      assert.equal(err.status, 402);
      assert.equal(err.challenge.x402Version, 1);
      assert.equal(err.challenge.priceUsd, "0.03");
      return true;
    },
  );
});

test("GovFilingClient sends X-PAYMENT header when configured for x402 pay-per-call", async () => {
  let capturedPayment = "";
  const mockFetch = async (_url, init) => {
    capturedPayment = init?.headers?.["X-PAYMENT"] || "";
    return new Response(JSON.stringify({ count: 3, notices: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const client = new GovFilingClient({
    x402Payment: "eyJ4NDAyVmVyc2lvbiI6MX0=",
    fetchImpl: mockFetch,
  });
  const res = await client.searchEuTenders({ q: "software", country: "DEU" });
  assert.equal(capturedPayment, "eyJ4NDAyVmVyc2lvbiI6MX0=");
  assert.equal(res.data.count, 3);
});

test("GovFilingClient invokes MCP JSON-RPC tools/list cleanly", async () => {
  const mockFetch = async (url, init) => {
    assert.equal(url, `${DEFAULT_BASE_URL}/mcp`);
    const body = JSON.parse(init.body);
    assert.equal(body.method, "tools/list");
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: { tools: [{ name: "get_sec_filings" }, { name: "run_vendor_diligence_brief" }] },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const client = new GovFilingClient({ fetchImpl: mockFetch });
  const res = await client.mcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.equal(res.status, 200);
  assert.equal(res.data.result.tools.length, 2);
});
