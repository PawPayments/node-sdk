import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { DEFAULT_USER_AGENT, SDK_VERSION } from "../src/version.js";

describe("version", () => {
  it("is package.json's", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
    expect(SDK_VERSION).toBe(pkg.version);
    expect(DEFAULT_USER_AGENT).toBe(`pawpayments-node-sdk/${pkg.version}`);
  });
});
