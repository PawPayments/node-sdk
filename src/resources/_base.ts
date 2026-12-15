import type { PawPayments } from "../client.js";

export class BaseResource {
  constructor(protected readonly client: PawPayments) {}
}

/**
 * Encode an ID as one path segment, so `/`, `..` or `?` stay inside it.
 * Dots are not encoded and URL parsing resolves a `.` or `..` segment to
 * another path, so an ID made only of those is refused.
 */
export function segment(id: string): string {
  const text = String(id);
  if (text === "" || text === "." || text === "..") {
    throw new Error(`PawPayments: invalid id ${JSON.stringify(text)}`);
  }
  return encodeURIComponent(text);
}
