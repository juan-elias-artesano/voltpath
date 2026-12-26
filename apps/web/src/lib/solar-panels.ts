import type { CalculationResult, FieldErrors } from "./calculators";

export interface PanelCountInput {
  targetKwp: number;
  panelPowerW: number;
  panelAreaM2: number;
}

export interface PanelCountOptions {
  /** Indicative planning limit only. Real string design depends on the inverter and module datasheets. */
  maxPanelsPerString?: number;
}

export interface PanelCountOutput {
  panelCount: number;
  actualKwp: number;
  overshootKwp: number;
  roofAreaM2: number;
  strings: number[];
}

interface Bounds {
  min: number;
  max: number;
  minExclusive?: boolean;
}

const RANGES = {
  targetKwp: { min: 0, max: 500, minExclusive: true },
  panelPowerW: { min: 50, max: 1000 },
  panelAreaM2: { min: 0.1, max: 10 }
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

export function calculatePanelCount(
  input: PanelCountInput,
  options: PanelCountOptions = {}
): CalculationResult<PanelCountOutput> {
  const errors: FieldErrors = {};
  validNumber(errors, "targetKwp", input.targetKwp, RANGES.targetKwp);
  validNumber(errors, "panelPowerW", input.panelPowerW, RANGES.panelPowerW);
  validNumber(errors, "panelAreaM2", input.panelAreaM2, RANGES.panelAreaM2);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  // The tiny epsilon protects exact-module cases (e.g. 6.3 kWp / 450 W) from floating-point overshoot.
  const panelCount = Math.ceil((input.targetKwp * 1000) / input.panelPowerW - 1e-9);
  const actualKwp = (panelCount * input.panelPowerW) / 1000;
  const limit = Math.max(1, Math.floor(options.maxPanelsPerString ?? 12));
  const stringCount = Math.ceil(panelCount / limit);
  const baseLength = Math.floor(panelCount / stringCount);
  const longerStrings = panelCount % stringCount;
  const strings = Array.from(
    { length: stringCount },
    (_, index) => baseLength + (index < longerStrings ? 1 : 0)
  );

  return {
    ok: true,
    value: {
      panelCount,
      actualKwp,
      overshootKwp: actualKwp - input.targetKwp,
      roofAreaM2: panelCount * input.panelAreaM2,
      strings
    }
  };
}
