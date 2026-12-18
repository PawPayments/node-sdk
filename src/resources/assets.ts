import { BaseResource } from "./_base.js";

export interface Asset {
  asset: string;
  symbol: string;
  chain: string;
  type: string;
  network_family?: string | null;
  /** Smallest invoice, in USD. */
  min_amount: number;
  enabled: boolean;
  /** Whether you can create payouts in this asset. */
  payouts_enabled?: boolean;
  /** Smallest payout, in the asset's units; null: no minimum. */
  min_payout_amount?: number | null;
  [key: string]: unknown;
}

export class AssetsResource extends BaseResource {
  list(): Promise<Asset[]> {
    return this.client.request<Asset[]>({ method: "GET", path: "/api/v2/assets" });
  }
}
