# Changelog

The section of each version is the text of its GitHub Release.

## 2.2.0 — 2026-12-18

### Behaviour changes

- `Webhook.coversAmount()` compares amounts in whole cents taken from their decimal form, rounded half up: 1.005 is 101 cents (it was 100, from the binary float). Amounts must be plain decimals such as `"100"` or `"100.50"`: hex (`"0x10"` counted as 16), binary and octal (`"0b1"`, `"0o7"`), exponents (`"1e2"` counted as 100), negative amounts and amounts of 10^15 or more are refused now, so the check returns false. `fiat_currency` must be a string. The PHP and Python SDKs follow the same rule.
- `Webhook.parsePayload()` throws for a `Buffer` / `Uint8Array` body that is not valid UTF-8; it used to be decoded with replacement characters.
- `PermanentFamily` is the list of families the API can issue a permanent address on: `dogecoin` is added, `ton` (which the API refuses) is gone. `PermanentAddress` has `deactivated_at` and no longer the `asset` field the API never sends.

### New

- `invoices.quote()`, `invoices.refund()`, `invoices.simulate()` and `payouts.quote()`: the invoice and payout quotes, the refund of a `high_risk` payment and the sandbox simulation, with their types.
- `SUPPORTED_FIATS`, the fiat currencies an invoice can be created in (`FiatCurrency` is derived from it).
- `Webhook.SIGNATURE_HEADER` (`"X-Paw-Signature"`).
- Types follow the API: `WebhookFormat` has `coinpayments` and `coinpayments_v2`; `Invoice` has `deposit_tag`, `fee_amount` and `fee_fiat_amount`; `Payout` has `debit_usd`; `BatchPayoutItemResult` has `reason`, and its `status` is any stored payout status (`PayoutStatus`: `first_payout_review` for an item held for review, a later status when the same key is answered again), not only `pending` / `failed`; `Asset` has `payouts_enabled` and `min_payout_amount`; `LedgerEntry` has the statement fields of the ledger (`balance_change`, `source`, `ref`, `invoice_amount`, `invoice_currency`), and its `amount` is optional (a refund entry may have none).

### Documentation

- `fee_bearer` of a payout: when omitted, the API's default applies, which is `client`; the type comment and the README said `merchant`.
- `uniqId`: the same key with the same request returns the first answer, so retry a payout with the same key; the README said a repeated key was refused, which made a retry with a new key pay twice.

### Other changes

- The `BatchPayoutItem` and `PayoutListParams` types are aliases of `CreatePayoutParams` and `InvoiceListParams`, which have the same fields; both names stay.

## 2.1.2 — 2026-12-15

- Requests never follow a redirect, so the `x-api-key` header never reaches another host; a 3xx answer throws `PawPaymentsApiError` with the code `UNEXPECTED_REDIRECT`.
- An empty id, `.` or `..` throws before any request (ids were already encoded as one path segment).

## 2.1.1 — 2026-10-15

- `Webhook.coversAmount()` compares in whole cents, so an invoice issued one cent short of the total is accepted for every amount; floating-point rounding refused it for some.
- The first 2.1 release on npm, with the changes of 2.1.0; published through npm Trusted Publishing, with provenance.

## 2.1.0 — 2026-10-10

- New `Webhook.coversAmount(payload, currency, total)`: whether a paid webhook settles an amount, such as an order total. It needs the same currency and an invoice issued (`initial_fiat_amount`) for at least the total, give or take a cent; a payload without `initial_fiat_amount` is refused. Whether enough arrived is the gateway's call: it sends `success` only within the underpay tolerance you configured.
- `Webhook.verifyRawBody()` returns false for an empty API key and for a signature header that is not exactly 64 hex characters.
- Not published to npm (the publish failed); 2.1.1 carries these changes.

## 2.0.1 — 2026-06-02

- `payouts.create()` and `payouts.batch()` take `fee_bearer` (`"merchant"` or `"client"`) in their types.

## 2.0.0-p1 — 2026-05-21

- Request and response types follow what the API sends and accepts: assets, invoices (with `address_to` / `address_from` and `webhook_format`), payouts, batch payout results, ledger entries, notifications, rates, permanent-address deactivation and the invoice notify answer. Fields the API never sent, such as `Asset.name` and `BatchPayoutResult.count`, are gone.
- `SDK_VERSION` is exported; the `User-Agent` reports it.
- The webhook helpers also take a `Uint8Array` body.

## 2.0.0 — 2026-05-18

- First release for the PawPayments Native V2 API: TypeScript, no runtime dependencies; assets, rates, balance, invoices, payouts (with idempotency keys), ledger, notifications and permanent addresses; webhook signature verification (`Webhook.verifyRawBody()`, `Webhook.parsePayload()`); API errors as `PawPaymentsApiError`.
