import { BaseResource, segment } from "./_base.js";
import type {
  BatchPayoutItem,
  CreatePayoutParams,
  FeeBearer,
  ListResult,
  PayoutFiatCurrency,
  PayoutListParams,
  PayoutQuoteParams,
  RequestOptions,
} from "../types.js";

export interface Payout {
  order_id: string;
  status?: string | null;
  address?: string | null;
  amount?: number | string | null;
  fiat_amount_usd?: number | string | null;
  /** Total USD debited from your balance. */
  debit_usd?: number | null;
  currency?: string | null;
  ref?: string | null;
  fee?: number | string | null;
  fee_usd?: number | string | null;
  energy_fee_usd?: number | string | null;
  fee_bearer?: FeeBearer | null;
  txid?: string | null;
  tx_hashes?: string[] | null;
  created_at?: number | string | null;
  processed_at?: number | string | null;
  voided?: boolean | null;
  voided_at?: number | string | null;
  voided_reason?: string | null;
  [key: string]: unknown;
}

export interface PayoutCreated {
  order_id: string;
  [key: string]: unknown;
}

/** The statuses a payout is stored with (the API's PAYOUT_STATUSES). */
export type PayoutStatus = "pending" | "first_payout_review" | "processing" | "success" | "failed" | "cancelled";

export interface BatchPayoutItemResult {
  /** The status the item's payout is stored with: `pending`, or `first_payout_review` when it is held for review,
   *  or a later one when the same `x-uniq-id` is answered again; `failed` with `error` and no `order_id` when the
   *  item was not created. */
  status: PayoutStatus;
  order_id?: string | null;
  error?: string | null;
  /** Why the item was refused, machine-readable (e.g. `BELOW_MINIMUM`). */
  reason?: string | null;
  [key: string]: unknown;
}

export interface PayoutQuote {
  asset: string;
  amount: number;
  fiat_currency: PayoutFiatCurrency;
  fee_bearer: FeeBearer;
  /** `amount` in the asset, at the current rate. */
  asset_amount: number;
  amount_usd: number;
  fee_amount: number;
  fee_usd: number;
  /** What arrives at the address, in the asset. */
  recipient_amount: number;
  /** What your balance is debited, in USD. */
  debit_usd: number;
  min_amount?: number | null;
  quoted_at: number;
  [key: string]: unknown;
}

export interface BatchPayoutResult {
  batch_id: string;
  items: BatchPayoutItemResult[];
  [key: string]: unknown;
}

function uuid4(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  // RFC 4122 v4 fallback
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export class PayoutsResource extends BaseResource {
  create(params: CreatePayoutParams, options?: RequestOptions): Promise<PayoutCreated> {
    return this.client.request<PayoutCreated>(
      { method: "POST", path: "/api/v2/payouts", body: params },
      { ...options, uniqId: options?.uniqId ?? uuid4() },
    );
  }

  get(payoutId: string): Promise<Payout> {
    return this.client.request<Payout>({
      method: "GET",
      path: `/api/v2/payouts/${segment(payoutId)}`,
    });
  }

  list(params?: PayoutListParams): Promise<ListResult<Payout>> {
    return this.client.requestList<Payout>({
      method: "GET",
      path: "/api/v2/payouts",
      query: params as Record<string, unknown> | undefined,
    });
  }

  /** Price a payout without creating it (no whitelisted IP needed). */
  quote(params: PayoutQuoteParams): Promise<PayoutQuote> {
    return this.client.request<PayoutQuote>({
      method: "GET",
      path: "/api/v2/payouts/quote",
      query: params as unknown as Record<string, unknown>,
    });
  }

  batch(items: BatchPayoutItem[], options?: RequestOptions): Promise<BatchPayoutResult> {
    return this.client.request<BatchPayoutResult>(
      { method: "POST", path: "/api/v2/payouts/batch", body: { items } },
      { ...options, uniqId: options?.uniqId ?? uuid4() },
    );
  }
}
