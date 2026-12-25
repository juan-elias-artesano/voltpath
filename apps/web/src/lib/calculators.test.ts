import { describe, expect, it } from "vitest";

import {
  calculateBackupCapacity,
  calculateBatteryRuntime,
  calculateSolarPayback,
  formatGBP,
  formatHours,
  formatKwh,
  parseNumber
} from "./calculators";

describe("parseNumber", () => {
  it("parses plain decimals and trims whitespace", () => {
    expect(parseNumber(" 12.5 ")).toBe(12.5);
    expect(parseNumber("0")).toBe(0);
    expect(parseNumber("1000")).toBe(1000);
  });

  it("rejects blanks, comma decimals, exponent tricks and non-finite values", () => {
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("   ")).toBeNull();
    expect(parseNumber("1,5")).toBeNull();
    expect(parseNumber("1e309")).toBeNull();
    expect(parseNumber("Infinity")).toBeNull();
    expect(parseNumber("abc")).toBeNull();
  });
});

describe("calculateBatteryRuntime", () => {
  const valid = { capacityKwh: 10, dodPct: 90, efficiencyPct: 90, loadW: 500 };

  it("calculates usable AC energy and runtime", () => {
    const result = calculateBatteryRuntime(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.usableAcKwh).toBeCloseTo(8.1, 8);
      expect(result.value.runtimeHours).toBeCloseTo(16.2, 8);
      expect(result.value.runtimeDays).toBeCloseTo(0.675, 8);
    }
  });

  it("accepts the exact documented upper bounds", () => {
    expect(
      calculateBatteryRuntime({ capacityKwh: 1000, dodPct: 100, efficiencyPct: 100, loadW: 100000 }).ok
    ).toBe(true);
  });

  it.each([
    ["capacityKwh", 0],
    ["capacityKwh", -1],
    ["capacityKwh", 1000.1],
    ["capacityKwh", Number.NaN],
    ["dodPct", 0],
    ["dodPct", 100.1],
    ["efficiencyPct", 0],
    ["efficiencyPct", 101],
    ["loadW", 0],
    ["loadW", 100000.1],
    ["loadW", Number.POSITIVE_INFINITY]
  ])("rejects invalid %s=%s without returning a result value", (field, value) => {
    const result = calculateBatteryRuntime({ ...valid, [field]: value });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[field]).toBeTruthy();
  });
});

describe("calculateBackupCapacity", () => {
  const valid = {
    essentialLoadW: 500,
    runtimeHours: 8,
    dodPct: 80,
    efficiencyPct: 90,
    reservePct: 20
  };

  it("sizes from load, runtime, efficiency, reserve and usable depth", () => {
    const result = calculateBackupCapacity(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.usableEnergyNeededKwh).toBeCloseTo(4.444444444, 8);
      expect(result.value.nominalCapacityKwh).toBeCloseTo(6.666666667, 8);
    }
  });

  it("accepts zero reserve and reports every invalid field", () => {
    expect(calculateBackupCapacity({ ...valid, reservePct: 0 }).ok).toBe(true);
    const bad = calculateBackupCapacity({
      essentialLoadW: 0,
      runtimeHours: -1,
      dodPct: 0,
      efficiencyPct: 101,
      reservePct: -5
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(Object.keys(bad.errors).sort()).toEqual([
        "dodPct",
        "efficiencyPct",
        "essentialLoadW",
        "reservePct",
        "runtimeHours"
      ]);
    }
  });
});

describe("calculateSolarPayback", () => {
  const valid = {
    installedCostGbp: 8000,
    annualGenerationKwh: 4000,
    selfConsumptionPct: 50,
    importRatePence: 25,
    exportRatePence: 10,
    annualMaintenanceGbp: 0
  };

  it("values self-consumed and exported energy separately", () => {
    const result = calculateSolarPayback(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.selfConsumedKwh).toBeCloseTo(2000, 8);
      expect(result.value.exportedKwh).toBeCloseTo(2000, 8);
      expect(result.value.annualBenefitGbp).toBeCloseTo(700, 8);
      expect(result.value.paybackYears).toBeCloseTo(11.428571429, 8);
      expect(result.value.twentyYearNetGbp).toBeCloseTo(6000, 8);
    }
  });

  it("subtracts maintenance and returns a null payback when benefit is zero", () => {
    const withMaintenance = calculateSolarPayback({ ...valid, annualMaintenanceGbp: 50 });
    expect(withMaintenance.ok).toBe(true);
    if (withMaintenance.ok) {
      expect(withMaintenance.value.annualBenefitGbp).toBeCloseTo(650, 8);
      expect(withMaintenance.value.paybackYears).toBeCloseTo(12.307692308, 6);
      expect(withMaintenance.value.twentyYearNetGbp).toBeCloseTo(5000, 8);
    }

    const noGeneration = calculateSolarPayback({ ...valid, annualGenerationKwh: 0 });
    expect(noGeneration.ok).toBe(true);
    if (noGeneration.ok) {
      expect(noGeneration.value.annualBenefitGbp).toBe(0);
      expect(noGeneration.value.paybackYears).toBeNull();
      expect(noGeneration.value.twentyYearNetGbp).toBe(-8000);
    }
  });

  it("rejects out-of-range inputs and keeps the failed result free of values", () => {
    const bad = calculateSolarPayback({
      installedCostGbp: 0,
      annualGenerationKwh: 100001,
      selfConsumptionPct: 101,
      importRatePence: -1,
      exportRatePence: 101,
      annualMaintenanceGbp: 100001
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      for (const key of [
        "installedCostGbp",
        "annualGenerationKwh",
        "selfConsumptionPct",
        "importRatePence",
        "exportRatePence",
        "annualMaintenanceGbp"
      ]) {
        expect(bad.errors[key]).toBeTruthy();
      }
      expect("value" in bad).toBe(false);
    }
  });
});

describe("formatters", () => {
  it("formats energy, currency and long durations consistently", () => {
    expect(formatKwh(8.1)).toBe("8.1 kWh");
    expect(formatKwh(123.45)).toBe("123 kWh");
    expect(formatGBP(670)).toBe("£670");
    expect(formatGBP(670.25)).toBe("£670.25");
    expect(formatHours(16.2)).toBe("16.2 hours");
    expect(formatHours(49)).toBe("2 days");
  });
});
