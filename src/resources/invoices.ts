import { BaseResource, segment } from "./_base.js";
import type { WebhookProbeResult } from "./notifications.js";
import type {
  CreateInvoiceParams,
  DirectRefundParams,
  FeeBearer,
  InvoiceListParams,
  InvoiceAddressFlow,
  InvoiceQuoteParams,
  ListResult,
  PayerInfo,
  SimulateInvoiceParams,
} from "../types.js";

export interface Invoice extends InvoiceAddressFlow {
  order_id: string;
  external_id?: string | null;
  status?: string | null;
  asset?: string | null;
  initial_asset?: string | null;
  type?: string | null;
  amount?: number | string | null;
  initial_amount?: number | string | null;
  fiat_amount?: number | string | null;
  initial_fiat_amount?: number | string | null;
  fiat_currency?: string | null;
  billing_type?: string | null;
  /** XRP only: the destination tag the payment must carry. */
  deposit_tag?: number | null;
  extra?: string | null;
  title?: string | null;
  description?: string | null;
  expires_at?: number | string | null;
  metadata?: Record<string, unknown> | null;
  fee_bearer?: string | null;
  /** Total fee in `asset`: the commission plus the network costs passed on with it. */
  fee_amount?: number | null;
  /** The same fee in `fiat_currency`. */
  fee_fiat_amount?: number | null;
  underpay_tolerance?: number | null;
  accepted_coins?: string[] | null;
  excluded_coins?: string[] | null;
  on_paid_url?: string | null;
  on_cancel_url?: string | null;
  notify_url?: string | null;
  price_modifier?: number | null;
  original_amount?: number | string | null;
  payer_info?: PayerInfo | null;
  permanent_address_id?: string | null;
  user_id?: string | null;
  received_amount?: number | string | null;
  txid?: string | null;
  payment_url?: string | null;
  webhook_format?: string | null;
  created_at?: number | string | null;
  processed_at?: number | string | null;
  [key: string]: unknown;
}

export interface NotifyQueued {
  message: string;
  [key: string]: unknown;
}

export interface InvoiceQuoteItem {
  asset: string;
  /** What the payer sends, in `asset`. */
  amount: number;
  fee_amount: number;
  fee_fiat_amount: number;
  /** What your balance is credited, in USD, when the payer sends exactly `amount`. */
  credit_usd: number;
  [key: string]: unknown;
}

export interface InvoiceQuoteUnavailable {
  asset: string;
  reason: string;
  [key: string]: unknown;
}

export interface InvoiceQuote {
  fiat_currency: string;
  amount: number;
  original_amount?: number | null;
  fee_bearer: FeeBearer;
  quoted_at: number;
  quotes: InvoiceQuoteItem[];
  unavailable: InvoiceQuoteUnavailable[];
  [key: string]: unknown;
}

export interface DirectRefund {
  status: "refunding";
  refund_address: string;
  [key: string]: unknown;
}

export interface SimulatedInvoice {
  invoice: Invoice;
  webhook?: WebhookProbeResult | null;
  [key: string]: unknown;
}

export class InvoicesResource extends BaseResource {
  create(params: CreateInvoiceParams): Promise<Invoice> {
    return this.client.request<Invoice>({
      method: "POST",
      path: "/api/v2/invoices",
      body: params,
    });
  }

  get(orderId: string): Promise<Invoice> {
    return this.client.request<Invoice>({
      method: "GET",
      path: `/api/v2/invoices/${segment(orderId)}`,
    });
  }

  list(params?: InvoiceListParams): Promise<ListResult<Invoice>> {
    return this.client.requestList<Invoice>({
      method: "GET",
      path: "/api/v2/invoices",
      query: params as Record<string, unknown> | undefined,
    });
  }

  notify(orderId: string): Promise<NotifyQueued> {
    return this.client.request<NotifyQueued>({
      method: "POST",
      path: `/api/v2/invoices/${segment(orderId)}/notify`,
    });
  }

  /** Price an invoice without creating it. */
  quote(params: InvoiceQuoteParams): Promise<InvoiceQuote> {
    return this.client.request<InvoiceQuote>({
      method: "GET",
      path: "/api/v2/invoices/quote",
      query: params as unknown as Record<string, unknown>,
    });
  }

  /**
   * Refund a `high_risk` payment: to the address it came from, or to
   * `refund_address` (which needs a whitelisted IP, as payouts do).
   */
  refund(orderId: string, params?: DirectRefundParams): Promise<DirectRefund> {
    return this.client.request<DirectRefund>({
      method: "POST",
      path: `/api/v2/invoices/${segment(orderId)}/refund`,
      body: params ?? {},
    });
  }

  /** Sandbox keys only: move a sandbox invoice into `status`. */
  simulate(orderId: string, params: SimulateInvoiceParams): Promise<SimulatedInvoice> {
    return this.client.request<SimulatedInvoice>({
      method: "POST",
      path: `/api/v2/invoices/${segment(orderId)}/simulate`,
      body: params,
    });
  }
}
