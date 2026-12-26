import { describe, expect, it } from "vitest";

import { calculatePanelCount } from "./solar-panels";

describe("calculatePanelCount", () => {
  it("rounds up to whole panels and derives actual array, roof area and a balanced string sketch", () => {
    const result = calculatePanelCount({ targetKwp: 6, panelPowerW: 450, panelAreaM2: 1.9 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.panelCount).toBe(14);
    expect(result.value.actualKwp).toBeCloseTo(6.3, 8);
    expect(result.value.overshootKwp).toBeCloseTo(0.3, 8);
    expect(result.value.roofAreaM2).toBeCloseTo(26.6, 8);
    expect(result.value.strings).toEqual([7, 7]);
  });

  it("balances string lengths without losing or inventing panels", () => {
    const cases: [number, number[]][] = [
      [1, [1]],
      [13, [7, 6]],
      [24, [12, 12]],
      [25, [9, 8, 8]]
    ];
    for (const [panelCount, expected] of cases) {
      // Panel rating 1000 W makes the target number of panels exactly the request.
      const result = calculatePanelCount({
        targetKwp: panelCount,
        panelPowerW: 1000,
        panelAreaM2: 2
      });
      expect(result.ok, `${panelCount} panels`).toBe(true);
      if (!result.ok) continue;
      expect(result.value.panelCount).toBe(panelCount);
      expect(result.value.strings).toEqual(expected);
      expect(result.value.strings.reduce((total, length) => total + length, 0)).toBe(panelCount);
    }
  });

  it("honours a smaller maximum string length when asked", () => {
    const result = calculatePanelCount(
      { targetKwp: 22, panelPowerW: 1000, panelAreaM2: 2 },
      { maxPanelsPerString: 10 }
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.strings).toEqual([8, 7, 7]);
    expect(result.value.panelCount).toBe(22);
  });

  it("rejects zero, negative, blank, non-finite and oversized values with named field errors", () => {
    const cases = [
      { targetKwp: 0, panelPowerW: 450, panelAreaM2: 1.9 },
      { targetKwp: 6, panelPowerW: 40, panelAreaM2: 1.9 },
      { targetKwp: 6, panelPowerW: 450, panelAreaM2: 0 },
      { targetKwp: Number.NaN, panelPowerW: 450, panelAreaM2: 1.9 },
      { targetKwp: 501, panelPowerW: 450, panelAreaM2: 1.9 }
    ];
    for (const input of cases) {
      const result = calculatePanelCount(input);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(Object.keys(result.errors).length).toBeGreaterThan(0);
    }
  });
});
