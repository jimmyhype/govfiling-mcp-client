import assert from "node:assert/strict";
import test from "node:test";
import {
  CLIENT_VERSION,
  DEFAULT_BASE_URL,
  GovFilingClient,
  PaymentRequiredError,
  decodeBase64Json,
  detectX402Version,
} from "../src/client.mjs";

test("GovFilingClient defaults to production URL, v0.3.0, and attaches Bearer header", async () => {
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

  assert.equal(CLIENT_VERSION, "0.3.0");
  assert.equal(client.baseUrl, DEFAULT_BASE_URL);
  const res = await client.getSecFilings("AAPL", { forms: ["10-K", "8-K"], limit: 5 });
  assert.equal(
    capturedUrl,
    "https://govfiling-x402.hype-support.workers.dev/api/v1/sec/filings?ticker=AAPL&forms=10-K%2C8-K&limit=5",
  );
  assert.equal(capturedAuth, "Bearer gov_live_test_key");
  assert.equal(res.creditsRemaining, "299");
  assert.equal(res.paymentResponse, null);
  assert.equal(res.data.filingsCount, 2);
});

test("GovFilingClient decodes Base64 PAYMENT-REQUIRED header into PaymentRequiredError on HTTP 402", async () => {
  const v2Challenge = {
    x402Version: 2,
    error: "Payment required ($0.03 USDC)",
    accepts: [
      { scheme: "exact", network: "eip155:8453", amount: "30000" },
      { scheme: "exact", network: "eip155:137", amount: "30000" },
      { scheme: "exact", network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", amount: "30000" },
    ],
  };
  const encodedHeader = Buffer.from(JSON.stringify(v2Challenge), "utf8").toString("base64");

  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        x402Version: 2,
        priceUsd: "0.03",
        error: "Payment required",
        accepts: v2Challenge.accepts,
      }),
      {
        status: 402,
        headers: {
          "Content-Type": "application/json",
          "PAYMENT-REQUIRED": encodedHeader,
        },
      },
    );

  const client = new GovFilingClient({ fetchImpl: mockFetch });
  await assert.rejects(
    () => client.runDiligenceBrief({ ticker: "MSFT", domain: "microsoft.com" }),
    (err) => {
      assert.ok(err instanceof PaymentRequiredError);
      assert.equal(err.status, 402);
      assert.equal(err.challenge.x402Version, 2);
      assert.equal(err.challenge.priceUsd, "0.03");
      assert.deepEqual(err.paymentRequired, v2Challenge);
      assert.equal(err.paymentRequired.accepts.length, 3);
      return true;
    },
  );
});

test("GovFilingClient sends PAYMENT-SIGNATURE by default for x402 v2 and decodes PAYMENT-RESPONSE", async () => {
  const v2Payload = Buffer.from(
    JSON.stringify({ x402Version: 2, scheme: "exact", network: "eip155:8453", payload: { sig: "0xabc" } }),
    "utf8",
  ).toString("base64");
  const settlementReceipt = {
    success: true,
    network: "eip155:8453",
    transaction: "0x1234567890abcdef",
    payer: "0x1111111111111111111111111111111111111111",
  };
  const encodedResp = Buffer.from(JSON.stringify(settlementReceipt), "utf8").toString("base64");

  let capturedHeaders = null;
  const mockFetch = async (_url, init) => {
    capturedHeaders = init?.headers;
    return new Response(JSON.stringify({ count: 5, notices: [] }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Mode": "x402",
        "PAYMENT-RESPONSE": encodedResp,
      },
    });
  };

  const client = new GovFilingClient({
    x402Payment: v2Payload,
    fetchImpl: mockFetch,
  });
  const res = await client.searchEuTenders({ q: "software", country: "DEU" });
  assert.equal(capturedHeaders["PAYMENT-SIGNATURE"], v2Payload);
  assert.equal(capturedHeaders["X-PAYMENT"], undefined);
  assert.deepEqual(res.paymentResponse, settlementReceipt);
  assert.equal(res.data.count, 5);
});

test("GovFilingClient auto-detects x402 v1 payload and supports explicit x402Version override", async () => {
  const v1Payload = Buffer.from(JSON.stringify({ x402Version: 1 }), "utf8").toString("base64");
  assert.equal(detectX402Version(v1Payload), 1);
  assert.equal(detectX402Version("opaque-token"), 2);
  assert.equal(detectX402Version("opaque-token", 1), 1);
  assert.equal(detectX402Version(v1Payload, 2), 2);
  assert.deepEqual(decodeBase64Json(v1Payload), { x402Version: 1 });

  let capturedPayment = "";
  const mockFetch = async (_url, init) => {
    capturedPayment = init?.headers?.["X-PAYMENT"] || "";
    return new Response(JSON.stringify({ count: 3, notices: [] }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "X-PAYMENT-RESPONSE": Buffer.from(JSON.stringify({ success: true, txHash: "0x999" })).toString("base64"),
      },
    });
  };

  const client = new GovFilingClient({
    x402Payment: v1Payload,
    fetchImpl: mockFetch,
  });
  const res = await client.searchEuTenders({ q: "software", country: "DEU" });
  assert.equal(capturedPayment, v1Payload);
  assert.equal(res.paymentResponse?.txHash, "0x999");
  assert.equal(res.data.count, 3);
});

test("GovFilingClient invokes MCP JSON-RPC and forwards x402 v2 PAYMENT-SIGNATURE + decodes PAYMENT-RESPONSE", async () => {
  const v2Payload = Buffer.from(JSON.stringify({ x402Version: 2, network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp" })).toString("base64");
  const respObj = { success: true, network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", transaction: "5SolSig..." };

  const mockFetch = async (url, init) => {
    assert.equal(url, `${DEFAULT_BASE_URL}/mcp`);
    assert.equal(init.headers["PAYMENT-SIGNATURE"], v2Payload);
    const body = JSON.parse(init.body);
    assert.equal(body.method, "tools/list");
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: { tools: [{ name: "get_sec_filings" }, { name: "run_vendor_diligence_brief" }] },
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "PAYMENT-RESPONSE": Buffer.from(JSON.stringify(respObj)).toString("base64"),
        },
      },
    );
  };

  const client = new GovFilingClient({ x402Payment: v2Payload, fetchImpl: mockFetch });
  const res = await client.mcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.equal(res.status, 200);
  assert.equal(res.data.result.tools.length, 2);
  assert.deepEqual(res.paymentResponse, respObj);
});
