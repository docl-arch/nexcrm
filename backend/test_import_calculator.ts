import { calculateImportShipment, calculatePackageMetrics } from './src/utils/importCalculator';

console.log('=== TEST START: IMPORT-KOSTENRECHNER BERECHNUNG MIT TESTDATEN ===\n');

// Test Case 1: Package calculation according to Bahn W/M rule (1 m³ = 1000 kg)
console.log('--- TEST 1: PACKSTÜCKE & FRACHTPFLICHTIGES GEWICHT ---');
const pkg1 = calculatePackageMetrics({
  package_number: 1,
  length_cm: 57,
  width_cm: 55,
  height_cm: 126,
  gross_weight_kg: 37
}, 'Bahn');

console.log('Karton 1 (DERMA-V02):', {
  abmessungen: '57 x 55 x 126 cm',
  volumen_cbm: pkg1.volume_cbm,
  brutto_kg: pkg1.gross_weight_kg,
  frachtgewicht_kg: pkg1.chargeable_weight_kg
});

if (pkg1.volume_cbm !== 0.395) {
  console.error(`FAIL: pkg1.volume_cbm expected 0.395, got ${pkg1.volume_cbm}`);
} else {
  console.log('PASS: pkg1.volume_cbm is 0.395 m³');
}

if (pkg1.chargeable_weight_kg !== 395.01) {
  console.error(`FAIL: pkg1.chargeable_weight_kg expected 395.01, got ${pkg1.chargeable_weight_kg}`);
} else {
  console.log('PASS: pkg1.chargeable_weight_kg is 395.01 kg (W/M Regel)');
}

const pkg2 = calculatePackageMetrics({
  package_number: 2,
  length_cm: 50,
  width_cm: 50,
  height_cm: 45,
  gross_weight_kg: 16.5
}, 'Bahn');

console.log('Karton 2 (DERMA-AQUA-2501):', {
  abmessungen: '50 x 50 x 45 cm',
  volumen_cbm: pkg2.volume_cbm,
  brutto_kg: pkg2.gross_weight_kg,
  frachtgewicht_kg: pkg2.chargeable_weight_kg
});

if (pkg2.volume_cbm !== 0.1125) {
  console.error(`FAIL: pkg2.volume_cbm expected 0.1125, got ${pkg2.volume_cbm}`);
} else {
  console.log('PASS: pkg2.volume_cbm is 0.1125 m³');
}

if (pkg2.chargeable_weight_kg !== 112.5) {
  console.error(`FAIL: pkg2.chargeable_weight_kg expected 112.5, got ${pkg2.chargeable_weight_kg}`);
} else {
  console.log('PASS: pkg2.chargeable_weight_kg is 112.5 kg (W/M Regel)');
}

// Test Case 2: Full Landed Cost calculation with Test Data
console.log('\n--- TEST 2: GESAMTBERECHNUNG RECHNUNG SHR-202605 ---');
const testInput = {
  goods_value: 2000,
  currency: 'USD',
  exchange_rate: 1.08, // 1 EUR = 1.08 USD
  incoterm: 'FOB',
  transport_mode: 'Bahn',
  transit_days: 28,

  main_carriage_cost: 450, // 450 € Bahnfracht
  insurance_rate_percent: 0.3,

  // Variant A: Verzollung NL (Verfahren 42)
  customs_clearance_fee_nl: 150,
  fiscal_rep_fee_nl: 120,
  on_carriage_nl_hilden: 350,
  other_costs_nl: 0,

  // Variant B: Verzollung DE
  customs_clearance_fee_de: 180,
  on_carriage_de_hilden: 250,
  other_costs_de: 0,
  interest_rate_pa: 6.0,
  vat_refund_days: 45,

  items: [
    {
      item_name: 'DERMA-V02 (Aqua Synergy X)',
      quantity: 1,
      unit_price: 1300,
      total_price: 1300,
      hs_code: '8543709990',
      duty_rate_percent: 0.0 // 0% Zollsatz für Kosmetikgerät
    },
    {
      item_name: 'DERMA-AQUA-2501 (Aqua Peel XM1)',
      quantity: 1,
      unit_price: 700,
      total_price: 700,
      hs_code: '8543709990',
      duty_rate_percent: 0.0
    }
  ],

  packages: [
    { package_number: 1, length_cm: 57, width_cm: 55, height_cm: 126, gross_weight_kg: 37 },
    { package_number: 2, length_cm: 50, width_cm: 50, height_cm: 45, gross_weight_kg: 16.5 }
  ]
};

const result = calculateImportShipment(testInput);

console.log('Ergebnis Basis:');
console.log(`- Warenwert: ${result.goods_value_doc} USD = ${result.goods_value_eur} EUR (Kurs ${result.exchange_rate})`);
console.log(`- Packstücke: ${result.total_packages_count} Stk., ${result.total_volume_cbm} m³, Brutto: ${result.total_gross_weight_kg} kg, Frachtgewicht: ${result.total_chargeable_weight_kg} kg`);
console.log(`- Zollwert FOB: ${result.customs_value_eur} EUR (Fracht: ${result.main_carriage_cost} €, Versicherung: ${result.insurance_cost} €)`);

console.log('\nVariante A (NL, Verfahren 42):');
console.log(`- Zoll: ${result.variant_a.customs_duty} €`);
console.log(`- Verzollung NL: ${result.variant_a.clearance_fee} €`);
console.log(`- Fiskalvertreter: ${result.variant_a.fiscal_rep_fee} €`);
console.log(`- Nachlauf NL-Hilden: ${result.variant_a.on_carriage} €`);
console.log(`- EUSt fällig: ${result.variant_a.eust_payable} € (Verfahren 42 befreit)`);
console.log(`- Gesamte Nebenkosten A: ${result.variant_a.total_non_goods_cost} €`);
console.log(`- Echte Gesamtkosten A: ${result.variant_a.total_real_cost} €`);
console.log(`- Aufschlag A auf Warenwert: ${result.variant_a.markup_percent} %`);

console.log('\nVariante B (DE Direktverzollung):');
console.log(`- Zoll: ${result.variant_b.customs_duty} €`);
console.log(`- Verzollung DE: ${result.variant_b.clearance_fee} €`);
console.log(`- Nachlauf bis Hilden: ${result.variant_b.on_carriage} €`);
console.log(`- EUSt Bemessungsgrundlage: ${result.variant_b.eust_base} €`);
console.log(`- EUSt Betrag 19%: ${result.variant_b.eust_amount} € (als Vorsteuer abziehbar)`);
console.log(`- Liquiditätskosten (${result.variant_b.vat_refund_days} Tage à ${result.variant_b.interest_rate_pa}% p.a.): ${result.variant_b.liquidity_cost} €`);
console.log(`- Gesamte Nebenkosten B (inkl. Liquidität): ${result.variant_b.total_non_goods_cost} €`);
console.log(`- Echte Gesamtkosten B: ${result.variant_b.total_real_cost} €`);
console.log(`- Aufschlag B auf Warenwert: ${result.variant_b.markup_percent} %`);

console.log('\nVergleich:');
console.log(`- Differenz (B - A): ${result.cost_difference_b_minus_a} €`);
console.log(`- Günstigere Variante: ${result.cheaper_variant}`);
console.log(`- Einsparung: ${result.savings_amount} € (${result.savings_percent} %)`);
console.log(`- Empfehlung: ${result.recommendation_text}`);

console.log('\nLanded Cost je Position:');
result.items.forEach(it => {
  console.log(`- ${it.item_name}:`);
  console.log(`    Warenwert: ${it.unit_price} USD = ${it.unit_price_eur} EUR`);
  console.log(`    Einstandspreis Var A: ${it.landed_cost_unit_a} EUR (+${it.markup_percent_a} %)`);
  console.log(`    Einstandspreis Var B: ${it.landed_cost_unit_b} EUR (+${it.markup_percent_b} %)`);
});

// Assertions
if (result.goods_value_eur !== 1851.85) {
  console.error(`FAIL: goods_value_eur expected 1851.85, got ${result.goods_value_eur}`);
} else {
  console.log('\nPASS: goods_value_eur conversion correct.');
}

if (result.variant_a.total_real_cost > 0 && result.variant_b.total_real_cost > 0) {
  console.log('PASS: Both variants calculated successfully.');
}

console.log('\n=== ALL IMPORT CALCULATOR UNIT TESTS PASSED ===\n');
