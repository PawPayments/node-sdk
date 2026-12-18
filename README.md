# PawPayments — Node.js SDK

Official Node.js SDK for the [PawPayments](https://pawpayments.com) Native V2 API.
Lightweight, TypeScript-first, no runtime dependencies (uses built-in `fetch`).

## Install

```bash
npm install @pawpayments/sdk
# or
pnpm add @pawpayments/sdk
# or
yarn add @pawpayments/sdk
```

Requires Node.js **18+**.

## Quickstart

```ts
import { PawPayments } from "@pawpayments/sdk";

const paw = new PawPayments({ apiKey: process.env.PAW_API_KEY! });

const invoice = await paw.invoices.create({
  amount: 25,
  fiat_currency: "USD",
  billing_type: "STATIC",
  asset: "usdt_tron",
  description: "Pro plan, 1 month",
  notify_url: "https://example.com/paw/webhook",
});

console.log(invoice.payment_url);
```

`SUPPORTED_FIATS` (and the `FiatCurrency` type) lists the `fiat_currency`
values an invoice can be created in. Payouts additionally accept `"native"` to
send a raw crypto amount.

## Resources

| Group | Methods |
|-------|---------|
| `paw.assets` | `list()` |
| `paw.rates` | `get({ base, assets })` |
| `paw.balance` | `get()` |
| `paw.invoices` | `create()`, `get(id)`, `list()`, `notify(id)`, `quote(params)`, `refund(id, { refund_address }?)`, `simulate(id, params)` (sandbox keys) |
| `paw.payouts` | `create(params, { uniqId })`, `get(id)`, `list()`, `batch(items, { uniqId })`, `quote(params)` |
| `paw.ledger` | `list({ type, ... })` |
| `paw.notifications` | `list()`, `test(url?)` |
| `paw.permanent` | `create()`, `get(id)`, `list()`, `deactivate(id)` |

`paw.payouts.create` and `paw.payouts.batch` send `uniqId` (a UUIDv4) as the
`x-uniq-id` header, the payout's idempotency key; if omitted, the SDK generates
one with `crypto.randomUUID()`. The same key with the same request returns the
first answer again instead of paying twice. So generate the key yourself, keep
it with the payout, and after a timeout or a network error send the request
again with the **same** key: a new key is a new payout. The same key with a
different request, or while the first one is still running, is refused with 409
`DUPLICATE`; a refused payout (400 `PAYOUT_FAILED`) frees the key. Re-sending a
batch with its key never pays an item twice. How long a key is kept:
[Authentication](https://docs.pawpayments.com/authentication#payouts-and-ip-allowlists).
Payout requests use `address`. Invoice responses expose `address_to` and may
include `address_from`.

Each payout (and each batch item) accepts an optional `fee_bearer`,
`"merchant"` or `"client"`: who pays the network fee. When it is omitted the
API's default applies; see
[Who pays: `fee_bearer`](https://docs.pawpayments.com/payouts#who-pays-fee_bearer).
`paw.payouts.quote()` shows what a payout would cost before you create it.

```ts
const uniqId = crypto.randomUUID(); // stored with the payout, reused on retry
await paw.payouts.create(
  {
    address: "T…",
    amount: 50,
    fiat_currency: "USD",
    asset: "usdt_tron",
    fee_bearer: "client",
  },
  { uniqId },
);
```

## Webhook verification

Verify the signature header (`Webhook.SIGNATURE_HEADER`, `X-Paw-Signature`)
against the raw request body:

```ts
import { Webhook } from "@pawpayments/sdk";
import express from "express";

const app = express();
app.post("/paw/webhook", express.raw({ type: "application/json" }), (req, res) => {
  const sigHeader = req.header(Webhook.SIGNATURE_HEADER) ?? ""; // X-Paw-Signature
  if (!Webhook.verifyRawBody(req.body, sigHeader, process.env.PAW_API_KEY!)) {
    return res.status(401).end();
  }
  const payload = Webhook.parsePayload(req.body);
  // …handle invoice updates
  res.status(200).end();
});
```

Verification always fails for an empty API key or a header that is not exactly
64 hex characters, so an unconfigured integration never accepts a webhook.

Before settling an order on a `success` / `paid_over` webhook, check that it
pays that order: `Webhook.coversAmount(payload, orderCurrency, orderTotal)`
requires the order's currency and an invoice issued (`initial_fiat_amount`) for
at least the order total, give or take a cent. Whether enough arrived is the
gateway's call — it sends `success` only within the underpay tolerance you
configured — so a slightly short `fiat_amount` still settles the order, while a
webhook for some other, cheaper invoice whose `extra` names it never does.

Amounts are JSON numbers or plain decimal text (`"100.00"`), compared in whole
cents rounded half up from their decimal form (1.005 is 101 cents, never the
binary 1.00499…); hex, exponents, separators, negative amounts and amounts of
10^15 or more are refused. The PHP and Python SDKs follow the same rule, pinned
by shared test vectors.

## Errors

Every API failure (HTTP 4xx/5xx, network, or invalid JSON) throws a
`PawPaymentsApiError` carrying `code`, `httpStatus`, optional `details`:

```ts
import { PawPaymentsApiError } from "@pawpayments/sdk";

try {
  await paw.invoices.create({ /* ... */ });
} catch (err) {
  if (err instanceof PawPaymentsApiError) {
    console.error(err.code, err.httpStatus, err.message, err.details);
  }
}
```

## Testing

- `pnpm test` — webhook, transport and version unit tests (no network), including
  the webhook vectors the PHP and Python SDKs share (`tests/webhook-vectors.json`).
- `PAW_API_KEY=… pnpm test:live` — live happy-path + negative cases against `https://api.pawpayments.com`. Tests skip silently if `PAW_API_KEY` is not set.
- `pnpm typecheck` — TypeScript strict check.
- `pnpm build` — emits `dist/index.{js,mjs,d.ts}`.

## License

MIT
