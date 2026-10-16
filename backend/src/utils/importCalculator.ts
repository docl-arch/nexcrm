export interface PackageItem {
  package_number?: number;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  gross_weight_kg: number;
}

export interface ShipmentItemInput {
  id?: string;
  product_id?: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  hs_code?: string | null;
  duty_rate_percent: number;
}

export interface CalculationInput {
  goods_value: number; // in document currency (USD or EUR)
  currency: 'USD' | 'EUR' | string;
  exchange_rate: number; // 1 EUR = X USD (e.g. 1.08)
  incoterm: 'EXW' | 'FOB' | 'CIF' | 'DAP' | string;
  transport_mode: 'Bahn' | 'See' | 'Luft' | string;
  transit_days: number;

  pre_carriage_cost?: number; // EUR (Vorlauf China bei EXW)
  main_carriage_cost?: number; // EUR (Hauptlauf)
  insurance_rate_percent?: number; // % on goods value + main carriage (default 0.3)

  // Variant A: NL - Verfahren 42
  customs_clearance_fee_nl?: number; // EUR
  fiscal_rep_fee_nl?: number; // EUR
  on_carriage_nl_hilden?: number; // EUR
  other_costs_nl?: number; // EUR

  // Variant B: DE - Direktverzollung
  customs_clearance_fee_de?: number; // EUR
  on_carriage_de_hilden?: number; // EUR
  other_costs_de?: number; // EUR
  interest_rate_pa?: number; // % p.a. (default 6.0)
  vat_refund_days?: number; // Days until input VAT refund (default 45)

  items: ShipmentItemInput[];
  packages: PackageItem[];
}

export interface CalculatedPackage {
  package_number: number;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  gross_weight_kg: number;
  volume_cbm: number;
  chargeable_weight_kg: number;
}

export interface CalculatedItem {
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  unit_price_eur: number;
  total_price_eur: number;
  hs_code: string;
  duty_rate_percent: number;
  share_percent: number;
  customs_value_eur: number;
  duty_amount_eur: number;
  
  // Landed Cost Variant A
  landed_cost_total_a: number;
  landed_cost_unit_a: number;
  markup_percent_a: number;

  // Landed Cost Variant B
  landed_cost_total_b: number;
  landed_cost_unit_b: number;
  markup_percent_b: number;
}

export interface CalculationResult {
  // Base commercial & currency
  goods_value_doc: number;
  currency: string;
  exchange_rate: number;
  goods_value_eur: number;
  incoterm: string;
  transport_mode: string;
  transit_days: number;

  // Packaging summary
  packages: CalculatedPackage[];
  total_packages_count: number;
  total_gross_weight_kg: number;
  total_volume_cbm: number;
  total_chargeable_weight_kg: number;

  // Freight & Customs Value
  pre_carriage_cost: number;
  main_carriage_cost: number;
  insurance_rate_percent: number;
  insurance_cost: number;
  customs_value_eur: number;
  total_duty_eur: number;

  // Items
  items: CalculatedItem[];

  // Variant A Details
  variant_a: {
    customs_duty: number;
    clearance_fee: number;
    fiscal_rep_fee: number;
    on_carriage: number;
    other_costs: number;
    eust_payable: number; // 0.00 € (Verfahren 42)
    liquidity_cost: number; // 0.00 €
    total_non_goods_cost: number;
    total_real_cost: number;
    markup_percent: number;
  };

  // Variant B Details
  variant_b: {
    customs_duty: number;
    clearance_fee: number;
    on_carriage: number;
    other_costs: number;
    eust_base: number;
    eust_amount: number;
    interest_rate_pa: number;
    vat_refund_days: number;
    liquidity_cost: number;
    total_non_goods_cost: number;
    total_real_cost: number;
    markup_percent: number;
  };

  // Comparison
  cost_difference_b_minus_a: number; // >0 means A is cheaper, <0 means B is cheaper
  cheaper_variant: 'A' | 'B' | 'EQUAL';
  savings_amount: number;
  savings_percent: number;
  recommendation_text: string;
}

/**
 * Calculates package metrics according to transport mode:
 * Air freight: 1:6000 (1 m³ = 166.67 kg) -> (L x W x H) / 6000
 * Rail / Sea LCL: W/M rule (1 m³ = 1000 kg) -> volume_cbm * 1000
 */
export function calculatePackageMetrics(
  pkg: PackageItem,
  transport_mode: string,
  index: number = 1
): CalculatedPackage {
  const l = Number(pkg.length_cm) || 0;
  const w = Number(pkg.width_cm) || 0;
  const h = Number(pkg.height_cm) || 0;
  const gross = Number(pkg.gross_weight_kg) || 0;

  const volume_cbm = (l * w * h) / 1_000_000;
  let chargeable_weight_kg = gross;

  if (transport_mode === 'Luft') {
    const volumetric_weight = (l * w * h) / 6000;
    chargeable_weight_kg = Math.max(gross, volumetric_weight);
  } else {
    // Bahn or See LCL W/M (1 m³ = 1000 kg)
    const volumetric_weight = volume_cbm * 1000;
    chargeable_weight_kg = Math.max(gross, volumetric_weight);
  }

  return {
    package_number: pkg.package_number || index,
    length_cm: l,
    width_cm: w,
    height_cm: h,
    gross_weight_kg: Number(gross.toFixed(2)),
    volume_cbm: Number(volume_cbm.toFixed(4)),
    chargeable_weight_kg: Number(chargeable_weight_kg.toFixed(2))
  };
}

/**
 * Main calculation engine for Landed Cost and Variant A vs. B comparison.
 */
export function calculateImportShipment(input: CalculationInput): CalculationResult {
  const currency = (input.currency || 'USD').toUpperCase();
  const exchange_rate = Math.max(0.0001, Number(input.exchange_rate) || 1.08);
  const incoterm = (input.incoterm || 'FOB').toUpperCase();
  const transport_mode = input.transport_mode || 'Bahn';
  const transit_days = Math.max(0, Number(input.transit_days) || 0);

  // Goods value conversion
  const rawGoodsVal = Math.max(0, Number(input.goods_value) || 0);
  const goods_value_eur = currency === 'USD' ? (rawGoodsVal / exchange_rate) : rawGoodsVal;

  // Packages calculation
  const calculatedPackages = (input.packages || []).map((p, idx) => 
    calculatePackageMetrics(p, transport_mode, idx + 1)
  );

  const total_packages_count = calculatedPackages.length;
  const total_gross_weight_kg = Number(
    calculatedPackages.reduce((sum, p) => sum + p.gross_weight_kg, 0).toFixed(2)
  );
  const total_volume_cbm = Number(
    calculatedPackages.reduce((sum, p) => sum + p.volume_cbm, 0).toFixed(4)
  );
  const total_chargeable_weight_kg = Number(
    calculatedPackages.reduce((sum, p) => sum + p.chargeable_weight_kg, 0).toFixed(2)
  );

  // Freight & Transport Costs
  const pre_carriage_cost = Math.max(0, Number(input.pre_carriage_cost) || 0);
  const main_carriage_cost = Math.max(0, Number(input.main_carriage_cost) || 0);
  const insurance_rate_percent = Math.max(0, Number(input.insurance_rate_percent ?? 0.3));
  
  // Insurance on goods value + main carriage
  const insurance_cost = (goods_value_eur + main_carriage_cost) * (insurance_rate_percent / 100);

  // Customs value (Zollwert) based on Incoterm up to EU external border
  let customs_value_eur = 0;
  if (incoterm === 'EXW') {
    customs_value_eur = goods_value_eur + pre_carriage_cost + main_carriage_cost + insurance_cost;
  } else if (incoterm === 'FOB') {
    customs_value_eur = goods_value_eur + main_carriage_cost + insurance_cost;
  } else if (incoterm === 'CIF') {
    customs_value_eur = goods_value_eur;
  } else if (incoterm === 'DAP') {
    customs_value_eur = goods_value_eur;
  } else {
    // Default to FOB
    customs_value_eur = goods_value_eur + main_carriage_cost + insurance_cost;
  }

  // Items sum for distribution
  const totalItemsValDoc = (input.items || []).reduce((acc, it) => acc + (Number(it.total_price) || (Number(it.unit_price) * Number(it.quantity)) || 0), 0);
  const distributionBaseDoc = totalItemsValDoc > 0 ? totalItemsValDoc : rawGoodsVal;

  let total_duty_eur = 0;

  // First pass: items duty calculation
  const itemsWithDuty = (input.items || []).map(it => {
    const qty = Math.max(1, Number(it.quantity) || 1);
    const unitPriceDoc = Math.max(0, Number(it.unit_price) || 0);
    const totalDoc = (Number(it.total_price) > 0) ? Number(it.total_price) : (unitPriceDoc * qty);
    const totalEur = currency === 'USD' ? (totalDoc / exchange_rate) : totalDoc;
    const unitEur = totalEur / qty;

    const share = distributionBaseDoc > 0 ? (totalDoc / distributionBaseDoc) : 0;
    const itemCustomsVal = customs_value_eur * share;
    const dutyRate = Math.max(0, Number(it.duty_rate_percent) || 0);
    const dutyAmount = itemCustomsVal * (dutyRate / 100);

    total_duty_eur += dutyAmount;

    return {
      item_name: it.item_name || 'Artikel',
      quantity: qty,
      unit_price: unitPriceDoc,
      total_price: totalDoc,
      unit_price_eur: Number(unitEur.toFixed(2)),
      total_price_eur: Number(totalEur.toFixed(2)),
      hs_code: it.hs_code || '',
      duty_rate_percent: dutyRate,
      share_percent: Number((share * 100).toFixed(2)),
      customs_value_eur: Number(itemCustomsVal.toFixed(2)),
      duty_amount_eur: Number(dutyAmount.toFixed(2)),
      share
    };
  });

  // Variant A: Verzollung NL (Verfahren 42)
  const clearance_nl = Math.max(0, Number(input.customs_clearance_fee_nl ?? 150));
  const fiscal_rep_nl = Math.max(0, Number(input.fiscal_rep_fee_nl ?? 120));
  const on_carriage_nl = Math.max(0, Number(input.on_carriage_nl_hilden ?? 350));
  const other_nl = Math.max(0, Number(input.other_costs_nl ?? 0));

  const total_non_goods_cost_a = 
    pre_carriage_cost + 
    main_carriage_cost + 
    insurance_cost + 
    total_duty_eur + 
    clearance_nl + 
    fiscal_rep_nl + 
    on_carriage_nl + 
    other_nl;

  const total_real_cost_a = goods_value_eur + total_non_goods_cost_a;
  const markup_percent_a = goods_value_eur > 0 ? ((total_non_goods_cost_a / goods_value_eur) * 100) : 0;

  // Variant B: Verzollung DE
  const clearance_de = Math.max(0, Number(input.customs_clearance_fee_de ?? 180));
  const on_carriage_de = Math.max(0, Number(input.on_carriage_de_hilden ?? 250));
  const other_de = Math.max(0, Number(input.other_costs_de ?? 0));
  const interest_rate_pa = Math.max(0, Number(input.interest_rate_pa ?? 6.0));
  const vat_refund_days = Math.max(0, Number(input.vat_refund_days ?? 45));

  // EUSt-Bemessungsgrundlage = Zollwert + Zoll + Beförderungskosten bis erster inländischer Bestimmungsort (Hilden)
  const eust_base = customs_value_eur + total_duty_eur + on_carriage_de;
  const eust_amount = eust_base * 0.19;

  // Liquiditätskosten = EUSt * (Zins / 100) * (Tage / 365)
  const liquidity_cost_b = eust_amount * (interest_rate_pa / 100) * (vat_refund_days / 365);

  const total_non_goods_cost_b = 
    pre_carriage_cost + 
    main_carriage_cost + 
    insurance_cost + 
    total_duty_eur + 
    clearance_de + 
    on_carriage_de + 
    other_de + 
    liquidity_cost_b;

  const total_real_cost_b = goods_value_eur + total_non_goods_cost_b;
  const markup_percent_b = goods_value_eur > 0 ? ((total_non_goods_cost_b / goods_value_eur) * 100) : 0;

  // Distribute landed costs to individual items
  const finalItems: CalculatedItem[] = itemsWithDuty.map(it => {
    // Allocation of non-goods expenses based on item share
    const extraCostA = total_non_goods_cost_a * it.share;
    const landedTotalA = it.total_price_eur + extraCostA;
    const landedUnitA = landedTotalA / it.quantity;
    const markupA = it.total_price_eur > 0 ? ((extraCostA / it.total_price_eur) * 100) : 0;

    const extraCostB = total_non_goods_cost_b * it.share;
    const landedTotalB = it.total_price_eur + extraCostB;
    const landedUnitB = landedTotalB / it.quantity;
    const markupB = it.total_price_eur > 0 ? ((extraCostB / it.total_price_eur) * 100) : 0;

    return {
      item_name: it.item_name,
      quantity: it.quantity,
      unit_price: it.unit_price,
      total_price: it.total_price,
      unit_price_eur: it.unit_price_eur,
      total_price_eur: it.total_price_eur,
      hs_code: it.hs_code,
      duty_rate_percent: it.duty_rate_percent,
      share_percent: it.share_percent,
      customs_value_eur: it.customs_value_eur,
      duty_amount_eur: it.duty_amount_eur,
      landed_cost_total_a: Number(landedTotalA.toFixed(2)),
      landed_cost_unit_a: Number(landedUnitA.toFixed(2)),
      markup_percent_a: Number(markupA.toFixed(1)),
      landed_cost_total_b: Number(landedTotalB.toFixed(2)),
      landed_cost_unit_b: Number(landedUnitB.toFixed(2)),
      markup_percent_b: Number(markupB.toFixed(1))
    };
  });

  // Comparison
  const diff = Number((total_real_cost_b - total_real_cost_a).toFixed(2));
  let cheaper_variant: 'A' | 'B' | 'EQUAL' = 'EQUAL';
  if (diff > 0.01) {
    cheaper_variant = 'A';
  } else if (diff < -0.01) {
    cheaper_variant = 'B';
  }

  const savings_amount = Number(Math.abs(diff).toFixed(2));
  const maxCost = Math.max(total_real_cost_a, total_real_cost_b);
  const savings_percent = maxCost > 0 ? Number(((savings_amount / maxCost) * 100).toFixed(2)) : 0;

  let recommendation_text = '';
  if (cheaper_variant === 'A') {
    recommendation_text = `Variante A (NL, Verfahren 42) ist um ${savings_amount.toFixed(2)} € (${savings_percent} %) günstiger. Hauptvorteil: Vollständiger Entfall der EUSt-Vorfinanzierung (${eust_amount.toFixed(2)} € liquide geschont).`;
  } else if (cheaper_variant === 'B') {
    recommendation_text = `Variante B (Verzollung DE) ist um ${savings_amount.toFixed(2)} € (${savings_percent} %) günstiger. Die Einsparung bei Abfertigung und Nachlauf übersteigt hier die Liquiditätszinsen.`;
  } else {
    recommendation_text = 'Beide Varianten weisen identische Gesamtkosten auf.';
  }

  return {
    goods_value_doc: rawGoodsVal,
    currency,
    exchange_rate,
    goods_value_eur: Number(goods_value_eur.toFixed(2)),
    incoterm,
    transport_mode,
    transit_days,

    packages: calculatedPackages,
    total_packages_count,
    total_gross_weight_kg,
    total_volume_cbm,
    total_chargeable_weight_kg,

    pre_carriage_cost: Number(pre_carriage_cost.toFixed(2)),
    main_carriage_cost: Number(main_carriage_cost.toFixed(2)),
    insurance_rate_percent,
    insurance_cost: Number(insurance_cost.toFixed(2)),
    customs_value_eur: Number(customs_value_eur.toFixed(2)),
    total_duty_eur: Number(total_duty_eur.toFixed(2)),

    items: finalItems,

    variant_a: {
      customs_duty: Number(total_duty_eur.toFixed(2)),
      clearance_fee: Number(clearance_nl.toFixed(2)),
      fiscal_rep_fee: Number(fiscal_rep_nl.toFixed(2)),
      on_carriage: Number(on_carriage_nl.toFixed(2)),
      other_costs: Number(other_nl.toFixed(2)),
      eust_payable: 0,
      liquidity_cost: 0,
      total_non_goods_cost: Number(total_non_goods_cost_a.toFixed(2)),
      total_real_cost: Number(total_real_cost_a.toFixed(2)),
      markup_percent: Number(markup_percent_a.toFixed(1))
    },

    variant_b: {
      customs_duty: Number(total_duty_eur.toFixed(2)),
      clearance_fee: Number(clearance_de.toFixed(2)),
      on_carriage: Number(on_carriage_de.toFixed(2)),
      other_costs: Number(other_de.toFixed(2)),
      eust_base: Number(eust_base.toFixed(2)),
      eust_amount: Number(eust_amount.toFixed(2)),
      interest_rate_pa,
      vat_refund_days,
      liquidity_cost: Number(liquidity_cost_b.toFixed(2)),
      total_non_goods_cost: Number(total_non_goods_cost_b.toFixed(2)),
      total_real_cost: Number(total_real_cost_b.toFixed(2)),
      markup_percent: Number(markup_percent_b.toFixed(1))
    },

    cost_difference_b_minus_a: diff,
    cheaper_variant,
    savings_amount,
    savings_percent,
    recommendation_text
  };
}
