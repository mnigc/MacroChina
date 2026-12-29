export type Tier = "featured" | "special" | "synthetic";
export type Frequency = "monthly" | "quarterly" | "daily";
export type ChangeUnit = "pp" | "pts" | "pct" | "abs";
export type RoleKey = "state" | "driver" | "validation" | "signal";

export interface IndicatorSource {
  name: string;
  via: string;
  url: string;
  nameEn?: string;
  viaEn?: string;
}

export interface Indicator {
  id: string;
  name: string;
  shortName: string;
  nameEn?: string;
  shortNameEn?: string;
  descriptionEn?: string;
  methodologyEn?: string;
  tier: Tier;
  category: string;
  domain?: string;
  role?: string;
  roleLabel?: string;
  roleLabelEn?: string;
  frequency: Frequency;
  unit: string;
  changeUnit: ChangeUnit;
  headline?: "pct" | "yoy" | "abs";
  description: string;
  methodology: string;
  source: IndicatorSource;
  inputs?: string[];
  formula?: string;
  tags?: string[];
  latestDate: string;
  latest: number;
  prev: number | null;
  prevDate?: string | null;
  delta: number | null;
  deltaPct: number | null;
  yoyPct: number | null;
  yoyDelta: number | null;
  yearAgo: number | null;
  zscore: number | null;
  percentile: number | null;
  spark: [string, number][];
  history: [string, number][];
  stale: boolean;
  lagMonths: number | null;
  lagDays: number | null;
  staleReason: string | null;
  staleReasonEn?: string | null;
}

export interface QuadrantDef {
  id: string;
  label: string;
  short: string;
  color: string;
  desc: string;
  labelEn?: string;
  shortEn?: string;
  descEn?: string;
}

export interface RegimePoint {
  date: string;
  month: string;
  growthZ: number;
  priceZ: number;
  creditZ: number;
  externalZ: number;
  liquidityZ: number;
  compositeZ: number;
  growthScore: number;
  priceScore: number;
  creditScore: number;
  externalScore: number;
  liquidityScore: number;
  compositeScore: number;
  quadrant: string;
  quadrantLabel: string;
  quadrantRaw?: string;
  cpiZ?: number;
  ppiZ?: number;
}

export interface Regime {
  asOfMonth: string;
  startMonth: string;
  current: RegimePoint;
  prev: RegimePoint | null;
  history: RegimePoint[];
  quadrantBand?: number;
  quadrants: Record<string, QuadrantDef>;
}

export interface NarrativeBullet {
  topic: string;
  tone: "positive" | "negative" | "neutral";
  text: string;
}

export interface NarrativeSection {
  title: string;
  text: string;
}

export interface Narratives {
  headline: string;
  monthLabel: string;
  asOfMonth: string;
  pbcStockYoy: number | null;
  pbcSpread: number | null;
  bullets: NarrativeBullet[];
  sections: Record<string, NarrativeSection>;
}

export interface SourceStatus {
  id: string;
  name: string;
  publisher: string;
  url: string;
  note: string;
  nameEn?: string;
  publisherEn?: string;
  noteEn?: string;
  latestDate: string | null;
  status: "live" | "cache-fallback";
  cachedAt: string | null;
  error: string | null;
  partialErrors?: string[];
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: { name: string; ok: boolean; detail: string }[];
}

export interface TierDef {
  id: Tier;
  label: string;
  labelEn?: string;
  en: string;
  color: string;
  order: number;
  descEn?: string;
}

export interface CategoryDef {
  id: string;
  label: string;
  labelEn?: string;
  order: number;
}

export interface PbcAnchor {
  title: string;
  url: string;
  date: string;
  sfStock: number;
  sfStockYoy: number;
  m2: number | null;
  m2Yoy: number | null;
}

export interface SfAnchor {
  date: string;
  stock: number;
  yoy: number;
  title: string;
  url: string;
}

export interface ModelWeights {
  growth: Record<string, number>;
  price: Record<string, number>;
  credit: Record<string, number>;
  external: Record<string, number>;
  liquidity: Record<string, number>;
  composite: Record<string, number>;
}

export interface DatasetMeta {
  name: string;
  title: string;
  version: string;
  generatedAt: string;
  asOfDate: string;
  asOfMonth: string;
  cutoff: string;
  indicatorCount: number;
  tierCounts: Record<Tier, number>;
  tiers: Record<Tier, TierDef>;
  categories: Record<string, CategoryDef>;
  model: {
    version: string;
    zWindowMonths: number;
    zMinMonths: number;
    zClip: number;
    regimeStart: string;
    weights: ModelWeights;
    quadrantThreshold: number;
    quadrantBand?: number;
    scoreMapping: string;
  };
  quadrants: Record<string, QuadrantDef>;
  pbcAnchor: PbcAnchor | null;
  sfAnchor: SfAnchor | null;
  homeKpis: { id: string; anchor?: boolean }[];
  domains?: DomainDef[];
  research?: ResearchSummary;
  sourceStatus: SourceStatus[];
  validation: ValidationResult;
  notes: string[];
  notesEn?: string[];
}

export interface Dataset {
  meta: DatasetMeta;
  narratives: Narratives;
  narrativesEn?: Narratives;
  regime: Regime;
  indicators: Indicator[];
}

export interface Manifest {
  name: string;
  version: string;
  generatedAt: string;
  asOfDate: string;
  asOfMonth: string;
  indicatorCount: number;
  tierCounts: Record<Tier, number>;
  sources: SourceStatus[];
  pbcAnchor: PbcAnchor | null;
  sfAnchor: SfAnchor | null;
  validation: ValidationResult;
  staleIndicators: { id: string; name: string; nameEn?: string; latestDate: string; reason: string }[];
  research?: ResearchSummary;
  files: { dataset: string; snapshot: string; research?: string; assets?: string; ledger?: string };
}

// ───────────────────────── 研究域 / 资产映射 / 信号记分卡 ─────────────────────────

export interface DomainDef {
  id: string;
  name: string;
  nameEn: string;
  short: string;
  color: string;
  tagline: string;
  taglineEn?: string;
  description: string;
  descriptionEn?: string;
  primary: string[];
  signals: string[];
}

export interface ResearchSummary {
  generatedAt: string;
  methodVersion: string;
  signalCount: number;
  assetCount: number;
  horizons: number[];
  minSamples: number;
  activeClaims: number;
  resolvedClaims: number;
}

export interface SignalStateDef {
  id: string;
  label: string;
  labelEn?: string;
  tone: string;
}

export interface Metrics {
  n: number;
  mean: number;
  median: number;
  winRate: number;
  sd: number | null;
  min: number;
  max: number;
}

export interface PhaseStats {
  nPhases: number;
  validPhases: number;
  nMin: number;
  nMedian: number;
  nMax: number;
  enoughPhases: number;
  tMedian: number | null;
  posDiffShare: number | null;
}

export interface ConditionMetrics extends Metrics {
  baseline?: Metrics;
  complement?: Metrics;
  excessMean?: number | null;
  excessMedian?: number | null;
  diffMean?: number | null;
  direction?: number;
  t?: number | null;
  enough?: boolean;
  phase?: PhaseStats | null;
}

export interface HorizonCell {
  baseline: Metrics | null;
  states: Record<string, ConditionMetrics>;
  phaseInfo?: { nPhases: number; repPhase: number; baselineNMin: number; baselineNMax: number } | null;
}

export interface SignalCurrent {
  state: string;
  stateLabel: string;
  stateLabelEn: string;
  tone: string;
  value: number;
  dataMonth: string;
  asOfMonth: string;
  signalDate: string;
  stale?: boolean;
  monthEndConfirmed?: boolean;
}

export interface FalsifierSpec {
  minSettled: number;
  minHitRate: number;
  minAvgExcess: number;
}

export interface FalsifierStatus {
  status: "accumulating" | "pass" | "warning" | "breached";
  ledgerSettled: number;
  ledgerHits: number;
  ledgerHitRate: number | null;
  ledgerAvgExcess: number | null;
  minSettled: number;
  minHitRate: number;
}

export interface ClaimEvidence {
  n: number;
  median: number;
  mean: number;
  winRate: number;
  excessMedian?: number | null;
  excessMean?: number | null;
  diffMean?: number | null;
  complementMean?: number | null;
  complementMedian?: number | null;
  complementN?: number | null;
  t: number | null;
  baselineMedian: number | null;
  baselineMean?: number | null;
  baselineWinRate: number | null;
  baselineN?: number | null;
  phase?: PhaseStats | null;
}

export interface SignalClaim {
  asOfDate: string | null;
  asOfMonth: string | null;
  dataMonth: string | null;
  assetId: string;
  assetName: string;
  assetNameEn: string;
  horizonMonths: number;
  direction: number;
  status: "active" | "insufficient";
  text: string;
  textEn?: string;
  benchmarkMean?: number | null;
  evidence: ClaimEvidence | null;
  baseline: Metrics | null;
  falsifier: string;
  falsifierEn?: string | null;
  falsifierSpec?: FalsifierSpec;
  falsifierStatus?: FalsifierStatus | null;
}

export interface EventStudy {
  n: number;
  window: number[];
  avg: (number | null)[];
  se?: (number | null)[];
  count?: number[];
}

export interface Signal {
  id: string;
  name: string;
  nameEn: string;
  domain: string;
  indicator: string;
  kind: string;
  lagMonths: number;
  description: string;
  states: SignalStateDef[];
  rule: Record<string, unknown>;
  primaryAssets: string[];
  claimHorizon: number;
  falsifier: string;
  falsifierEn?: string;
  falsifierSpec?: FalsifierSpec;
  current: SignalCurrent | null;
  claim: SignalClaim;
  backtests: Record<string, Record<string, HorizonCell>>;
  events: Record<string, Record<string, EventStudy>> | null;
}

export interface AssetStats {
  startDate: string;
  endDate: string;
  annualReturn: number | null;
  annualVol: number | null;
  maxDrawdown: number | null;
  totalReturn: number | null;
}

export interface LedgerEntry {
  id: string;
  signalId: string;
  signalName: string;
  signalNameEn: string;
  asOfMonth: string;
  asOfDate: string;
  dataMonth: string;
  state: string;
  stateLabel: string;
  stateLabelEn?: string;
  assetId: string;
  assetName: string;
  assetNameEn?: string;
  horizonMonths: number;
  direction: number;
  benchmarkMedian: number | null;
  benchmarkMean?: number | null;
  benchmarkBasis?: string;
  entryDate: string | null;
  entryPrice: number | null;
  resolveDate: string | null;
  resolvePrice: number | null;
  returnPct: number | null;
  hit: boolean | null;
  excessDir?: number | null;
  resolved: boolean;
  resolvedAt: string | null;
  createdAt: string;
  falsifier: string;
  falsifierEn?: string | null;
}

export interface ResearchMeta {
  generatedAt: string;
  asOfDate: string;
  asOfMonth: string;
  methodVersion: string;
  horizons: number[];
  eventWindow: number[];
  minSamples: number;
  assets: { id: string; name: string; nameEn: string; kind: string; note: string }[];
  domains: DomainDef[];
  notes: string[];
  notesEn?: string[];
  signalCount: number;
}

export interface Research {
  meta: ResearchMeta;
  assetStats: Record<string, AssetStats>;
  signals: Signal[];
  ledger: LedgerEntry[];
}

export interface AssetInfo {
  id: string;
  symbol?: string;
  name: string;
  nameEn: string;
  kind: string;
  note: string;
  stats: AssetStats;
  monthly: [string, number][];
}

export interface AssetsFile {
  generatedAt: string;
  asOfDate: string;
  assets: AssetInfo[];
}
