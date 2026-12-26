import { parseNumber, type FieldErrors } from "../lib/calculators.ts";
import { planHomeEnergy, studioCopy, type StudioInput } from "../lib/home-energy-studio.ts";

const form = document.querySelector<HTMLFormElement>("[data-studio-form]");
const root = document.querySelector<HTMLElement>("[data-studio-root]");

if (form && root) {
  const result = root.querySelector<HTMLElement>("[data-studio-result]");
  const status = root.querySelector<HTMLElement>("[data-studio-status]");
  const heatingFields = form.querySelector<HTMLFieldSetElement>("[data-heating-fields]");
  const heatingToggle = form.querySelector<HTMLInputElement>("[data-heating-toggle]");
  const printButton = root.querySelector<HTMLButtonElement>("[data-studio-print]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = window.matchMedia("(max-width: 900px)");

  const clearErrors = () => {
    form.querySelectorAll<HTMLElement>("[data-field]").forEach((field) => {
      delete field.dataset.invalid;
      const input = field.querySelector<HTMLInputElement>("input");
      if (input) input.removeAttribute("aria-invalid");
      const error = field.querySelector<HTMLElement>("[data-error-for]");
      if (error) error.textContent = "";
    });
  };

  const showErrors = (errors: FieldErrors): HTMLInputElement | null => {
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
    return firstInvalid;
  };

  const readNumber = (name: string): number => {
    const value = new FormData(form).get(name);
    return typeof value === "string" ? (parseNumber(value) ?? Number.NaN) : Number.NaN;
  };

  const readInput = (): StudioInput => {
    const electrifyHeating = Boolean(heatingToggle?.checked);
    const gas = () => (electrifyHeating ? readNumber("annualGasKwh") : undefined);
    const boiler = () => (electrifyHeating ? readNumber("boilerEfficiencyPct") : undefined);
    const scop = () => (electrifyHeating ? readNumber("heatPumpScop") : undefined);
    const gasRate = () => (electrifyHeating ? readNumber("gasRatePence") : undefined);
    const electricityRate = () =>
      electrifyHeating ? readNumber("electricityRatePence") : undefined;

    return {
      targetKwp: readNumber("targetKwp"),
      panelPowerW: readNumber("panelPowerW"),
      panelAreaM2: readNumber("panelAreaM2"),
      yieldKwhPerKwp: readNumber("yieldKwhPerKwp"),
      batteryKwh: readNumber("batteryKwh"),
      dodPct: readNumber("dodPct"),
      efficiencyPct: readNumber("efficiencyPct"),
      loadW: readNumber("loadW"),
      electrifyHeating,
      annualGasKwh: gas(),
      boilerEfficiencyPct: boiler(),
      heatPumpScop: scop(),
      gasRatePence: gasRate(),
      electricityRatePence: electricityRate()
    };
  };

  const setStatus = (message: string) => {
    if (status) status.textContent = message;
  };

  const toggleHeatingFields = () => {
    const on = Boolean(heatingToggle?.checked);
    if (heatingFields) {
      heatingFields.disabled = !on;
      heatingFields.classList.toggle("is-disabled", !on);
    }
    root.querySelectorAll<SVGGElement>("[data-heat-pump-node]").forEach((node) => {
      node.classList.toggle("is-hidden", !on);
    });
  };

  const applyCopy = (copy: ReturnType<typeof studioCopy>) => {
    root.querySelectorAll<HTMLElement>("[data-plan]").forEach((node) => {
      const key = node.dataset.plan as keyof typeof copy;
      const value = copy[key];
      if (typeof value === "string") node.textContent = value;
    });
    const diagram = root.querySelector<SVGSVGElement>("[data-studio-diagram]");
    if (diagram) diagram.setAttribute("aria-label", copy.diagramLabel);
  };

  const updatePlan = (options: { fromSubmit?: boolean; initial?: boolean } = {}) => {
    clearErrors();
    const input = readInput();
    const plan = planHomeEnergy(input);

    if (!plan.ok) {
      const firstInvalid = showErrors(plan.errors);
      root.dataset.state = "error";
      setStatus("Check the highlighted fields to redraw the plan.");
      firstInvalid?.focus();
      return false;
    }

    const copy = studioCopy(plan.value, input);
    applyCopy(copy);
    root.dataset.state = "ok";

    if (options.fromSubmit) {
      setStatus(
        `Plan updated for ${copy.panelCount}, actual ${copy.panelSub.split(" ")[0]} kWp and ${copy.battery} battery.`
      );
      if (mobile.matches && result) {
        result.focus({ preventScroll: true });
        result.scrollIntoView({
          behavior: reducedMotion.matches ? "auto" : "smooth",
          block: "start"
        });
      }
    } else if (options.initial) {
      setStatus("Example home shown. Change the brief, then draw the system.");
    } else {
      setStatus(`Plan updated for ${copy.panelCount}.`);
    }
    return true;
  };

  heatingToggle?.addEventListener("change", () => {
    toggleHeatingFields();
    updatePlan();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    updatePlan({ fromSubmit: true });
  });

  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      toggleHeatingFields();
      updatePlan({ initial: true });
    }, 0);
  });

  printButton?.addEventListener("click", () => {
    window.print();
  });

  toggleHeatingFields();
  updatePlan({ initial: true });
}
