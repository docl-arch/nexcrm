export interface VkCalcInputs {
  ekUsd: number;
  exchangeRate: number;
  currencyBufferPct: number;
  freightEur: number;
  customsRatePct: number;
  otherCostsEur: number;
  targetMarginPct: number;
  offeredVkNetEur: number | null;
  vatRatePct: number;
}

export interface MarginLevelRow {
  marginPct: number;
  vkNetto: number;
  vkBrutto: number;
  rohertrag: number;
  isTarget: boolean;
  isCustomTarget?: boolean;
}

export type AmpelStatus = 'green' | 'yellow' | 'red';

export interface OfferCheckResult {
  offeredVkNetEur: number;
  rohertragAngebot: number;
  margeAngebotPct: number;
  aufschlagPct: number;
  ampel: AmpelStatus;
  ampelLabel: string;
  isBelowCost: boolean;
}

export interface VkCalcResult {
  geraetEur: number;
  geraetMitPuffer: number;
  freightEur: number;
  zollEur: number;
  otherCostsEur: number;
  einstand: number;
  vkNetto: number;
  vkBrutto: number;
  rohertrag: number;
  marginTable: MarginLevelRow[];
  offerCheck: OfferCheckResult | null;
}

export interface MultiDeviceItemInput {
  id: string;
  productId?: string;
  name: string;
  quantity: string;
  ekUsd: string;
  customsRatePct: string; // empty = use global
  targetMarginPct: string; // empty = use global
  offeredVkNetEur: string; // optional per unit
}

export interface MultiDeviceItemResult {
  id: string;
  name: string;
  productId?: string;
  quantity: number;
  unitEkUsd: number;
  posEkUsd: number;
  valueSharePct: number;
  allocatedFreightTotal: number;
  allocatedFreightUnit: number;
  allocatedOtherTotal: number;
  allocatedOtherUnit: number;
  unitResult: VkCalcResult;
  totalResult: VkCalcResult;
}

export interface MultiDeviceCalcResult {
  items: MultiDeviceItemResult[];
  totalGoodsUsd: number;
  totalGeraetEur: number;
  totalGeraetMitPuffer: number;
  totalFreightEur: number;
  totalZollEur: number;
  totalOtherCostsEur: number;
  totalEinstand: number;
  totalVkNetto: number;
  totalVkBrutto: number;
  totalRohertrag: number;
  weightedMarginPct: number;
}

export interface AmpelThresholds {
  greenMin: number; // default 40
  yellowMin: number; // default 35
}

export const STANDARD_MARGIN_LEVELS = [30, 35, 40, 45, 50];

/**
 * Parses German and standard decimal inputs strictly.
 * Returns null for empty or invalid strings instead of silently returning 0.
 */
export function parseGermanNumber(raw: string, allowThousandsDot: boolean = true): number | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim().replace(/\s+/g, '');
  if (!trimmed) return null;

  // Contains comma -> German decimal format (dots are thousand separators)
  if (trimmed.includes(',')) {
    // Must match valid German number with comma
    if (!/^-?(\d{1,3}(\.\d{3})*|\d+),\d+$/.test(trimmed) && !/^-?(\d{1,3}(\.\d{3})*|\d+),$/.test(trimmed)) {
      return null;
    }
    const normalized = trimmed.replace(/\./g, '').replace(',', '.');
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  // Multiple dots -> thousand separators only (e.g. 1.250.000)
  const dotCount = (trimmed.match(/\./g) || []).length;
  if (dotCount > 1) {
    if (!allowThousandsDot || !/^-?\d{1,3}(\.\d{3})+$/.test(trimmed)) {
      return null;
    }
    const num = Number(trimmed.replace(/\./g, ''));
    return Number.isFinite(num) ? num : null;
  }

  // Single dot
  if (dotCount === 1) {
    // If German thousands grouping like "7.100" or "2.000" and allowThousandsDot is true
    if (allowThousandsDot && /^-?\d{1,3}\.\d{3}$/.test(trimmed)) {
      const num = Number(trimmed.replace(/\./g, ''));
      return Number.isFinite(num) ? num : null;
    }
    if (!/^-?\d+\.\d+$/.test(trimmed)) {
      return null;
    }
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }

  // Plain integer
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function formatNumberDe(val: number, decimals: number = 2): string {
  if (!Number.isFinite(val)) return '–';
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(val);
}

export function formatEur(val: number): string {
  if (!Number.isFinite(val)) return '–';
  return `${formatNumberDe(val, 2)} €`;
}

export function formatUsd(val: number): string {
  if (!Number.isFinite(val)) return '–';
  return `${formatNumberDe(val, 2)} USD`;
}

export function formatPct(val: number, decimals: number = 2): string {
  if (!Number.isFinite(val)) return '–';
  return `${formatNumberDe(val, decimals)} %`;
}

export function formatRate(val: number): string {
  if (!Number.isFinite(val)) return '–';
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4
  }).format(val);
}

export function evaluateOfferCheck(
  einstand: number,
  offeredVkNetEur: number,
  thresholds: AmpelThresholds = { greenMin: 40, yellowMin: 35 }
): OfferCheckResult {
  const rohertragAngebot = offeredVkNetEur - einstand;
  const margeAngebotPct = (rohertragAngebot / offeredVkNetEur) * 100;
  const aufschlagPct = einstand > 0 ? (rohertragAngebot / einstand) * 100 : 0;
  const isBelowCost = rohertragAngebot < 0;

  let ampel: AmpelStatus = 'red';
  let ampelLabel = 'Zu niedrig';

  if (margeAngebotPct >= thresholds.greenMin) {
    ampel = 'green';
    ampelLabel = 'Gut';
  } else if (margeAngebotPct >= thresholds.yellowMin) {
    ampel = 'yellow';
    ampelLabel = 'Knapp';
  } else {
    ampel = 'red';
    ampelLabel = 'Zu niedrig';
  }

  return {
    offeredVkNetEur,
    rohertragAngebot,
    margeAngebotPct,
    aufschlagPct,
    ampel,
    ampelLabel,
    isBelowCost
  };
}

/**
 * Performs exact unrounded import VK calculation according to specification.
 */
export function calculateImportVk(
  inputs: VkCalcInputs,
  thresholds: AmpelThresholds = { greenMin: 40, yellowMin: 35 }
): VkCalcResult {
  const geraetEur = inputs.ekUsd / inputs.exchangeRate;
  const geraetMitPuffer = geraetEur * (1 + inputs.currencyBufferPct / 100);
  const zollEur = ((geraetMitPuffer + inputs.freightEur) * inputs.customsRatePct) / 100;
  const einstand = geraetMitPuffer + inputs.freightEur + zollEur + inputs.otherCostsEur;
  const vkNetto = einstand / (1 - inputs.targetMarginPct / 100);
  const vkBrutto = vkNetto * (1 + inputs.vatRatePct / 100);
  const rohertrag = vkNetto - einstand;

  // Build margin table for 30, 35, 40, 45, 50 % (+ custom target margin if outside those 5)
  const hasExactStandard = STANDARD_MARGIN_LEVELS.some(m => Math.abs(m - inputs.targetMarginPct) < 1e-9);
  const levels = hasExactStandard
    ? [...STANDARD_MARGIN_LEVELS]
    : [...STANDARD_MARGIN_LEVELS, inputs.targetMarginPct].sort((a, b) => a - b);

  const marginTable: MarginLevelRow[] = levels.map(marginPct => {
    const rowVkNetto = einstand / (1 - marginPct / 100);
    const rowVkBrutto = rowVkNetto * (1 + inputs.vatRatePct / 100);
    const rowRohertrag = rowVkNetto - einstand;
    const isTarget = Math.abs(marginPct - inputs.targetMarginPct) < 1e-9;
    return {
      marginPct,
      vkNetto: rowVkNetto,
      vkBrutto: rowVkBrutto,
      rohertrag: rowRohertrag,
      isTarget,
      isCustomTarget: isTarget && !hasExactStandard
    };
  });

  const offerCheck =
    inputs.offeredVkNetEur !== null && inputs.offeredVkNetEur > 0
      ? evaluateOfferCheck(einstand, inputs.offeredVkNetEur, thresholds)
      : null;

  return {
    geraetEur,
    geraetMitPuffer,
    freightEur: inputs.freightEur,
    zollEur,
    otherCostsEur: inputs.otherCostsEur,
    einstand,
    vkNetto,
    vkBrutto,
    rohertrag,
    marginTable,
    offerCheck
  };
}

/**
 * Calculates multi-device shipment where freight and other costs are distributed
 * proportionally by goods value across all positions.
 */
export function calculateMultiDeviceImportVk(
  params: {
    exchangeRate: number;
    currencyBufferPct: number;
    totalFreightEur: number;
    globalCustomsRatePct: number;
    totalOtherCostsEur: number;
    globalTargetMarginPct: number;
    vatRatePct: number;
    items: Array<{
      id: string;
      name: string;
      productId?: string;
      quantity: number;
      unitEkUsd: number;
      customsRatePct?: number | null;
      targetMarginPct?: number | null;
      offeredVkNetEur?: number | null;
    }>;
  },
  thresholds: AmpelThresholds = { greenMin: 40, yellowMin: 35 }
): MultiDeviceCalcResult | null {
  if (!params.items.length) return null;

  const totalGoodsUsd = params.items.reduce((sum, it) => sum + it.quantity * it.unitEkUsd, 0);
  if (totalGoodsUsd <= 0) return null;

  const itemResults: MultiDeviceItemResult[] = params.items.map(it => {
    const posEkUsd = it.quantity * it.unitEkUsd;
    const share = posEkUsd / totalGoodsUsd;
    const allocatedFreightTotal = params.totalFreightEur * share;
    const allocatedFreightUnit = allocatedFreightTotal / it.quantity;
    const allocatedOtherTotal = params.totalOtherCostsEur * share;
    const allocatedOtherUnit = allocatedOtherTotal / it.quantity;

    const effCustoms = it.customsRatePct !== undefined && it.customsRatePct !== null
      ? it.customsRatePct
      : params.globalCustomsRatePct;
    const effMargin = it.targetMarginPct !== undefined && it.targetMarginPct !== null
      ? it.targetMarginPct
      : params.globalTargetMarginPct;

    const unitResult = calculateImportVk(
      {
        ekUsd: it.unitEkUsd,
        exchangeRate: params.exchangeRate,
        currencyBufferPct: params.currencyBufferPct,
        freightEur: allocatedFreightUnit,
        customsRatePct: effCustoms,
        otherCostsEur: allocatedOtherUnit,
        targetMarginPct: effMargin,
        offeredVkNetEur: it.offeredVkNetEur ?? null,
        vatRatePct: params.vatRatePct
      },
      thresholds
    );

    const totalResult = calculateImportVk(
      {
        ekUsd: posEkUsd,
        exchangeRate: params.exchangeRate,
        currencyBufferPct: params.currencyBufferPct,
        freightEur: allocatedFreightTotal,
        customsRatePct: effCustoms,
        otherCostsEur: allocatedOtherTotal,
        targetMarginPct: effMargin,
        offeredVkNetEur: it.offeredVkNetEur ? it.offeredVkNetEur * it.quantity : null,
        vatRatePct: params.vatRatePct
      },
      thresholds
    );

    return {
      id: it.id,
      name: it.name,
      productId: it.productId,
      quantity: it.quantity,
      unitEkUsd: it.unitEkUsd,
      posEkUsd,
      valueSharePct: share * 100,
      allocatedFreightTotal,
      allocatedFreightUnit,
      allocatedOtherTotal,
      allocatedOtherUnit,
      unitResult,
      totalResult
    };
  });

  const totalGeraetEur = itemResults.reduce((s, r) => s + r.totalResult.geraetEur, 0);
  const totalGeraetMitPuffer = itemResults.reduce((s, r) => s + r.totalResult.geraetMitPuffer, 0);
  const totalZollEur = itemResults.reduce((s, r) => s + r.totalResult.zollEur, 0);
  const totalEinstand = itemResults.reduce((s, r) => s + r.totalResult.einstand, 0);
  const totalVkNetto = itemResults.reduce((s, r) => s + r.totalResult.vkNetto, 0);
  const totalVkBrutto = itemResults.reduce((s, r) => s + r.totalResult.vkBrutto, 0);
  const totalRohertrag = totalVkNetto - totalEinstand;
  const weightedMarginPct = totalVkNetto > 0 ? (totalRohertrag / totalVkNetto) * 100 : 0;

  return {
    items: itemResults,
    totalGoodsUsd,
    totalGeraetEur,
    totalGeraetMitPuffer,
    totalFreightEur: params.totalFreightEur,
    totalZollEur,
    totalOtherCostsEur: params.totalOtherCostsEur,
    totalEinstand,
    totalVkNetto,
    totalVkBrutto,
    totalRohertrag,
    weightedMarginPct
  };
}
