import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { Webhook } from "../src/webhook.js";

const apiKey = "test_api_key_abc123";

interface BodyCase {
  name: string;
  body?: string;
  body_base64?: string;
}

interface Vectors {
  signature_header: string;
  default_key: string;
  signature: Array<BodyCase & { key?: string; signature: string; valid: boolean }>;
  payload: Array<BodyCase & { valid: boolean }>;
  covers_amount: Array<{
    name: string;
    payload: Record<string, unknown>;
    currency: string;
    total: unknown; // also null and booleans, which must be refused
    covers: boolean;
  }>;
}

// The webhook vectors all three SDKs are tested against: ci/ in the monorepo,
// a copy next to this file in the GitHub mirror.
function loadVectors(): Vectors {
  for (const relative of ["../../ci/webhook-vectors.json", "./webhook-vectors.json"]) {
    const path = fileURLToPath(new URL(relative, import.meta.url));
    if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8")) as Vectors;
  }
  throw new Error("webhook-vectors.json not found");
}

const vectors = loadVectors();

function vectorBody(c: BodyCase): string | Buffer {
  return c.body_base64 !== undefined ? Buffer.from(c.body_base64, "base64") : (c.body ?? "");
}

describe("shared webhook vectors", () => {
  it("names the signature header", () => {
    expect(Webhook.SIGNATURE_HEADER).toBe(vectors.signature_header);
  });

  describe("signature", () => {
    for (const c of vectors.signature) {
      it(c.name, () => {
        expect(Webhook.verifyRawBody(vectorBody(c), c.signature, c.key ?? vectors.default_key)).toBe(c.valid);
      });
    }
  });

  describe("payload", () => {
    for (const c of vectors.payload) {
      it(c.name, () => {
        if (c.valid) expect(typeof Webhook.parsePayload(vectorBody(c))).toBe("object");
        else expect(() => Webhook.parsePayload(vectorBody(c))).toThrow(/not valid JSON/);
      });
    }
  });

  describe("coversAmount", () => {
    for (const c of vectors.covers_amount) {
      it(c.name, () => {
        expect(Webhook.coversAmount(c.payload, c.currency, c.total as number | string)).toBe(c.covers);
      });
    }
  });
});

function hmacHex(message: string): string {
  return createHmac("sha256", apiKey).update(message).digest("hex");
}

describe("Webhook.verifyRawBody", () => {
  it("accepts a valid signature", () => {
    const body = '{"order_id":"abc","status":"success"}';
    expect(Webhook.verifyRawBody(body, hmacHex(body), apiKey)).toBe(true);
  });

  it("rejects a wrong signature", () => {
    const body = '{"order_id":"abc","status":"success"}';
    expect(Webhook.verifyRawBody(body, "deadbeef", apiKey)).toBe(false);
  });

  it("rejects a tampered body", () => {
    const body = '{"order_id":"abc","status":"success"}';
    const sig = hmacHex(body);
    const tampered = '{"order_id":"abc","status":"cancelled"}';
    expect(Webhook.verifyRawBody(tampered, sig, apiKey)).toBe(false);
  });

  it("works with Buffer input", () => {
    const body = '{"order_id":"abc"}';
    expect(Webhook.verifyRawBody(Buffer.from(body), hmacHex(body), apiKey)).toBe(true);
  });

  it("works with Uint8Array input", () => {
    const body = '{"order_id":"abc"}';
    expect(Webhook.verifyRawBody(new TextEncoder().encode(body), hmacHex(body), apiKey)).toBe(true);
  });

  it("rejects an empty signature", () => {
    expect(Webhook.verifyRawBody("{}", "", apiKey)).toBe(false);
  });

  it("rejects an empty api key", () => {
    const body = '{"order_id":"abc"}';
    const sig = createHmac("sha256", "").update(body).digest("hex");
    expect(Webhook.verifyRawBody(body, sig, "")).toBe(false);
  });

  it("accepts an uppercase hex signature", () => {
    const body = '{"order_id":"abc"}';
    expect(Webhook.verifyRawBody(body, hmacHex(body).toUpperCase(), apiKey)).toBe(true);
  });

  it("rejects a header that is not exactly 64 hex characters", () => {
    const body = '{"order_id":"abc"}';
    const sig = hmacHex(body);
    expect(Webhook.verifyRawBody(body, sig.slice(0, 63), apiKey)).toBe(false);
    expect(Webhook.verifyRawBody(body, `${sig}0`, apiKey)).toBe(false);
    expect(Webhook.verifyRawBody(body, `${sig}\n`, apiKey)).toBe(false);
    expect(Webhook.verifyRawBody(body, "g".repeat(64), apiKey)).toBe(false);
  });
});

describe("Webhook.parsePayload", () => {
  it("returns a parsed object", () => {
    const body = '{"order_id":"abc","status":"success","amount":100.5}';
    const payload = Webhook.parsePayload(body);
    expect(payload.order_id).toBe("abc");
    expect(payload.amount).toBe(100.5);
  });

  it("rejects invalid JSON", () => {
    expect(() => Webhook.parsePayload("not json")).toThrow(/not valid JSON/);
  });

  it("rejects non-object JSON", () => {
    expect(() => Webhook.parsePayload("[1,2,3]")).toThrow(/not valid JSON/);
  });

  it("accepts Buffer input", () => {
    const payload = Webhook.parsePayload(Buffer.from('{"a":1}'));
    expect(payload.a).toBe(1);
  });

  it("accepts Uint8Array input", () => {
    const payload = Webhook.parsePayload(new TextEncoder().encode('{"a":1}'));
    expect(payload.a).toBe(1);
  });
});

describe("Webhook.coversAmount", () => {
  it("accepts an invoice issued for the total", () => {
    const payload = { initial_fiat_amount: 100, fiat_amount: 100, fiat_currency: "USD" };
    expect(Webhook.coversAmount(payload, "USD", 100)).toBe(true);
    expect(Webhook.coversAmount(payload, "usd", "100.00")).toBe(true);
    expect(Webhook.coversAmount({ ...payload, fiat_currency: "usd" }, "USD", 100)).toBe(true);
  });

  it("trusts the gateway's own underpay tolerance", () => {
    // A merchant may accept 20% short; the gateway then sends `success` with 80.
    const payload = { initial_fiat_amount: "100", fiat_amount: "80", fiat_currency: "EUR" };
    expect(Webhook.coversAmount(payload, "EUR", 100)).toBe(true);
  });

  it("refuses a webhook for a cheaper invoice", () => {
    const payload = { initial_fiat_amount: 1, fiat_amount: 1, fiat_currency: "USD" };
    expect(Webhook.coversAmount(payload, "USD", 500)).toBe(false);
  });

  it("allows only a cent of rounding", () => {
    expect(Webhook.coversAmount({ initial_fiat_amount: 99.99, fiat_currency: "USD" }, "USD", 100)).toBe(true);
    expect(Webhook.coversAmount({ initial_fiat_amount: 99.98, fiat_currency: "USD" }, "USD", 100)).toBe(false);
    expect(Webhook.coversAmount({ initial_fiat_amount: 120, fiat_currency: "USD" }, "USD", 100)).toBe(true);
  });

  it("counts the cent exactly for every amount up to 1000.00", () => {
    // 2.02 - 0.01 is a hair above 2.01 in binary floating point.
    expect(Webhook.coversAmount({ initial_fiat_amount: 2.01, fiat_currency: "USD" }, "USD", 2.02)).toBe(true);
    const wrong: number[] = [];
    for (let cents = 2; cents <= 100000; cents++) {
      const total = cents / 100;
      const oneShort = { initial_fiat_amount: (cents - 1) / 100, fiat_currency: "USD" };
      const twoShort = { initial_fiat_amount: (cents - 2) / 100, fiat_currency: "USD" };
      if (!Webhook.coversAmount(oneShort, "USD", total) || Webhook.coversAmount(twoShort, "USD", total)) {
        wrong.push(total);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("refuses another or a missing currency", () => {
    expect(Webhook.coversAmount({ initial_fiat_amount: 100000, fiat_currency: "IDR" }, "USD", 100)).toBe(false);
    expect(Webhook.coversAmount({ initial_fiat_amount: 100 }, "USD", 100)).toBe(false);
    expect(Webhook.coversAmount({ initial_fiat_amount: 100, fiat_currency: "USD" }, "", 100)).toBe(false);
    // Unknown on both sides is not a match.
    expect(Webhook.coversAmount({ initial_fiat_amount: 100 }, "", 100)).toBe(false);
  });

  it("refuses a payload without the issued amount", () => {
    expect(Webhook.coversAmount({ fiat_amount: 100, fiat_currency: "USD" }, "USD", 100)).toBe(false);
    expect(Webhook.coversAmount({ initial_fiat_amount: "x", fiat_currency: "USD" }, "USD", 100)).toBe(false);
    expect(Webhook.coversAmount({ initial_fiat_amount: null, fiat_currency: "USD" }, "USD", 100)).toBe(false);
    expect(Webhook.coversAmount({ initial_fiat_amount: "", fiat_currency: "USD" }, "USD", 100)).toBe(false);
  });

  it("refuses a total that is not a number", () => {
    const payload = { initial_fiat_amount: 100, fiat_currency: "USD" };
    expect(Webhook.coversAmount(payload, "USD", "")).toBe(false);
    expect(Webhook.coversAmount(payload, "USD", "abc")).toBe(false);
    expect(Webhook.coversAmount(payload, "USD", Number.NaN)).toBe(false);
  });
});
