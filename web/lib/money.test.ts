import { describe, expect, it } from "vitest";

import { formatMinor, netLabel, toInput, toMinor } from "@/lib/money";

describe("formatMinor", () => {
  it("formats minor units with the currency symbol", () => {
    expect(formatMinor(12345, "ILS")).toBe("₪123.45");
    expect(formatMinor(1250, "USD")).toBe("$12.50");
  });

  it("leaves out the cents of a whole amount, and separates thousands", () => {
    expect(formatMinor(0, "USD")).toBe("$0");
    expect(formatMinor(10000, "ILS")).toBe("₪100");
    expect(formatMinor(1234500, "ILS")).toBe("₪12,345");
  });

  it("puts the minus sign before the symbol", () => {
    expect(formatMinor(-500, "EUR")).toBe("−€5");
  });

  it("falls back to the code for a currency without a symbol", () => {
    expect(formatMinor(1000, "THB")).toBe("THB 10");
  });
});

describe("toMinor", () => {
  it("rounds to whole minor units instead of leaking float error", () => {
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor("0.29")).toBe(29);
  });

  it.each([
    ["12,50", 1250], // a phone set to German or French
    ["1,240", 124000],
    ["1,240.50", 124050],
    [" 100 ", 10000],
    ["7.", 700],
    [".5", 50],
  ])("reads %j as a person means it", (typed, minor) => {
    expect(toMinor(typed)).toBe(minor);
  });

  it.each(["-5", "abc", "50abc", "1,2,3", "1.2.3", "", "."])("rejects %j", (typed) => {
    expect(toMinor(typed)).toBeNull();
  });
});

describe("toInput", () => {
  it("is what a person would type, and reads back the same", () => {
    expect(toInput(10000)).toBe("100");
    expect(toInput(1250)).toBe("12.50");
    expect(toMinor(toInput(1999))).toBe(1999);
  });
});

describe("netLabel", () => {
  it("marks wins with a plus", () => {
    expect(netLabel(3000, "ILS")).toBe("+₪30");
    expect(netLabel(-3000, "ILS")).toBe("−₪30");
    expect(netLabel(0, "ILS")).toBe("₪0");
  });
});
