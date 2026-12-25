/**
 * Zero-dependency ESM client for GovFiling x402 (v0.3.0)
 * Supports x402 v2 (PAYMENT-REQUIRED / PAYMENT-SIGNATURE / PAYMENT-RESPONSE),
 * x402 v1 (X-PAYMENT), and Zero-KYC prepaid Bearer API keys across Base, Polygon & Solana.
 * Production API: https://govfiling-x402.hype-support.workers.dev
 */

export const CLIENT_VERSION = "0.3.0";
export const DEFAULT_BASE_URL = "https://govfiling-x402.hype-support.workers.dev";

/**
 * Decodes a Base64, Base64URL, or raw JSON string into an object (returns null if invalid).
 */
export function decodeBase64Json(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  try {
    const normalized = trimmed.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const decoded =
      typeof Buffer !== "undefined"
        ? Buffer.from(padded, "base64").toString("utf8")
        : new TextDecoder().decode(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

/**
 * Determines whether to send x402 v2 (`PAYMENT-SIGNATURE`) or v1 (`X-PAYMENT`).
 * Precedence:
 *   1. Explicit `x402Version` option or `GOVFILING_X402_VERSION` env var (`1` -> v1, otherwise v2)
 *   2. Auto-detect `x402Version` inside Base64/JSON payment payload (`1` -> v1, `2` -> v2)
 *   3. Default to x402 v2 (`PAYMENT-SIGNATURE`)
 */
export function detectX402Version(rawPayment, explicitVersion) {
  if (explicitVersion !== undefined && explicitVersion !== null && String(explicitVersion).trim() !== "") {
    return Number(explicitVersion) === 1 ? 1 : 2;
  }
  const decoded = decodeBase64Json(rawPayment);
  if (decoded && Number(decoded.x402Version) === 1) {
    return 1;
  }
  return 2;
}

export class PaymentRequiredError extends Error {
  constructor(challenge, paymentRequired = null) {
    const resolvedChallenge =
      challenge && typeof challenge === "object" && Object.keys(challenge).length > 0
        ? challenge
        : paymentRequired || {};
    super(
      resolvedChallenge?.error ||
        paymentRequired?.error ||
        "HTTP 402 Payment Required ($0.03 USDC via x402 v2/v1 or prepaid Bearer key)",
    );
    this.name = "PaymentRequiredError";
    this.status = 402;
    this.challenge = resolvedChallenge;
    this.paymentRequired = paymentRequired;
  }
}

export class GovFilingClient {
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || process.env.GOVFILING_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = options.apiKey || process.env.GOVFILING_API_KEY || "";
    this.x402Payment = options.x402Payment || process.env.GOVFILING_X402_PAYMENT || "";
    this.x402Version =
      options.x402Version !== undefined ? options.x402Version : process.env.GOVFILING_X402_VERSION;
    this.fetchImpl = options.fetchImpl || globalThis.fetch;
  }

  buildHeaders(extra = {}) {
    const headers = {
      Accept: "application/json",
      ...extra,
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    } else if (this.x402Payment) {
      const version = detectX402Version(this.x402Payment, this.x402Version);
      if (version === 1) {
        headers["X-PAYMENT"] = this.x402Payment;
      } else {
        headers["PAYMENT-SIGNATURE"] = this.x402Payment;
      }
    }
    return headers;
  }

  async requestJson(path, options = {}) {
    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const res = await this.fetchImpl(url, {
      method: options.method || "GET",
      headers: this.buildHeaders(options.headers),
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 402) {
      const paymentRequired = decodeBase64Json(res.headers.get("PAYMENT-REQUIRED"));
      throw new PaymentRequiredError(data, paymentRequired);
    }
    if (!res.ok) {
      throw new Error(data.error || `GovFiling API error HTTP ${res.status}`);
    }

    const paymentResponse = decodeBase64Json(
      res.headers.get("PAYMENT-RESPONSE") || res.headers.get("X-PAYMENT-RESPONSE"),
    );

    return {
      status: res.status,
      creditsRemaining: res.headers.get("X-Credits-Remaining"),
      authMode: res.headers.get("X-Auth-Mode"),
      paymentResponse,
      data,
    };
  }

  async health() {
    return this.requestJson("/api/health");
  }

  async publicSample() {
    return this.requestJson("/api/public/sample");
  }

  async getSecFilings(ticker, { forms, limit } = {}) {
    const qs = new URLSearchParams({ ticker });
    if (forms) qs.set("forms", Array.isArray(forms) ? forms.join(",") : String(forms));
    if (limit) qs.set("limit", String(limit));
    return this.requestJson(`/api/v1/sec/filings?${qs.toString()}`);
  }

  async searchUsaspending({ q, agency, recipient, days = 30, limit = 15 } = {}) {
    const qs = new URLSearchParams({ days: String(days), limit: String(limit) });
    if (q) qs.set("q", q);
    if (agency) qs.set("agency", agency);
    if (recipient) qs.set("recipient", recipient);
    return this.requestJson(`/api/v1/usaspending/awards?${qs.toString()}`);
  }

  async searchFederalRegister({ q, days = 14, type, limit = 15 } = {}) {
    const qs = new URLSearchParams({ days: String(days), limit: String(limit) });
    if (q) qs.set("q", q);
    if (type) qs.set("type", type);
    return this.requestJson(`/api/v1/federal-register?${qs.toString()}`);
  }

  async searchFdaRegulatory(q, { limit = 8 } = {}) {
    const qs = new URLSearchParams({ q, limit: String(limit) });
    return this.requestJson(`/api/v1/fda/regulatory?${qs.toString()}`);
  }

  async searchEuTenders({ q = "software", country, days = 90, limit = 12 } = {}) {
    const qs = new URLSearchParams({ q, days: String(days), limit: String(limit) });
    if (country) qs.set("country", country);
    return this.requestJson(`/api/v1/eu-ted/tenders?${qs.toString()}`);
  }

  async runDiligenceBrief({ ticker, company, domain } = {}) {
    const qs = new URLSearchParams();
    if (ticker) qs.set("ticker", ticker);
    if (company) qs.set("company", company);
    if (domain) qs.set("domain", domain);
    return this.requestJson(`/api/v1/diligence/brief?${qs.toString()}`);
  }

  async mcpRpc(payload) {
    const res = await this.fetchImpl(`${this.baseUrl}/mcp`, {
      method: "POST",
      headers: this.buildHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (res.status === 202) {
      return { status: 202, paymentResponse: null, paymentRequired: null, data: null };
    }
    const data = await res.json().catch(() => ({}));
    const paymentResponse = decodeBase64Json(
      res.headers.get("PAYMENT-RESPONSE") || res.headers.get("X-PAYMENT-RESPONSE"),
    );
    const paymentRequired =
      res.status === 402 ? decodeBase64Json(res.headers.get("PAYMENT-REQUIRED")) : null;
    return { status: res.status, paymentResponse, paymentRequired, data };
  }
}
