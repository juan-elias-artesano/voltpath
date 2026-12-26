import {
  calculateBackupCapacity,
  calculateBatteryRuntime,
  calculateSolarPayback,
  formatGBP,
  formatHours,
  formatKwh,
  parseNumber,
  type FieldErrors
} from "../lib/calculators.ts";
import { calculatePanelCount } from "../lib/solar-panels.ts";

function clearErrors(form: HTMLFormElement): void {
  form.querySelectorAll<HTMLElement>("[data-field]").forEach((field) => {
    delete field.dataset.invalid;
    const input = field.querySelector<HTMLInputElement>("input");
    if (input) input.removeAttribute("aria-invalid");
    const error = field.querySelector<HTMLElement>("[data-error-for]");
    if (error) error.textContent = "";
  });
}

function showErrors(form: HTMLFormElement, errors: FieldErrors): void {
  clearErrors(form);
  let firstInvalid: HTMLInputElement | null = null;
  for (const [name, message] of Object.entries(errors)) {
    const field = form.querySelector<HTMLElement>(`[data-field="${name}"]`);
    if (!field) continue;
    field.dataset.invalid = "true";
    const input = field.querySelector<HTMLInputElement>("input");
    const error = field.querySelector<HTMLElement>("[data-error-for]");
    if (input) {
      input.setAttribute("aria-invalid", "true");
      if (!firstInvalid) firstInvalid = input;
    }
    if (error) error.textContent = message;
  }
  firstInvalid?.focus();
}

function setResult(
  root: HTMLElement,
  state: "idle" | "ok" | "error",
  primary?: { value: string; label: string },
  rows?: Record<string, string>
): void {
  const result = root.querySelector<HTMLElement>("[data-result]");
  if (!result) return;
  result.dataset.state = state;

  const content = result.querySelector<HTMLElement>("[data-result-content]");
  const empty = result.querySelector<HTMLElement>("[data-result-empty]");
  const rowsElement = result.querySelector<HTMLElement>("[data-result-rows]");
  const primaryValue = result.querySelector<HTMLElement>("[data-result-primary]");
  const primaryLabel = result.querySelector<HTMLElement>("[data-result-primary-label]");

  if (state === "ok" && primary && rows) {
    if (primaryValue) primaryValue.textContent = primary.value;
    if (primaryLabel) primaryLabel.textContent = primary.label;
    for (const [key, value] of Object.entries(rows)) {
      const cell = result.querySelector<HTMLElement>(`[data-result-row="${key}"]`);
      if (cell) cell.textContent = value;
    }
    if (content) content.hidden = false;
    if (rowsElement) rowsElement.hidden = false;
    if (empty) empty.hidden = true;
    return;
  }

  if (content) content.hidden = true;
  if (rowsElement) rowsElement.hidden = true;
  if (empty) {
    empty.hidden = false;
    empty.textContent =
      state === "error"
        ? "We could not calculate that estimate. Check the highlighted fields and try again."
        : empty.dataset.idleMessage ?? "Enter values and select Calculate.";
  }
}

function readNumber(form: HTMLFormElement, name: string): number {
  const value = new FormData(form).get(name);
  return typeof value === "string" ? (parseNumber(value) ?? Number.NaN) : Number.NaN;
}

function handleSubmit(event: SubmitEvent): void {
  const form = event.currentTarget as HTMLFormElement;
  const root = form.closest<HTMLElement>("[data-calculator-root]");
  if (!root) return;
  event.preventDefault();
  clearErrors(form);
  const kind = form.dataset.calculator;

  if (kind === "battery-runtime") {
    const result = calculateBatteryRuntime({
      capacityKwh: readNumber(form, "capacityKwh"),
      dodPct: readNumber(form, "dodPct"),
      efficiencyPct: readNumber(form, "efficiencyPct"),
      loadW: readNumber(form, "loadW")
    });
    if (!result.ok) return showErrors(form, result.errors), setResult(root, "error");
    const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
    setResult(
      root,
      "ok",
      { value: formatHours(result.value.runtimeHours), label: "Estimated runtime at this average load" },
      {
        usable: formatKwh(result.value.usableAcKwh),
        hours: `${number.format(result.value.runtimeHours)} hours`,
        days: `${number.format(result.value.runtimeDays)} days`
      }
    );
    return;
  }

  if (kind === "backup-sizing") {
    const result = calculateBackupCapacity({
      essentialLoadW: readNumber(form, "essentialLoadW"),
      runtimeHours: readNumber(form, "runtimeHours"),
      dodPct: readNumber(form, "dodPct"),
      efficiencyPct: readNumber(form, "efficiencyPct"),
      reservePct: readNumber(form, "reservePct")
    });
    if (!result.ok) return showErrors(form, result.errors), setResult(root, "error");
    setResult(
      root,
      "ok",
      { value: formatKwh(result.value.nominalCapacityKwh), label: "Indicative nominal battery capacity" },
      {
        usable: formatKwh(result.value.usableEnergyNeededKwh),
        nominal: formatKwh(result.value.nominalCapacityKwh)
      }
    );
    return;
  }

  if (kind === "solar-payback") {
    const result = calculateSolarPayback({
      installedCostGbp: readNumber(form, "installedCostGbp"),
      annualGenerationKwh: readNumber(form, "annualGenerationKwh"),
      selfConsumptionPct: readNumber(form, "selfConsumptionPct"),
      importRatePence: readNumber(form, "importRatePence"),
      exportRatePence: readNumber(form, "exportRatePence"),
      annualMaintenanceGbp: readNumber(form, "annualMaintenanceGbp")
    });
    if (!result.ok) return showErrors(form, result.errors), setResult(root, "error");
    setResult(
      root,
      "ok",
      {
        value:
          result.value.paybackYears === null ? "Not reached" : `${result.value.paybackYears.toFixed(1)} years`,
        label: "Simple payback at these inputs"
      },
      {
        benefit: formatGBP(result.value.annualBenefitGbp),
        self: formatKwh(result.value.selfConsumedKwh),
        export: formatKwh(result.value.exportedKwh),
        twenty: formatGBP(result.value.twentyYearNetGbp)
      }
    );
    return;
  }

  if (kind === "panel-count") {
    const result = calculatePanelCount({
      targetKwp: readNumber(form, "targetKwp"),
      panelPowerW: readNumber(form, "panelPowerW"),
      panelAreaM2: readNumber(form, "panelAreaM2")
    });
    if (!result.ok) return showErrors(form, result.errors), setResult(root, "error");
    const decimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
    setResult(
      root,
      "ok",
      {
        value: `${result.value.panelCount} ${result.value.panelCount === 1 ? "panel" : "panels"}`,
        label: "For the nearest whole-panel array"
      },
      {
        actual: `${decimal.format(result.value.actualKwp)} kWp`,
        area: `${decimal.format(result.value.roofAreaM2)} m²`,
        strings: result.value.strings.join(" + ")
      }
    );
  }
}

for (const form of document.querySelectorAll<HTMLFormElement>("[data-calculator]")) {
  const root = form.closest<HTMLElement>("[data-calculator-root]");
  const empty = root?.querySelector<HTMLElement>("[data-result-empty]");
  if (empty && !empty.dataset.idleMessage) empty.dataset.idleMessage = empty.textContent?.trim() ?? "";

  form.addEventListener("submit", handleSubmit);
  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      clearErrors(form);
      if (root) setResult(root, "idle");
    }, 0);
  });
}
