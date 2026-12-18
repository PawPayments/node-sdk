/** The `fiat_currency` values an invoice can be created in (ISO 4217, upper case). */
export const SUPPORTED_FIATS = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "CHF",
  "JPY",
  "NZD",
  "SGD",
  "HKD",
  "NGN",
  "KRW",
  "ILS",
  "RON",
  "ARS",
  "INR",
  "IDR",
  "MXN",
  "MYR",
  "TRY",
  "PLN",
  "BRL",
  "THB",
] as const;
export type FiatCurrency = (typeof SUPPORTED_FIATS)[number];
export type PayoutFiatCurrency = FiatCurrency | "native";
export type BillingType = "VARY" | "STATIC";
export type FeeBearer = "merchant" | "client";
export type WebhookFormat =
  | "native_v2"
  | "cryptomus"
  | "heleket"
  | "nowpayments"
  | "coinpayments"
  | "coinpayments_v2";
/** Address families a permanent address can be created on (the API may not offer every one). */
export type PermanentFamily =
  | "tron"
  | "evm"
  | "solana"
  | "bitcoin"
  | "litecoin"
  | "bitcoincash"
  | "dogecoin"
  | "xrp";
export type SortField = "created_at" | "amount";
export type SortOrder = "asc" | "desc";
export type LedgerType = "income" | "payout" | "refund";

export interface Pagination {
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

export interface ListResult<T> {
  items: T[];
  pagination: Pagination;
}

export interface PayerInfo {
  email?: string;
  name?: string;
  ip?: string;
}

export interface CreateInvoiceParams {
  amount: number | string;
  fiat_currency: FiatCurrency;
  billing_type: BillingType;
  asset?: string;
  chain?: string;
  extra?: string;
  notify_url?: string;
  ttl?: number;
  metadata?: Record<string, unknown>;
  title?: string;
  description?: string;
  underpay_tolerance?: number;
  accepted_coins?: string[];
  excluded_coins?: string[];
  on_paid_url?: string;
  on_cancel_url?: string;
  price_modifier?: number;
  fee_bearer?: FeeBearer;
  payer_info?: PayerInfo;
  webhook_format?: WebhookFormat;
  permanent_address?: boolean;
  user_id?: string;
}

export interface InvoiceListParams {
  page?: number;
  per_page?: number;
  sort?: SortField;
  order?: SortOrder;
  date_from?: string;
  date_to?: string;
  order_ids?: string[] | string;
  status?: string;
  asset?: string;
}

export interface InvoiceAddressFlow {
  address_to?: string | null;
  address_from?: string | null;
}

export interface CreatePayoutParams {
  address: string;
  amount: number | string;
  fiat_currency: PayoutFiatCurrency;
  asset: string;
  ref?: string;
  /**
   * Who pays the network fee; the API's default when omitted
   * (https://docs.pawpayments.com/payouts#who-pays-fee_bearer).
   */
  fee_bearer?: FeeBearer;
}

/** `GET /api/v2/payouts/quote`: a payout priced without creating it. */
export interface PayoutQuoteParams {
  asset: string;
  amount: number | string;
  fiat_currency: PayoutFiatCurrency;
  fee_bearer?: FeeBearer;
  /** With it the network fee is priced for that recipient, and the address is checked. */
  address?: string;
}

/** `GET /api/v2/invoices/quote`: an invoice priced without creating it. */
export interface InvoiceQuoteParams {
  amount: number | string;
  fiat_currency?: FiatCurrency;
  /** Asset keys to price; omitted: every asset the hosted checkout offers. */
  assets?: string[] | string;
  fee_bearer?: FeeBearer;
  price_modifier?: number;
}

/** `POST /api/v2/invoices/{id}/refund`, the refund of a `high_risk` payment. */
export interface DirectRefundParams {
  /** Where to send it; omitted: back to the address the payment came from. */
  refund_address?: string;
}

export type SimulateStatus =
  | "success"
  | "partially_paid"
  | "paid_over"
  | "expired"
  | "cancelled"
  | "failed"
  | "high_risk"
  | "refunded";

/** `POST /api/v2/invoices/{id}/simulate` (sandbox keys only). */
export interface SimulateInvoiceParams {
  status: SimulateStatus;
  /** In the invoice's `fiat_currency`; omitted: a value that fits `status`. */
  paid_amount?: number | string;
  send_webhook?: boolean;
  notify_url?: string;
}

/** One payout of a batch: the same fields as a single payout. */
export type BatchPayoutItem = CreatePayoutParams;

/** Payouts are listed with the same filters as invoices. */
export type PayoutListParams = InvoiceListParams;

export interface LedgerListParams {
  page?: number;
  per_page?: number;
  date_from?: string;
  date_to?: string;
  type?: LedgerType;
}

export interface NotificationListParams {
  page?: number;
  per_page?: number;
  invoice_id?: string;
}

export interface CreatePermanentParams {
  user_id: string;
  /** Provide either `family` or `asset` (or both). */
  family?: PermanentFamily;
  /** Asset key (e.g. `usdt_tron`). Used to infer `family` when omitted. */
  asset?: string;
  notify_url?: string;
  metadata?: Record<string, unknown>;
}

export interface PermanentListParams {
  page?: number;
  per_page?: number;
  user_id?: string;
  family?: PermanentFamily;
  active?: boolean;
}

export interface RatesParams {
  base?: FiatCurrency;
  assets?: string[] | string;
}

export interface RequestOptions {
  uniqId?: string;
  signal?: AbortSignal;
}

export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json };
