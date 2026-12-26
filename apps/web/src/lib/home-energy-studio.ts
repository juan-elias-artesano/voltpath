import {
  calculateBatteryRuntime,
  type CalculationResult,
  type FieldErrors,
  type RuntimeOutput
} from "./calculators";
import { calculatePanelCount, type PanelCountOutput } from "./solar-panels";

export interface StudioInput {
  targetKwp: number;
  panelPowerW: number;
  panelAreaM2: number;
  yieldKwhPerKwp: number;
  batteryKwh: number;
  dodPct: number;
  efficiencyPct: number;
  loadW: number;
  electrifyHeating: boolean;
  annualGasKwh?: number;
  boilerEfficiencyPct?: number;
  heatPumpScop?: number;
  gasRatePence?: number;
  electricityRatePence?: number;
}

export interface HeatingPlan {
  usefulHeatKwh: number;
  heatPumpElectricityKwh: number;
  currentGasCostGbp: number;
  heatPumpElectricityCostGbp: number;
  /** Positive = the heat-pump lens costs more to run; negative = it saves money on these inputs. */
  annualDeltaGbp: number;
}

export interface StudioPlan {
  panels: PanelCountOutput;
  annualGenerationKwh: number;
  battery: RuntimeOutput;
  heating: HeatingPlan | null;
}

export const STUDIO_DEFAULTS = {
  targetKwp: 6,
  panelPowerW: 450,
  panelAreaM2: 1.9,
  yieldKwhPerKwp: 950,
  batteryKwh: 13.5,
  dodPct: 90,
  efficiencyPct: 90,
  loadW: 800,
  electrifyHeating: true,
  annualGasKwh: 10_000,
  boilerEfficiencyPct: 85,
  heatPumpScop: 3,
  gasRatePence: 7.97,
  electricityRatePence: 26.32
} satisfies StudioInput;

interface Bounds {
  min: number;
  max: number;
  minExclusive?: boolean;
}

const RANGES = {
  yieldKwhPerKwp: { min: 300, max: 2000 },
  annualGasKwh: { min: 0, max: 100_000, minExclusive: true },
  boilerEfficiencyPct: { min: 50, max: 100 },
  heatPumpScop: { min: 1, max: 6 },
  gasRatePence: { min: 0, max: 100 },
  electricityRatePence: { min: 0, max: 100 }
} satisfies Record<string, Bounds>;

function validNumber(errors: FieldErrors, field: string, value: number, range: Bounds): boolean {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors[field] = "Enter a finite number.";
    return false;
  }
  const belowMin = range.minExclusive ? value <= range.min : value < range.min;
  if (belowMin || value > range.max) {
    const lower = range.minExclusive
      ? `greater than ${range.min.toLocaleString("en-GB")}`
      : `at least ${range.min.toLocaleString("en-GB")}`;
    errors[field] = `Enter a value ${lower} and no more than ${range.max.toLocaleString("en-GB")}.`;
    return false;
  }
  return true;
}

/**
 * Deterministic planning arithmetic for the Home Energy Studio.
 * It is deliberately annual and simple: no hourly self-consumption, heat-loss or
 * electrical-design model is implied. See the Studio's visible limits.
 */
export function planHomeEnergy(input: StudioInput): CalculationResult<StudioPlan> {
  const panelsResult = calculatePanelCount({
    targetKwp: input.targetKwp,
    panelPowerW: input.panelPowerW,
    panelAreaM2: input.panelAreaM2
  });
  const errors: FieldErrors = {};
  let panelsOutput: PanelCountOutput | null = null;
  if (panelsResult.ok) panelsOutput = panelsResult.value;
  else Object.assign(errors, panelsResult.errors);

  validNumber(errors, "yieldKwhPerKwp", input.yieldKwhPerKwp, RANGES.yieldKwhPerKwp);

  const battery = calculateBatteryRuntime({
    capacityKwh: input.batteryKwh,
    dodPct: input.dodPct,
    efficiencyPct: input.efficiencyPct,
    loadW: input.loadW
  });
  let batteryOutput: RuntimeOutput | null = null;
  if (!battery.ok) {
    for (const [field, message] of Object.entries(battery.errors)) {
      errors[field === "capacityKwh" ? "batteryKwh" : field] = message;
    }
  } else {
    batteryOutput = battery.value;
  }

  let heating: HeatingPlan | null = null;
  if (input.electrifyHeating) {
    const gasKwh = input.annualGasKwh ?? Number.NaN;
    const boilerEfficiency = input.boilerEfficiencyPct ?? Number.NaN;
    const scop = input.heatPumpScop ?? Number.NaN;
    const gasRate = input.gasRatePence ?? Number.NaN;
    const electricityRate = input.electricityRatePence ?? Number.NaN;

    const gasOk = validNumber(errors, "annualGasKwh", gasKwh, RANGES.annualGasKwh);
    const boilerOk = validNumber(errors, "boilerEfficiencyPct", boilerEfficiency, RANGES.boilerEfficiencyPct);
    const scopOk = validNumber(errors, "heatPumpScop", scop, RANGES.heatPumpScop);
    const gasRateOk = validNumber(errors, "gasRatePence", gasRate, RANGES.gasRatePence);
    const electricityRateOk = validNumber(
      errors,
      "electricityRatePence",
      electricityRate,
      RANGES.electricityRatePence
    );

    if (gasOk && boilerOk && scopOk && gasRateOk && electricityRateOk) {
      const usefulHeatKwh = gasKwh * (boilerEfficiency / 100);
      const heatPumpElectricityKwh = usefulHeatKwh / scop;
      const currentGasCostGbp = (gasKwh * gasRate) / 100;
      const heatPumpElectricityCostGbp = (heatPumpElectricityKwh * electricityRate) / 100;
      heating = {
        usefulHeatKwh,
        heatPumpElectricityKwh,
        currentGasCostGbp,
        heatPumpElectricityCostGbp,
        annualDeltaGbp: heatPumpElectricityCostGbp - currentGasCostGbp
      };
    }
  }

  if (Object.keys(errors).length > 0 || !panelsOutput || !batteryOutput) return { ok: false, errors };

  return {
    ok: true,
    value: {
      panels: panelsOutput,
      annualGenerationKwh: panelsOutput.actualKwp * input.yieldKwhPerKwp,
      battery: batteryOutput,
      heating
    }
  };
}

function displayNumber(value: number, maximumFractionDigits: number): string {
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits }).format(value);
}

export interface StudioCopy {
  panelCount: string;
  panelSub: string;
  generation: string;
  generationSub: string;
  battery: string;
  batterySub: string;
  heating: string;
  heatingSub: string;
  svgPanels: string;
  svgArrayDetail: string;
  svgStrings: string;
  svgBattery: string;
  svgBatteryDetail: string;
  svgBackupDetail: string;
  svgHeating: string;
  svgHeatingDetail: string;
  diagramLabel: string;
}

/** All display strings are formatted here so server-rendered examples and live updates agree. */
export function studioCopy(
  plan: StudioPlan,
  input: Pick<StudioInput, "batteryKwh" | "panelPowerW" | "loadW" | "heatPumpScop">
): StudioCopy {
  const { panels, battery, heating } = plan;
  const stringList = panels.strings.join(" + ");
  let heatingLabel = "Not modelled";
  let heatingDetail = "Tick the heating box to compare a gas-to-heat-pump switch.";

  if (heating) {
    const delta = heating.annualDeltaGbp;
    const absolute = Math.abs(delta);
    heatingLabel =
      absolute < 1
        ? "About break-even"
        : delta < 0
          ? `Saves £${displayNumber(absolute, 0)}/yr`
          : `Costs £${displayNumber(absolute, 0)} more/yr`;
    heatingDetail = `Gas £${displayNumber(heating.currentGasCostGbp, 0)} → heat pump £${displayNumber(heating.heatPumpElectricityCostGbp, 0)} a year. Excludes standing charges, capital and grants.`;
  }

  return {
    panelCount: `${panels.panelCount} ${panels.panelCount === 1 ? "panel" : "panels"}`,
    panelSub: `${displayNumber(panels.actualKwp, 2)} kWp actual · ${displayNumber(panels.roofAreaM2, 2)} m² of module`,
    generation: `${displayNumber(plan.annualGenerationKwh, 0)} kWh`,
    generationSub: `per year · ${panels.strings.length === 1 ? "1 string" : `${panels.strings.length} strings`}: ${stringList} panels`,
    battery: `${displayNumber(input.batteryKwh, 1)} kWh`,
    batterySub: `${displayNumber(battery.usableAcKwh, 2)} kWh usable · ≈${displayNumber(battery.runtimeHours, 1)} h at ${displayNumber(input.loadW, 0)} W`,
    heating: heatingLabel,
    heatingSub: heatingDetail,
    svgPanels: `${panels.panelCount} × ${displayNumber(input.panelPowerW, 0)} W`,
    svgArrayDetail: `${displayNumber(panels.actualKwp, 2)} kWp · ${displayNumber(panels.roofAreaM2, 2)} m²`,
    svgStrings: `${panels.strings.length === 1 ? "1 string" : `${panels.strings.length} strings`} · ${stringList} panels`,
    svgBattery: `${displayNumber(input.batteryKwh, 1)} kWh`,
    svgBatteryDetail: `${displayNumber(battery.usableAcKwh, 2)} kWh usable`,
    svgBackupDetail: `≈${displayNumber(battery.runtimeHours, 1)} h at ${displayNumber(input.loadW, 0)} W average`,
    svgHeating: "HEAT PUMP · planned",
    svgHeatingDetail: heating
      ? `${displayNumber(heating.heatPumpElectricityKwh, 0)} kWh/yr · SCoP ${displayNumber(input.heatPumpScop ?? 0, 1)}`
      : "Not included in this sketch",
    diagramLabel: `Planning sketch: ${panels.panelCount} panels, actual ${displayNumber(panels.actualKwp, 2)} kWp, ${displayNumber(input.batteryKwh, 1)} kWh battery${heating ? ", heat pump planned" : ", heating not included"}.`
  };
}
