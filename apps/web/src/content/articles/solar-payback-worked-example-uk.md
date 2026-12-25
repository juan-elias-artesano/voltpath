---
title: "Solar payback: a worked UK example you can stress-test"
description: "A step-by-step simple payback calculation for a hypothetical UK home solar system, with every input visible and the limitations spelled out."
publishedAt: 2026-12-21
topic: solar
tags: ["solar", "payback", "worked-example"]
---

A payback period is a useful sanity check, not a promise. It answers a narrow question: if the inputs stayed the same every year, how long would the annual benefit take to equal the installed cost? Running the arithmetic yourself makes it easier to see which assumptions are doing the work — and which ones a salesperson has left out.

## The inputs for this example

All values below are **hypothetical** and chosen for a clean worked example:

| Input | Value |
| --- | --- |
| Installed cost | £7,500 |
| Estimated annual generation | 4,000 kWh |
| Share self-consumed in the home | 45% |
| Import tariff | 25p/kWh |
| Export tariff | 10p/kWh |
| Annual maintenance | £0 |

These are not current market prices or a forecast. Use your own quote, your own tariff and an installer's generation estimate.

## Step 1 — Split generation into self-consumed and exported

At 45% self-consumption, 55% of generation is exported:

- Self-consumed: 4,000 × 0.45 = **1,800 kWh**
- Exported: 4,000 − 1,800 = **2,200 kWh**

## Step 2 — Value each stream

Self-consumed electricity avoids an import at 25p/kWh:

`1,800 kWh × £0.25 = £450`

Exported electricity earns 10p/kWh:

`2,200 kWh × £0.10 = £220`

Total annual benefit before maintenance:

`£450 + £220 = £670`

This assumes that the self-consumed solar kWh really displaces an imported kWh. If the home would not have used that electricity otherwise, the saving can be lower in practice.

## Step 3 — Subtract annual costs

With maintenance set to £0 in this example, the annual net benefit stays at £670. Real ownership may involve inverter replacement, servicing, insurance or metering changes. Those should be added to a longer-term model rather than ignored.

## Step 4 — Simple payback

`£7,500 ÷ £670 = 11.19 years`

So the simple payback is roughly **11.2 years**. Another way to state it: after 20 years, with no change in annual benefit, the cumulative net benefit would be £670 × 20 − £7,500 = **£5,900**. That is a simple undiscounted sum, not a financial return.

## What this calculation leaves out

The figure is deliberately simple. It does not model:

- solar output falling as panels age;
- inverter replacement or other equipment costs;
- changes in import or export tariffs;
- inflation or the time value of money;
- interest on a loan or the opportunity cost of paying cash;
- changes in how much electricity the household uses;
- battery losses or battery cost;
- outages, faults or warranty disputes.

Those omissions can push the real-world result either way. A longer, more pessimistic case might shorten panel output, add an inverter replacement and reduce export rates. A more optimistic case is not evidence of what will happen.

## Stress-testing the answer

Change one variable at a time and observe the payback period:

1. Reduce self-consumption from 45% to 30%. How much of the benefit disappears?
2. Raise the installed cost by 20%. How many years does that add?
3. Cut the export tariff in half. What happens?
4. Add a £1,500 inverter replacement in year 12. How does a 20-year view change?

If the case only survives with every favourable assumption, it is fragile. If it remains reasonable under a range of inputs, that is more informative than a single best-case payback figure.

Use the [VoltPath solar payback calculator](/tools/solar-payback-calculator/) to run your own numbers. For the difference between avoiding imports and earning export income, see [Solar self-consumption in the UK](/guides/solar-self-consumption-uk/).

> **Estimate, not advice.** Payback depends on your quote, tariffs, usage and equipment. Ask an installer to show their assumptions and get independent advice if a proposal is unclear.

## Sources and further reading

- [Ofgem — Smart Export Guarantee (SEG)](https://ofgem.gov.uk/environmental-and-social-schemes/smart-export-guarantee-seg)
- [GOV.UK — Find ways to save energy in your home](https://www.gov.uk/improve-energy-efficiency)
- [MCS — Solar photovoltaic (PV)](https://mcscertified.com/consumers/technologies/solar-photovoltaic-pv)
- [VoltPath — Solar self-consumption in the UK](/guides/solar-self-consumption-uk/)
- [VoltPath — Solar savings and payback calculator](/tools/solar-payback-calculator/)
