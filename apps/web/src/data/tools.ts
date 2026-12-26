export const TOOLS = [
  {
    slug: "battery-runtime-calculator",
    path: "/tools/battery-runtime-calculator/",
    number: "01",
    name: "Battery runtime calculator",
    shortName: "Battery runtime",
    description:
      "Estimate how long a battery will carry an average backup load, allowing for usable capacity and conversion losses.",
    eyebrow: "Capacity → hours"
  },
  {
    slug: "backup-battery-sizing-calculator",
    path: "/tools/backup-battery-sizing-calculator/",
    number: "02",
    name: "Backup battery sizing calculator",
    shortName: "Backup sizing",
    description:
      "Work backwards from the essentials you want to keep running and the hours you need, with a reserve margin.",
    eyebrow: "Load + hours → kWh"
  },
  {
    slug: "solar-payback-calculator",
    path: "/tools/solar-payback-calculator/",
    number: "03",
    name: "Solar savings & payback calculator",
    shortName: "Solar payback",
    description:
      "Turn a generation estimate, self-consumption share and tariffs into a simple annual benefit and payback view.",
    eyebrow: "Generation + tariffs → years"
  },
  {
    slug: "solar-panel-count-calculator",
    path: "/tools/solar-panel-count-calculator/",
    number: "04",
    name: "Solar panel count calculator",
    shortName: "Panel count",
    description:
      "Work out how many whole panels your target array needs, the actual capacity, roof area and an indicative string split.",
    eyebrow: "Desired kWp → panels"
  }
] as const;

export type ToolDefinition = (typeof TOOLS)[number];
