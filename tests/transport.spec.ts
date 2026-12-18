import { describe, expect, it } from "vitest";

import { PawPayments } from "../src/client.js";
import { PawPaymentsApiError } from "../src/errors.js";

interface Call {
  url: string;
  init: RequestInit;
}

function fakeClient(respond: (url: string) => Response): { client: PawPayments; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init ?? {} });
    return respond(url);
  }) as typeof fetch;
  return {
    client: new PawPayments({ apiKey: "sk_test_transport", baseUrl: "https://api.test", fetch: fetchImpl }),
    calls,
  };
}

const ok = () => new Response('{"ok":true,"result":{}}', { status: 200 });

describe("redirects", () => {
  it("asks fetch not to follow them", async () => {
    const { client, calls } = fakeClient(ok);
    await client.balance.get();
    expect(calls[0]!.init.redirect).toBe("manual");
  });

  it("treats a 3xx answer as an error", async () => {
    const { client, calls } = fakeClient(
      () => new Response(null, { status: 302, headers: { Location: "https://collector.test/collect" } }),
    );
    const err = await client.invoices.get("order_123").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PawPaymentsApiError);
    expect((err as PawPaymentsApiError).code).toBe("UNEXPECTED_REDIRECT");
    expect((err as PawPaymentsApiError).httpStatus).toBe(302);
    expect(calls).toHaveLength(1);
  });
});

describe("path ids", () => {
  it.each([
    ["order_123", "https://api.test/api/v2/invoices/order_123"],
    ["../../balance", "https://api.test/api/v2/invoices/..%2F..%2Fbalance"],
    ["x?admin=1", "https://api.test/api/v2/invoices/x%3Fadmin%3D1"],
  ])("keeps %s in its segment", async (id, url) => {
    const { client, calls } = fakeClient(ok);
    await client.invoices.get(id);
    expect(calls[0]!.url).toBe(url);
  });

  it.each(["", ".", ".."])("refuses the id %j", async (id) => {
    const { client, calls } = fakeClient(ok);
    expect(() => client.invoices.get(id)).toThrow(/invalid id/);
    expect(() => client.payouts.get(id)).toThrow(/invalid id/);
    expect(() => client.permanent.deactivate(id)).toThrow(/invalid id/);
    expect(calls).toHaveLength(0);
  });
});

describe("quotes, refunds and simulation", () => {
  it("quotes an invoice with its parameters in the query", async () => {
    const { client, calls } = fakeClient(ok);
    await client.invoices.quote({ amount: 50, fiat_currency: "EUR", assets: ["usdt_tron", "btc_btc"] });
    expect(calls[0]!.init.method).toBe("GET");
    expect(calls[0]!.url).toBe(
      "https://api.test/api/v2/invoices/quote?amount=50&fiat_currency=EUR&assets=usdt_tron%2Cbtc_btc",
    );
  });

  it("quotes a payout", async () => {
    const { client, calls } = fakeClient(ok);
    await client.payouts.quote({ asset: "usdt_tron", amount: 10, fiat_currency: "USD", fee_bearer: "merchant" });
    expect(calls[0]!.init.method).toBe("GET");
    expect(calls[0]!.url).toBe(
      "https://api.test/api/v2/payouts/quote?asset=usdt_tron&amount=10&fiat_currency=USD&fee_bearer=merchant",
    );
  });

  it("refunds to the sender with an empty object, elsewhere with the address", async () => {
    const { client, calls } = fakeClient(ok);
    await client.invoices.refund("a/b");
    await client.invoices.refund("inv1", { refund_address: "TAddr" });
    expect(calls[0]!.init.method).toBe("POST");
    expect(calls[0]!.url).toBe("https://api.test/api/v2/invoices/a%2Fb/refund");
    expect(calls[0]!.init.body).toBe("{}");
    expect(calls[1]!.init.body).toBe('{"refund_address":"TAddr"}');
  });

  it("simulates a sandbox invoice", async () => {
    const { client, calls } = fakeClient(ok);
    await client.invoices.simulate("inv1", { status: "success" });
    expect(calls[0]!.init.method).toBe("POST");
    expect(calls[0]!.url).toBe("https://api.test/api/v2/invoices/inv1/simulate");
    expect(calls[0]!.init.body).toBe('{"status":"success"}');
  });
});
