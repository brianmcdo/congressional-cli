import { describe, test, expect } from "bun:test";
import { BILL_TYPES, BILL_TYPE_LABELS } from "../../src/types";
import type { BillType } from "../../src/types";

describe("types", () => {
  describe("BILL_TYPES", () => {
    test("contains all 8 bill types", () => {
      expect(BILL_TYPES).toHaveLength(8);
    });

    test("includes House bill types", () => {
      expect(BILL_TYPES).toContain("HR");
      expect(BILL_TYPES).toContain("HJRES");
      expect(BILL_TYPES).toContain("HCONRES");
      expect(BILL_TYPES).toContain("HRES");
    });

    test("includes Senate bill types", () => {
      expect(BILL_TYPES).toContain("S");
      expect(BILL_TYPES).toContain("SJRES");
      expect(BILL_TYPES).toContain("SCONRES");
      expect(BILL_TYPES).toContain("SRES");
    });

    test("contains no duplicates", () => {
      const unique = new Set(BILL_TYPES);
      expect(unique.size).toBe(BILL_TYPES.length);
    });
  });

  describe("BILL_TYPE_LABELS", () => {
    test("has a label for every bill type", () => {
      for (const type of BILL_TYPES) {
        expect(BILL_TYPE_LABELS[type]).toBeDefined();
        expect(typeof BILL_TYPE_LABELS[type]).toBe("string");
        expect(BILL_TYPE_LABELS[type].length).toBeGreaterThan(0);
      }
    });

    test("returns correct labels", () => {
      expect(BILL_TYPE_LABELS["HR"]).toBe("House Bill");
      expect(BILL_TYPE_LABELS["S"]).toBe("Senate Bill");
      expect(BILL_TYPE_LABELS["HJRES"]).toBe("House Joint Resolution");
      expect(BILL_TYPE_LABELS["SJRES"]).toBe("Senate Joint Resolution");
      expect(BILL_TYPE_LABELS["HCONRES"]).toBe("House Concurrent Resolution");
      expect(BILL_TYPE_LABELS["SCONRES"]).toBe("Senate Concurrent Resolution");
      expect(BILL_TYPE_LABELS["HRES"]).toBe("House Simple Resolution");
      expect(BILL_TYPE_LABELS["SRES"]).toBe("Senate Simple Resolution");
    });

    test("does not contain keys outside of BILL_TYPES", () => {
      const labelKeys = Object.keys(BILL_TYPE_LABELS) as BillType[];
      for (const key of labelKeys) {
        expect(BILL_TYPES).toContain(key);
      }
    });
  });
});
