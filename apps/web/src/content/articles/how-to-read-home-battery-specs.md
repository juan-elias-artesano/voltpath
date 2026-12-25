---
title: "How to read home battery specs: kWh, kW and the fine print"
description: "Usable capacity, continuous power, round-trip efficiency and warranty conditions: the numbers that decide what a home battery can actually do."
publishedAt: 2026-12-22
topic: battery-storage
tags: ["battery", "efficiency", "sizing"]
---

A battery datasheet mixes energy, power, efficiency and commercial conditions in one place. They are not interchangeable. The quickest way to compare quotes is to separate what the battery stores from what it can deliver, and from what the warranty actually promises.

## Energy and power are different questions

**Kilowatt-hours (kWh) measure energy.** They describe how much work the battery can do over time. **Kilowatts (kW) measure power.** They describe how quickly electricity can flow at a given moment.

A battery might store 10 kWh and deliver only a limited number of kW continuously. That matters in an outage: a large battery with a small inverter output may not run a kettle, heat pump or motor load even though it has plenty of energy left. Ask for both figures and check them against the loads you want to support.

## Start with usable capacity, not the headline number

Manufacturers often advertise nominal or nameplate capacity. The more useful figure is energy available to the home after the battery's depth-of-discharge limit and conversion losses.

If a battery is rated at 10 kWh, has a 90% depth of discharge and 90% round-trip efficiency, a simple working estimate is:

`10 kWh × 0.90 × 0.90 = 8.1 kWh delivered to the load`

This is the same arithmetic behind the [battery runtime calculator](/tools/battery-runtime-calculator/). Check whether the quoted “usable” figure already includes efficiency or only the depth-of-discharge limit; mixing those conventions can overstate output.

## Depth of discharge and reserves

Depth of discharge (DoD) is the share of nominal capacity a manufacturer permits you to use in normal operation. A 90% limit leaves 10% in reserve. Some systems keep a further reserve for backup operation. A higher DoD is useful only if the warranty and controls genuinely allow it in everyday cycling.

For a backup design, a reserve margin is sensible. The [backup battery sizing calculator](/tools/backup-battery-sizing-calculator/) applies one explicitly, so you can see how much of the quoted capacity is being kept back rather than hidden in a rule of thumb.

## Round-trip efficiency is not the same as savings

Round-trip efficiency (RTE) is the fraction of electrical energy put into the battery that is delivered back out. It accounts for losses in the power electronics, cells and wiring. The figure can depend on charge rate, temperature and how the system is used.

If a quote claims a saving, RTE belongs in the calculation. When a kWh of solar surplus is stored instead of exported, the household gives up the export payment and later receives fewer than one kWh of usable electricity. When charging from an overnight tariff, it pays for more input kWh than it can use the next day.

## Continuous power, peak power and backup circuits

Look beyond the battery's capacity:

| Specification | What to ask | Why it matters |
| --- | --- | --- |
| Continuous output | kW available over a sustained period | Sets how many loads can run together |
| Peak output | kW for a short period, and for how long | Motors and heating elements can draw a surge |
| Backup supply | Whole-home or selected circuits? | A battery can be large yet supply only a few circuits |
| Changeover | How does the system isolate from the grid in an outage? | The installer must design a safe connection |
| Expansion | Can another battery or inverter be added later? | Changes the cost of starting small |

A 12 kWh battery is not a guarantee of whole-house backup. The inverter output, wiring, changeover arrangement and installer's design determine what stays on.

## Warranty conditions matter as much as cycles

“6,000 cycles” is not a complete warranty. Read how the manufacturer defines a cycle, the throughput limit, the expected capacity at the end of the warranty, operating temperatures, required maintenance and what happens to labour costs. A long warranty from a company that may not be here in ten years is a different proposition from a short one backed by a clear owner.

Also ask whether the warranty requires a specific installer, annual checks or internet connectivity. An attractive price can depend on conditions buried in the paperwork.

## Installation and safety are part of the specification

Home batteries store significant energy. Poor installation, incompatible components, damage or incorrect settings can create fire and electrical risks. Use a qualified, certified installer and check that the design protects the battery's location, ventilation, isolation and connections.

The [Electrical Safety First](https://www.electricalsafetyfirst.org.uk/) and [MCS battery storage guidance](https://mcscertified.com/consumers/technologies/battery-storage) are useful starting points. Do not treat a datasheet as permission to modify wiring yourself.

## A short checklist for comparing quotes

1. What is the **usable AC energy** after DoD and efficiency?
2. What are the **continuous and peak output** figures?
3. Which **circuits and loads** are supported in an outage?
4. What **round-trip efficiency** is assumed, and under what conditions?
5. What exactly does the **warranty** cover, and for how long?
6. What is included in the price: controls, changeover, electrical work and commissioning?
7. What happens if the battery or inverter fails outside warranty?

> **Estimate, not advice.** Working estimates help compare quotes. A qualified installer must confirm the equipment rating, compatible components, protection and actual backup circuits.

## Sources and further reading

- [MCS — Battery storage](https://mcscertified.com/consumers/technologies/battery-storage)
- [Electrical Safety First](https://www.electricalsafetyfirst.org.uk/)
- [VoltPath — Is a home battery worth it in the UK?](/guides/is-a-home-battery-worth-it-uk/)
- [VoltPath — Battery runtime calculator](/tools/battery-runtime-calculator/)
