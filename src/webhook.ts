import { createHmac, timingSafeEqual } from "node:crypto";

type RawBody = string | Buffer | Uint8Array;

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function hmac(message: RawBody, apiKey: string): string {
  return createHmac("sha256", apiKey).update(message).digest("hex");
}

// Hex-encoded HMAC-SHA256 digest, exactly as the gateway sends it.
const SIGNATURE_RE = /^[0-9a-f]{64}$/i;

// An amount's decimal form: sign, integer digits, fraction digits, exponent.
// Text may not carry an exponent; String(n) of a tiny or huge number does.
const DECIMAL_RE = /^([+-]?)([0-9]*)(?:\.([0-9]*))?(?:[eE]([+-]?[0-9]+))?$/;
const ASCII_WHITESPACE_RE = /^[ \t\n\r\f\v]+|[ \t\n\r\f\v]+$/g;
const MAX_INTEGER_DIGITS = 15;

/**
 * A webhook or order amount in whole cents, or null when it is not one.
 *
 * The rule every SDK follows (ci/webhook-vectors.json in the SDK monorepo): a
 * JSON number is read in its shortest round-trip decimal form (String(n):
 * 1.005 is 1.005, not the binary 1.00499999999999989...), text must hold a
 * plain decimal ("12", "12.50", ".5", "+3"; ASCII whitespace around it
 * ignored), negative amounts and amounts of 10^15 or more are refused, and
 * cents round half up from the decimal form (1.005 is 101 cents). Decimal
 * digits, not binary floats, all the way: cents are a BigInt.
 */
function cents(value: unknown): bigint | null {
  let text: string;
  if (typeof value === "number") text = String(value);
  else if (typeof value === "string") text = value.replace(ASCII_WHITESPACE_RE, "");
  else return null;

  const match = DECIMAL_RE.exec(text);
  if (!match) return null;
  const [, sign = "", integer = "", fraction = "", exponent] = match;
  if (integer === "" && fraction === "") return null;
  if (exponent !== undefined && typeof value !== "number") return null;

  // The significant digits and how many of them are left of the point.
  const all = integer + fraction;
  const digits = all.replace(/^0+/, "");
  const point = integer.length + Number(exponent ?? 0) - (all.length - digits.length);
  if (digits === "") return 0n; // zero, whatever its sign
  if (sign === "-" || point > MAX_INTEGER_DIGITS) return null;

  // Thousandths, truncated, then half up to cents.
  const length = point + 3;
  const milli = length > 0 ? BigInt(digits.slice(0, length).padEnd(length, "0")) : 0n;
  return milli / 10n + (milli % 10n >= 5n ? 1n : 0n);
}

export const Webhook = {
  /** The request header that carries a webhook's signature (see verifyRawBody()). */
  SIGNATURE_HEADER: "X-Paw-Signature",

  verifyRawBody(rawBody: RawBody, headerSignature: string, apiKey: string): boolean {
    // An empty key makes the HMAC computable by anyone.
    if (!apiKey || typeof headerSignature !== "string" || !SIGNATURE_RE.test(headerSignature)) {
      return false;
    }
    return safeEqual(hmac(rawBody, apiKey), headerSignature.toLowerCase());
  },

  parsePayload(rawBody: RawBody): Record<string, unknown> {
    let parsed: unknown;
    try {
      // Bytes that are not UTF-8 are refused, not replaced; a byte order mark
      // is kept, and JSON.parse refuses it (as the PHP and Python SDKs do).
      const text =
        typeof rawBody === "string"
          ? rawBody
          : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(rawBody);
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Invalid webhook payload: not valid JSON");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid webhook payload: not valid JSON");
    }
    return parsed as Record<string, unknown>;
  },

  /**
   * Whether a paid (`success` / `paid_over`) webhook pays an amount you are
   * about to settle, e.g. an order total.
   *
   * The gateway has already judged the payment against its own invoice: it
   * sends `success` only when what arrived is within that invoice's underpay
   * tolerance — whichever one the merchant configured, which the webhook does
   * not carry — and `paid_over` when more arrived. What is left is to check
   * that the invoice is for this amount: it was issued (`initial_fiat_amount`)
   * for at least `total`, in `currency`, give or take a cent of rounding. So a
   * genuine webhook for a cheaper invoice — one made with a stolen API key and
   * an `extra` naming this order, say — never settles it.
   *
   * Every paid webhook the gateway sends carries `initial_fiat_amount`; a
   * payload without it is refused. Amounts are JSON numbers or plain decimal
   * text (`"100.00"`), compared in whole cents rounded half up (1.005 is 101
   * cents); hex, exponents, negative amounts and anything else are refused,
   * exactly as in the PHP and Python SDKs.
   */
  coversAmount(payload: Record<string, unknown>, currency: string, total: number | string): boolean {
    const paidCurrency = payload.fiat_currency;
    if (typeof paidCurrency !== "string" || !paidCurrency) return false;
    if (paidCurrency.toUpperCase() !== String(currency ?? "").toUpperCase()) return false;

    const issued = cents(payload.initial_fiat_amount);
    const expected = cents(total);
    if (issued === null || expected === null) return false;

    // One cent absorbs rounding of the fiat amounts on either side.
    return issued >= expected - 1n;
  },
};
