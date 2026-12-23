import { describe, expect, it } from "vitest";

import { formatMinor, netLabel, toMinor, toSignedMinor } from "@/lib/money";

describe("formatMinor", () => {
  it("formats minor units with the currency symbol", () => {
    expect(formatMinor(12345, "ILS")).toBe("₪123.45");
    expect(formatMinor(0, "USD")).toBe("$0.00");
  });

  it("puts the minus sign before the symbol", () => {
    expect(formatMinor(-500, "EUR")).toBe("-€5.00");
  });

  it("falls back to the code for a currency without a symbol", () => {
    expect(formatMinor(1000, "THB")).toBe("THB 10.00");
  });
});

describe("toMinor", () => {
  it("rounds to whole minor units instead of leaking float error", () => {
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor("0.29")).toBe(29);
  });

  it("rejects negatives and non-numbers", () => {
    expect(toMinor("-5")).toBeNull();
    expect(toMinor("abc")).toBeNull();
  });
});

describe("toSignedMinor", () => {
  it("accepts an explicit sign", () => {
    expect(toSignedMinor("-50")).toBe(-5000);
    expect(toSignedMinor("+12.50")).toBe(1250);
  });

  it("rejects malformed input rather than guessing", () => {
    expect(toSignedMinor("-+50")).toBeNull();
    expect(toSignedMinor("50abc")).toBeNull();
  });
});

describe("netLabel", () => {
  it("marks wins with a plus", () => {
    expect(netLabel(3000, "ILS")).toBe("+₪30.00");
    expect(netLabel(-3000, "ILS")).toBe("-₪30.00");
    expect(netLabel(0, "ILS")).toBe("₪0.00");
  });
});
