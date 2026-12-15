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
