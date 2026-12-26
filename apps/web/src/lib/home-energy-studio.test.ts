import { describe, expect, it } from "vitest";

import { planHomeEnergy, STUDIO_DEFAULTS, studioCopy, type StudioInput } from "./home-energy-studio";

const cleanInput: StudioInput = {
  targetKwp: 6,
  panelPowerW: 450,
  panelAreaM2: 2,
  yieldKwhPerKwp: 1000,
  batteryKwh: 10,
  dodPct: 90,
  efficiencyPct: 90,
  loadW: 500,
  electrifyHeating: true,
  annualGasKwh: 10_000,
  boilerEfficiencyPct: 90,
  heatPumpScop: 3,
  gasRatePence: 10,
  electricityRatePence: 30
};

describe("planHomeEnergy", () => {
  it("combines the array, storage and whole-home heating arithmetic", () => {
    const result = planHomeEnergy(cleanInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.panels.panelCount).toBe(14);
    expect(result.value.panels.actualKwp).toBeCloseTo(6.3, 8);
    expect(result.value.panels.roofAreaM2).toBeCloseTo(28, 8);
    expect(result.value.panels.strings).toEqual([7, 7]);
    expect(result.value.annualGenerationKwh).toBeCloseTo(6300, 8);

    expect(result.value.battery.usableAcKwh).toBeCloseTo(8.1, 8);
    expect(result.value.battery.runtimeHours).toBeCloseTo(16.2, 8);

    expect(result.value.heating).not.toBeNull();
    expect(result.value.heating?.usefulHeatKwh).toBeCloseTo(9000, 8);
    expect(result.value.heating?.heatPumpElectricityKwh).toBeCloseTo(3000, 8);
    expect(result.value.heating?.currentGasCostGbp).toBeCloseTo(1000, 8);
    expect(result.value.heating?.heatPumpElectricityCostGbp).toBeCloseTo(900, 8);
    expect(result.value.heating?.annualDeltaGbp).toBeCloseTo(-100, 8);
  });

  it("returns a positive delta when the heat pump would cost more to run", () => {
    const result = planHomeEnergy({ ...cleanInput, heatPumpScop: 2.5, electricityRatePence: 40 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.heating?.annualDeltaGbp).toBeGreaterThan(0);
  });

  it("ignores heating inputs completely when the whole-home lens is off", () => {
    const result = planHomeEnergy({
      ...cleanInput,
      electrifyHeating: false,
      annualGasKwh: Number.NaN,
      boilerEfficiencyPct: Number.NaN,
      heatPumpScop: Number.NaN,
      gasRatePence: Number.NaN,
      electricityRatePence: Number.NaN
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.heating).toBeNull();
  });

  it("rejects invalid heating inputs only when the heating lens is on", () => {
    const result = planHomeEnergy({ ...cleanInput, annualGasKwh: 0, boilerEfficiencyPct: 20 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.annualGasKwh).toBeTruthy();
    expect(result.errors.boilerEfficiencyPct).toBeTruthy();
  });

  it("maps invalid battery and yield fields back to the form names", () => {
    const result = planHomeEnergy({ ...cleanInput, batteryKwh: 0, yieldKwhPerKwp: 0 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.batteryKwh).toBeTruthy();
    expect(result.errors.yieldKwhPerKwp).toBeTruthy();
  });

  it("propagates panel-count errors", () => {
    const result = planHomeEnergy({ ...cleanInput, targetKwp: 0, panelPowerW: 20 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.targetKwp).toBeTruthy();
    expect(result.errors.panelPowerW).toBeTruthy();
  });

  it("formats the default example consistently for the server-rendered Studio", () => {
    const result = planHomeEnergy(STUDIO_DEFAULTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const copy = studioCopy(result.value, STUDIO_DEFAULTS);
    expect(copy.panelCount).toBe("14 panels");
    expect(copy.panelSub).toContain("6.3 kWp actual");
    expect(copy.generation).toBe("5,985 kWh");
    expect(copy.batterySub).toContain("10.94 kWh usable");
    expect(copy.batterySub).toContain("13.7 h at 800 W");
    expect(copy.heating).toBe("Saves £51/yr");
    expect(copy.diagramLabel).toContain("heat pump planned");
  });
});
