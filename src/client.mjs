/**
 * Zero-dependency ESM client for GovFiling x402 (v0.2.0)
 * Production API: https://govfiling-x402.hype-support.workers.dev
 */

export const DEFAULT_BASE_URL = "https://govfiling-x402.hype-support.workers.dev";

export class PaymentRequiredError extends Error {
  constructor(challenge) {
    super(challenge?.error || "HTTP 402 Payment Required ($0.03 USDC via x402 or prepaid Bearer key)");
    this.name = "PaymentRequiredError";
    this.status = 402;
    this.challenge = challenge;
  }
}

export class GovFilingClient {
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || process.env.GOVFILING_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = options.apiKey || process.env.GOVFILING_API_KEY || "";
    this.x402Payment = options.x402Payment || process.env.GOVFILING_X402_PAYMENT || "";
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
      headers["X-PAYMENT"] = this.x402Payment;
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
      throw new PaymentRequiredError(data);
    }
    if (!res.ok) {
      throw new Error(data.error || `GovFiling API error HTTP ${res.status}`);
    }
    return {
      status: res.status,
      creditsRemaining: res.headers.get("X-Credits-Remaining"),
      authMode: res.headers.get("X-Auth-Mode"),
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
      return { status: 202, data: null };
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }
}
