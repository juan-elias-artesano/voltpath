export const TOPICS = [
  {
    slug: "solar",
    name: "Solar Energy",
    shortName: "Solar",
    description:
      "How home solar performs, what shapes self-consumption and export income, and how to judge a quote with clear assumptions.",
    accent: "solar"
  },
  {
    slug: "battery-storage",
    name: "Battery Storage",
    shortName: "Battery storage",
    description:
      "Capacity, power, efficiency, warranties and the practical questions behind sizing a home battery.",
    accent: "battery"
  },
  {
    slug: "backup-power",
    name: "Backup Power",
    shortName: "Backup power",
    description:
      "Planning for outages: essential loads, runtime, changeover and choosing between a battery and a generator.",
    accent: "backup"
  },
  {
    slug: "energy-efficiency",
    name: "Energy Efficiency",
    shortName: "Efficiency",
    description:
      "Reducing demand before adding equipment, understanding bills and making a home's energy use visible.",
    accent: "efficiency"
  }
] as const;

export const TOPIC_SLUGS = ["solar", "battery-storage", "backup-power", "energy-efficiency"] as const;
export type TopicSlug = (typeof TOPIC_SLUGS)[number];

export function getTopic(slug: string) {
  return TOPICS.find((topic) => topic.slug === slug);
}
