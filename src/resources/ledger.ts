import { BaseResource } from "./_base.js";
import type { LedgerListParams, ListResult } from "../types.js";

export interface LedgerEntry {
  type: "income" | "payout" | "refund";
  /** income: USD credited; payout: USD debited; refund: the deposit returned, in `asset` units. */
  amount?: number | null;
  /** Signed USD effect on your balance: the entries sum to `available` of `balance.get()`. */
  balance_change: number;
  reference_id: string;
  /** refund: whether `reference_id` is an invoice or an orphan payment. */
  source?: "invoice" | "orphan" | null;
  invoice_id?: string | null;
  currency?: string | null;
  asset?: string | null;
  fee?: number | null;
  status?: string | null;
  /** payout: its `ref` (`energy_fee` for a TRON network-energy charge). */
  ref?: string | null;
  /** income: the invoice's own amount, in `invoice_currency`. */
  invoice_amount?: number | null;
  invoice_currency?: string | null;
  created_at?: number | null;
  [key: string]: unknown;
}

export class LedgerResource extends BaseResource {
  list(params?: LedgerListParams): Promise<ListResult<LedgerEntry>> {
    return this.client.requestList<LedgerEntry>({
      method: "GET",
      path: "/api/v2/ledger",
      query: params as Record<string, unknown> | undefined,
    });
  }
}
