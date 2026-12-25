export type FieldErrors = Record<string, string>;

export type CalculationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldErrors };

export interface BatteryRuntimeInput {
  capacityKwh: number;
  dodPct: number;
  efficiencyPct: number;
  loadW: number;
}

export interface RuntimeOutput {
  usableAcKwh: number;
  runtimeHours: number;
  runtimeDays: number;
}

export interface BackupSizingInput {
  essentialLoadW: number;
  runtimeHours: number;
  dodPct: number;
  efficiencyPct: number;
  reservePct: number;
}

export interface SizingOutput {
  usableEnergyNeededKwh: number;
  nominalCapacityKwh: number;
}

export interface SolarPaybackInput {
  installedCostGbp: number;
  annualGenerationKwh: number;
  selfConsumptionPct: number;
  importRatePence: number;
  exportRatePence: number;
  annualMaintenanceGbp: number;
}

export interface SolarOutput {
  selfConsumedKwh: number;
  exportedKwh: number;
  annualBenefitGbp: number;
  paybackYears: number | null;
  twentyYearNetGbp: number;
}

interface Bounds {
  min: number;
  max: number;
  minExclusive?: boolean;
}

const RANGES = {
  capacity: { min: 0, max: 1000, minExclusive: true },
  dod: { min: 1, max: 100 },
  efficiency: { min: 1, max: 100 },
  reserve: { min: 0, max: 100 },
  load: { min: 0, max: 100000, minExclusive: true },
  runtime: { min: 0, max: 720, minExclusive: true },
  cost: { min: 0, max: 1_000_000, minExclusive: true },
  generation: { min: 0, max: 100_000 },
  percent: { min: 0, max: 100 },
  pence: { min: 0, max: 100 },
  maintenance: { min: 0, max: 100_000 }
} satisfies Record<string, Bounds>;

function validNumber(errors: FieldErrors, field: string, value: number, range: Bounds): boolean {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors[field] = "Enter a finite number.";
    return false;
  }
  const belowMin = range.minExclusive ? value <= range.min : value < range.min;
  if (belowMin || value > range.max) {
    const lower = range.minExclusive ? `greater than ${range.min.toLocaleString("en-GB")}` : `at least ${range.min.toLocaleString("en-GB")}`;
    errors[field] = `Enter a value ${lower} and no more than ${range.max.toLocaleString("en-GB")}.`;
    return false;
  }
  return true;
}

export function parseNumber(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed || !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function calculateBatteryRuntime(input: BatteryRuntimeInput): CalculationResult<RuntimeOutput> {
  const errors: FieldErrors = {};
  validNumber(errors, "capacityKwh", input.capacityKwh, RANGES.capacity);
  validNumber(errors, "dodPct", input.dodPct, RANGES.dod);
  validNumber(errors, "efficiencyPct", input.efficiencyPct, RANGES.efficiency);
  validNumber(errors, "loadW", input.loadW, RANGES.load);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const usableAcKwh = input.capacityKwh * (input.dodPct / 100) * (input.efficiencyPct / 100);
  const runtimeHours = usableAcKwh / (input.loadW / 1000);
  return {
    ok: true,
    value: { usableAcKwh, runtimeHours, runtimeDays: runtimeHours / 24 }
  };
}

export function calculateBackupCapacity(input: BackupSizingInput): CalculationResult<SizingOutput> {
  const errors: FieldErrors = {};
  validNumber(errors, "essentialLoadW", input.essentialLoadW, RANGES.load);
  validNumber(errors, "runtimeHours", input.runtimeHours, RANGES.runtime);
  validNumber(errors, "dodPct", input.dodPct, RANGES.dod);
  validNumber(errors, "efficiencyPct", input.efficiencyPct, RANGES.efficiency);
  validNumber(errors, "reservePct", input.reservePct, RANGES.reserve);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const usableEnergyNeededKwh =
    ((input.essentialLoadW / 1000) * input.runtimeHours) / (input.efficiencyPct / 100);
  const nominalCapacityKwh =
    (usableEnergyNeededKwh * (1 + input.reservePct / 100)) / (input.dodPct / 100);

  return {
    ok: true,
    value: { usableEnergyNeededKwh, nominalCapacityKwh }
  };
}

export function calculateSolarPayback(input: SolarPaybackInput): CalculationResult<SolarOutput> {
  const errors: FieldErrors = {};
  validNumber(errors, "installedCostGbp", input.installedCostGbp, RANGES.cost);
  validNumber(errors, "annualGenerationKwh", input.annualGenerationKwh, RANGES.generation);
  validNumber(errors, "selfConsumptionPct", input.selfConsumptionPct, RANGES.percent);
  validNumber(errors, "importRatePence", input.importRatePence, RANGES.pence);
  validNumber(errors, "exportRatePence", input.exportRatePence, RANGES.pence);
  validNumber(errors, "annualMaintenanceGbp", input.annualMaintenanceGbp, RANGES.maintenance);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const selfConsumedKwh = input.annualGenerationKwh * (input.selfConsumptionPct / 100);
  const exportedKwh = input.annualGenerationKwh - selfConsumedKwh;
  const annualBenefitGbp =
    (selfConsumedKwh * input.importRatePence) / 100 +
    (exportedKwh * input.exportRatePence) / 100 -
    input.annualMaintenanceGbp;
  const paybackYears = annualBenefitGbp > 0 ? input.installedCostGbp / annualBenefitGbp : null;

  return {
    ok: true,
    value: {
      selfConsumedKwh,
      exportedKwh,
      annualBenefitGbp,
      paybackYears,
      twentyYearNetGbp: annualBenefitGbp * 20 - input.installedCostGbp
    }
  };
}

function formatNumber(value: number, maximumFractionDigits: number): string {
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits }).format(value);
}

export function formatKwh(value: number): string {
  return `${formatNumber(value, value >= 100 ? 0 : 1)} kWh`;
}

export function formatGBP(value: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(value);
}

export function formatHours(value: number): string {
  if (value >= 24) return `${formatNumber(value / 24, 1)} days`;
  return `${formatNumber(value, 1)} hours`;
}
