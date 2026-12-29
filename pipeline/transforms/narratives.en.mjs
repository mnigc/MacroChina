import { round } from "../lib/stats.mjs";
import { QUADRANT_EN } from "../labels.en.mjs";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function fmt(value, digits = 1, withSign = false) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const s = Number(value).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return withSign && value > 0 ? `+${s}` : value < 0 ? `−${s.replace("-", "")}` : s;
}

function ord(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const n = Math.round(value);
  const mod100 = n % 100;
  const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return n + suffix;
}

function toneOf(score) {
  if (score >= 52) return "positive";
  if (score <= 48) return "negative";
  return "neutral";
}

function strengthLabel(score, strong, neutral, weak) {
  if (score >= 52) return strong;
  if (score <= 48) return weak;
  return neutral;
}

/**
 * 英文自动叙述：与 narratives.mjs 共用同一套阈值与分支，仅模板语言不同。
 * @param {Record<string, any>} map 指标 id → 富化后的指标对象
 * @param {{regime: any, pbcAnchor: any, asOfMonth: string, asOfDate: string}} ctx
 */
export function buildNarrativesEn(map, ctx) {
  const { regime, pbcAnchor, asOfMonth } = ctx;
  const cur = regime.current;
  const I = (id) => map[id];
  const gdp = I("gdp_yoy");
  const pmi = I("pmi_mfg");
  const pmiN = I("pmi_nonmfg");
  const va = I("indus_va_yoy");
  const retail = I("retail_yoy");
  const fai = I("fai_yoy");
  const cpi = I("cpi_yoy");
  const ppi = I("ppi_yoy");
  const deflator = I("gdp_deflator");
  const hpDiff = I("house_price_diffusion");
  const hpYoy = I("house_price_yoy_avg");
  const m2 = I("m2_yoy");
  const m1 = I("m1_yoy");
  const loan = I("rmb_loan_new");
  const sfInc = I("sf_increment");
  const impulse = I("credit_impulse");
  const scissors = I("m1_m2_scissors");
  const sfM2 = I("sf_m2_scissors");
  const exportsI = I("exports_yoy");
  const importsI = I("imports_yoy");
  const balance = I("trade_balance");
  const fx = I("fx_reserves");
  const usdcnh = I("usdcnh");
  const y10 = I("cgb_10y");
  const spread = I("term_spread");
  const realRate = I("real_rate_10y");
  const shibor1w = I("shibor_1w");
  const rebar = I("rebar_futures");
  const iron = I("iron_ore_futures");
  const copper = I("copper_futures");
  const confidence = I("consumer_confidence");

  const qEn = QUADRANT_EN[cur.quadrant];
  const pbcStockYoy = pbcAnchor?.sfStockYoy ?? null;
  const pbcSpread =
    pbcAnchor?.sfStockYoy !== null && pbcAnchor?.m2Yoy !== null
      ? round(pbcAnchor.sfStockYoy - pbcAnchor.m2Yoy, 2)
      : null;

  const growthWord = strengthLabel(cur.growthScore, "growth momentum is firm", "growth momentum is neutral", "growth momentum is soft");
  const priceWord = strengthLabel(cur.priceScore, "price pressure is elevated", "price pressure is neutral", "price pressure is cool");
  const creditWord = strengthLabel(cur.creditScore, "credit conditions are easy", "credit conditions are neutral", "credit conditions are tight");
  const externalWord = strengthLabel(cur.externalScore, "the external backdrop is strong", "the external backdrop is neutral", "the external backdrop is weak");
  const liquidityWord = strengthLabel(cur.liquidityScore, "policy liquidity is loose", "policy liquidity is neutral", "policy liquidity is tight");

  const [year, month] = asOfMonth.split("-");
  const monthLabel = `${MONTHS[Number(month) - 1]} ${year}`;
  const gdpQuarter = `Q${Math.ceil(Number(gdp.latestDate.slice(5, 7)) / 3)}`;
  const headline = `${monthLabel}: ${growthWord} and ${priceWord}; the cycle sits in "${qEn.labelEn}"`;

  const factorScores = [cur.growthScore, cur.priceScore, cur.creditScore, cur.externalScore, cur.liquidityScore];
  const maxScore = Math.max(...factorScores);
  const minScore = Math.min(...factorScores);
  const extRank =
    cur.externalScore === maxScore ? "the strongest of the five factors" : cur.externalScore === minScore ? "the weakest of the five factors" : "in the middle of the five factors";
  const commPcts = [rebar.percentile, iron.percentile, copper.percentile].filter((v) => v !== null);
  const commLow = commPcts.length === 3 && commPcts.every((v) => v < 30);
  const commHigh = commPcts.length === 3 && commPcts.every((v) => v > 70);
  const commPosition = commLow ? "sit in low historical percentiles" : commHigh ? "sit in high historical percentiles" : "are mixed across percentiles";
  const ppiNote =
    ppi.latest > 0 && ppi.latest > cpi.latest
      ? "PPI is positive and above CPI — base effects and input costs on upstream price readings should not be ignored"
      : "PPI is not materially above CPI, so upstream price pass-through to the consumer side is limited";
  const hpBalanceNote =
    hpDiff.latest < 50
      ? "below the 50% balance line: the breadth of the housing stabilization is still narrow"
      : "above the 50% balance line: the breadth of housing stabilization is widening";
  const y10Pct = y10.percentile;
  const y10Position =
    y10Pct === null ? "percentile data unavailable" : y10Pct <= 30 ? "near the low end of the past five years" : y10Pct >= 70 ? "near the high end of the past five years" : "in the middle of the past five-year range";
  const staleNames = [sfInc, impulse, sfM2, confidence]
    .filter((i) => i.stale)
    .map((i) => `${i.shortName} stops at ${i.latestDate.slice(0, 7)}`)
    .join(", ");
  const staleNote = staleNames
    ? `${staleNames}, well behind the official data month; the affected inputs are dropped from the composite and weights are renormalized`
    : "all indicators are on their normal release schedule";

  const growthText =
    `Growth: manufacturing PMI at ${fmt(pmi.latest, 1)} (prior ${fmt(pmi.delta, 1, true)}), ${pmi.latest >= 50 ? "above" : "below"} the 50 expansion line; ` +
    `non-manufacturing business activity at ${fmt(pmiN.latest, 1)}. Industrial value added ${fmt(va.latest, 1)}% YoY, retail sales ${fmt(retail.latest, 1)}% YoY, ` +
    `cumulative FAI ${fmt(fai.latest, 1)}% YoY; ${gdpQuarter} real GDP ${fmt(gdp.latest, 1)}% YoY. ` +
    `${va.latest > retail.latest ? "Production is still running ahead of consumption" : "Production and consumption growth are broadly matched"}, ` +
    `the growth score is ${fmt(cur.growthScore, 1)} — ${ord(I("growth_momentum").percentile)} percentile of its history — and ${growthWord}.`;

  const priceText =
    `Prices: CPI ${fmt(cpi.latest, 1)}% YoY (prior ${fmt(cpi.delta, 1, true)}pp), PPI ${fmt(ppi.latest, 1)}% YoY (prior ${fmt(ppi.delta, 1, true)}pp), ` +
    `GDP deflator proxy ${fmt(deflator.latest, 2)}%. Average 70-city new home price YoY ${fmt(hpYoy.latest, 2)}%, ` +
    `share of cities with MoM gains ${fmt(hpDiff.latest, 1)}%. The price temperature score is ${fmt(cur.priceScore, 1)}, in the ${ord(I("price_temperature").percentile)} percentile of its history. ` +
    `${
      cpi.latest < 1.5 && ppi.latest > 2
        ? "Upstream industrial prices are firm while headline CPI stays mild: price pressure is concentrated in producer goods rather than broad demand."
        : ppi.latest > cpi.latest
          ? "PPI is above CPI, so margins in the mid- and downstream are still squeezed by input costs."
          : "The price structure is broadly balanced."
    }`;

  const creditText =
    `Credit: TSF stock growth at ${fmt(pbcStockYoy ?? sfM2.latest + m2.latest, 1)}% YoY` +
    `${pbcAnchor?.date ? ` (${pbcAnchor.date.slice(0, 7)} PBoC report)` : ""}, M2 at ${fmt(m2.latest, 1)}% YoY and the TSF-M2 gap at ${fmt(sfM2.latest, 2)}pp; ` +
    `M1 at ${fmt(m1.latest, 1)}% YoY with the M1-M2 spread at ${fmt(scissors.latest, 1)}pp; ` +
    `new RMB loans at ${fmt(loan.latest, 0)} (CNY 100mn, YoY ${fmt(loan.yoyPct, 1, true)}%). ` +
    `The credit impulse is ${fmt(impulse.latest, 2)}pp (data month ${impulse.latestDate.slice(0, 7)}${impulse.stale ? ", lagging" : ""}) with a 3-month momentum of ${fmt(I("credit_momentum").latest, 2)}pp. ` +
    `The credit conditions score is ${fmt(cur.creditScore, 1)} — ${ord(I("credit_condition").percentile)} percentile of its history — and ${creditWord}.`;

  const externalText =
    `External: exports ${fmt(exportsI.latest, 1)}% YoY, imports ${fmt(importsI.latest, 1)}% YoY, goods surplus ${fmt(balance.latest, 1)} (USD 100mn); ` +
    `FX reserves ${fmt(fx.latest, 0)} (USD 100mn), USD/CNH ${fmt(usdcnh.latest, 4)} (${fmt(usdcnh.yoyPct, 1, true)}% over the past year). ` +
    `The external score is ${fmt(cur.externalScore, 1)}, ${extRank}; import growth is ${importsI.latest > exportsI.latest ? "faster than exports, so external momentum is fading — though imports are also distorted by prices and base effects" : "slower than exports, so external momentum is firm"} (imports are shown for domestic-demand context and are not part of the external factor).`;

function bandNoteEn(cur) {
  if (!cur.quadrantRaw || cur.quadrantRaw === cur.quadrant) return "";
  const lbl = QUADRANT_EN[cur.quadrantRaw]?.labelEn ?? cur.quadrantRaw;
  return `Hysteresis note: on the raw zero line the month maps to ${lbl}, but neither axis reversed beyond the ±0.2σ band relative to the prior confirmed quadrant (growth Z ${fmt(cur.growthZ, 2, true)}, price Z ${fmt(cur.priceZ, 2, true)}), so the prior quadrant is retained. `;
}
function stagStructureNoteEn(cur) {
  if (cur.quadrant !== "stagflation" || !Number.isFinite(cur.cpiZ) || !Number.isFinite(cur.ppiZ)) return "";
  return cur.ppiZ > cur.cpiZ + 0.4
    ? `Price structure: PPI Z (${fmt(cur.ppiZ, 2)}) is well above CPI Z (${fmt(cur.cpiZ, 2)}), so the elevated price score mainly reflects upstream PPI cost pressure rather than broad consumer inflation. `
    : `Price structure: CPI Z (${fmt(cur.cpiZ, 2)}) and PPI Z (${fmt(cur.ppiZ, 2)}) both matter, with consumer prices contributing relatively more. `;
}

  const regimeText =
    `Cycle position: growth Z ${fmt(cur.growthZ, 2)} and price Z ${fmt(cur.priceZ, 2)} place the month in the "${qEn.labelEn}" quadrant (${qEn.shortEn}). ` +
    `The composite score is ${fmt(cur.compositeScore, 1)} (prior ${fmt(regime.prev?.compositeScore, 1)}); the five factors are growth ${fmt(cur.growthScore, 1)}, prices ${fmt(cur.priceScore, 1)}, ` +
    `credit ${fmt(cur.creditScore, 1)}, external ${fmt(cur.externalScore, 1)} and policy liquidity ${fmt(cur.liquidityScore, 1)}. ` +
    `Policy liquidity is ${liquidityWord.replace("policy liquidity is ", "")}: the 10Y CGB yield is ${fmt(y10.latest, 4)}% (${y10Position}), the 10Y-2Y spread ${fmt(spread.latest, 2)}pp and the 10Y real yield ${fmt(realRate.latest, 2)}%. ` +
    `Shibor 1W is ${fmt(shibor1w?.latest, 3)}% and, together with the 10Y and real yields, forms a pure interest-rate liquidity factor. ` +
    `${bandNoteEn(cur)}${stagStructureNoteEn(cur)}` +
    `What the model implies: ${qEn.descEn}`;

  const specialText =
    `Special watch: rebar ${fmt(rebar.latest, 0)} CNY/t (${fmt(rebar.yoyPct, 1, true)}% over the year, ${ord(rebar.percentile)} percentile), ` +
    `iron ore ${fmt(iron.latest, 1)} CNY/t (${fmt(iron.yoyPct, 1, true)}%, ${fmt(iron.percentile, 0)}th), copper ${fmt(copper.latest, 0)} CNY/t (${fmt(copper.yoyPct, 1, true)}%, ${fmt(copper.percentile, 0)}th). ` +
    `Property-chain commodities ${commPosition}; ${ppiNote}. ` +
    `The share of 70 cities with MoM home price gains is ${fmt(hpDiff.latest, 1)}%, ${hpBalanceNote}.`;

  const riskText =
    `Risks and caveats: (1) ${staleNote}; ` +
    `(2) consumer confidence stops at ${confidence.latestDate.slice(0, 7)}; (3) monthly data are volatile and PMI is a month-over-month diffusion index, not directly comparable with the same month a year ago; ` +
    `(4) commodity futures are front continuous contracts — roll gaps and basis distort short-term readings; (5) factor weights and Z-score windows are fixed rules, a research proxy rather than a forecasting model; ` +
    `(6) quarterly GDP is lagged to its release date and the real yield uses the previous month's CPI; (7) this narrative is rule-generated and is not investment advice.`;

  const bullets = [
    { topic: "Growth", tone: toneOf(cur.growthScore), text: growthText },
    { topic: "Prices", tone: toneOf(cur.priceScore), text: priceText },
    { topic: "Credit", tone: toneOf(cur.creditScore), text: creditText },
    { topic: "External", tone: toneOf(cur.externalScore), text: externalText },
    { topic: "Cycle position", tone: "neutral", text: regimeText },
  ];

  return {
    headline,
    monthLabel,
    asOfMonth,
    pbcStockYoy,
    pbcSpread,
    bullets,
    sections: {
      growth: {
        title: `Growth: ${growthWord}; production ${va.latest > retail.latest ? "ahead of" : "in line with"} consumption`,
        text: growthText,
      },
      price: {
        title: `Prices: ${cpi.latest < 1.5 && ppi.latest > 2 ? "firm producer prices, mild consumer prices — a structural gap" : priceWord}`,
        text: priceText,
      },
      credit: { title: `Credit: ${creditWord}; watch the marginal push`, text: creditText },
      external: {
        title: `External: ${externalWord}; long-end yields ${y10.percentile !== null && y10.percentile <= 30 ? "near lows" : y10.percentile !== null && y10.percentile >= 70 ? "near highs" : "range-bound"}`,
        text: externalText,
      },
      regime: { title: `Cycle position: ${qEn.labelEn}`, text: regimeText },
      special: { title: "Special watch: commodity prices and housing diffusion", text: specialText },
      risk: { title: "Risks and caveats", text: riskText },
    },
  };
}
