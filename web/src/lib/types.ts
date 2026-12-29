export type Tier = "featured" | "special" | "synthetic";
export type Frequency = "monthly" | "quarterly" | "daily";
export type ChangeUnit = "pp" | "pts" | "pct" | "abs";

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
}

export interface Regime {
  asOfMonth: string;
  startMonth: string;
  current: RegimePoint;
  prev: RegimePoint | null;
  history: RegimePoint[];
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
    scoreMapping: string;
  };
  quadrants: Record<string, QuadrantDef>;
  pbcAnchor: PbcAnchor | null;
  sfAnchor: SfAnchor | null;
  homeKpis: { id: string; anchor?: boolean }[];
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
  files: { dataset: string; snapshot: string };
}
