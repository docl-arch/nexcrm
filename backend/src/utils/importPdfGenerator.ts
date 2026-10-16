import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { CalculationResult } from './importCalculator';

export interface ImportPdfData {
  shipment: {
    reference_number: string;
    shipment_date: string;
    status: string;
    supplier_name?: string | null;
    carrier_name?: string | null;
    incoterm: string;
    port_of_loading?: string | null;
    transport_mode: string;
    transit_days: number;
    notes?: string | null;
  };
  calc: CalculationResult;
}

export async function generateImportPdf(data: ImportPdfData, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 35, bottom: 35, left: 35, right: 35 },
      info: {
        Title: `Import-Kalkulation ${data.shipment.reference_number}`,
        Author: 'DOC LASER GmbH - Beschaffung & Logistik',
        Subject: `Landed Cost Vergleich A/B für ${data.shipment.reference_number}`
      }
    });

    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    const primaryColor = '#0f172a';
    const accentColor = '#2563eb';
    const greenColor = '#10b981';
    const grayText = '#64748b';
    const cardBg = '#f8fafc';
    const borderColor = '#e2e8f0';

    // Header bar
    doc.rect(35, 35, 525, 45).fill('#0f172a');
    doc.fillColor('#ffffff').fontSize(16).font('Helvetica-Bold')
       .text('DOC LASER GmbH | Import-Kostenrechner', 45, 43);
    doc.fontSize(9).font('Helvetica')
       .fillColor('#94a3b8')
       .text(`Landed Cost Vergleich & Zollanalyse • Ref: ${data.shipment.reference_number} • Datum: ${data.shipment.shipment_date}`, 45, 62);

    let y = 90;

    // Overview Metadata Box
    doc.rect(35, y, 525, 75).fillAndStroke(cardBg, borderColor);
    doc.fillColor(primaryColor).fontSize(10).font('Helvetica-Bold').text('SENDUNGSDETAILS & LOGISTIKPARAMETERN', 45, y + 8);

    doc.fontSize(8.5).font('Helvetica').fillColor(primaryColor);
    
    // Column 1
    doc.text(`Lieferant: ${data.shipment.supplier_name || '—'}`, 45, y + 25);
    doc.text(`Spedition: ${data.shipment.carrier_name || '—'}`, 45, y + 40);
    doc.text(`Abgangsort: ${data.shipment.port_of_loading || 'China'}`, 45, y + 55);

    // Column 2
    doc.text(`Incoterm: ${data.shipment.incoterm}`, 220, y + 25);
    doc.text(`Transportart: ${data.shipment.transport_mode}`, 220, y + 40);
    doc.text(`Laufzeit: ${data.shipment.transit_days} Tage`, 220, y + 55);

    // Column 3
    doc.text(`Warenwert: ${data.calc.goods_value_doc.toLocaleString('de-DE')} ${data.calc.currency} (${data.calc.goods_value_eur.toLocaleString('de-DE')} €)`, 380, y + 25);
    doc.text(`Packstücke: ${data.calc.total_packages_count} Stk. • ${data.calc.total_volume_cbm} m³`, 380, y + 40);
    doc.text(`Gewicht: Brutto ${data.calc.total_gross_weight_kg} kg | Fracht ${data.calc.total_chargeable_weight_kg} kg`, 380, y + 55);

    y += 85;

    // Recommendation Banner / Ampel
    const isVarA = data.calc.cheaper_variant === 'A';
    const bannerBg = isVarA ? '#ecfdf5' : '#f0fdf4';
    const bannerBorder = isVarA ? '#a7f3d0' : '#bbf7d0';
    const bannerTextCol = '#065f46';

    doc.rect(35, y, 525, 40).fillAndStroke(bannerBg, bannerBorder);
    doc.fillColor(bannerTextCol).fontSize(10).font('Helvetica-Bold')
       .text(`EMPFEHLUNG: ${isVarA ? 'Variante A (NL, Verfahren 42)' : 'Variante B (Verzollung DE)'} ist die wirtschaftlichere Option`, 45, y + 9);
    doc.fontSize(8.5).font('Helvetica')
       .text(`Ersparnis: ${data.calc.savings_amount.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € (${data.calc.savings_percent} %) • ${data.calc.recommendation_text}`, 45, y + 23, { width: 505 });

    y += 50;

    // Comparison Table Header
    doc.fillColor(primaryColor).fontSize(11).font('Helvetica-Bold')
       .text('Detaillierter Kostenvergleich (Landed Cost)', 35, y);
    y += 18;

    // Table Columns: Cost Item | Variant A (NL Verfahren 42) | Variant B (DE Direkt)
    doc.rect(35, y, 525, 20).fill('#e2e8f0');
    doc.fillColor(primaryColor).fontSize(8.5).font('Helvetica-Bold');
    doc.text('Kostenposition', 45, y + 5);
    doc.text('Variante A: NL (Verf. 42)', 260, y + 5);
    doc.text('Variante B: DE (Einfuhr)', 410, y + 5);
    y += 22;

    const rows = [
      { label: 'Warenwert (in EUR umgerechnet)', a: `${data.calc.goods_value_eur.toFixed(2)} €`, b: `${data.calc.goods_value_eur.toFixed(2)} €` },
      { label: 'Vorlauf China (bei EXW)', a: `${data.calc.pre_carriage_cost.toFixed(2)} €`, b: `${data.calc.pre_carriage_cost.toFixed(2)} €` },
      { label: 'Hauptlauf (Frachtkosten Bahn/See/Luft)', a: `${data.calc.main_carriage_cost.toFixed(2)} €`, b: `${data.calc.main_carriage_cost.toFixed(2)} €` },
      { label: `Transportversicherung (${data.calc.insurance_rate_percent}%)`, a: `${data.calc.insurance_cost.toFixed(2)} €`, b: `${data.calc.insurance_cost.toFixed(2)} €` },
      { label: `Zollbetrag EU (Zollwert: ${data.calc.customs_value_eur.toFixed(2)} €)`, a: `${data.calc.variant_a.customs_duty.toFixed(2)} €`, b: `${data.calc.variant_b.customs_duty.toFixed(2)} €` },
      { label: 'Zollabfertigungsgebühr', a: `${data.calc.variant_a.clearance_fee.toFixed(2)} € (NL)`, b: `${data.calc.variant_b.clearance_fee.toFixed(2)} € (DE)` },
      { label: 'Fiskalvertretung NL (Verfahren 42)', a: `${data.calc.variant_a.fiscal_rep_fee.toFixed(2)} €`, b: '— (entfällt)' },
      { label: 'Nachlauf Lkw nach Hilden', a: `${data.calc.variant_a.on_carriage.toFixed(2)} € (ab NL)`, b: `${data.calc.variant_b.on_carriage.toFixed(2)} € (Inland)` },
      { label: 'Sonstige Abwicklungsgebühren', a: `${data.calc.variant_a.other_costs.toFixed(2)} €`, b: `${data.calc.variant_b.other_costs.toFixed(2)} €` },
      { label: 'Einfuhrumsatzsteuer (EUSt 19%)', a: '0,00 € (steuerfrei innergem.)', b: `${data.calc.variant_b.eust_amount.toFixed(2)} € (abziehbar)` },
      { label: `Liquiditätskosten EUSt (${data.calc.variant_b.vat_refund_days} Tage / ${data.calc.variant_b.interest_rate_pa}% p.a.)`, a: '0,00 €', b: `${data.calc.variant_b.liquidity_cost.toFixed(2)} €` },
    ];

    rows.forEach((r, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      doc.rect(35, y, 525, 17).fill(bg);
      doc.fillColor(primaryColor).fontSize(8).font('Helvetica');
      doc.text(r.label, 45, y + 4);
      doc.text(r.a, 260, y + 4);
      doc.text(r.b, 410, y + 4);
      y += 17;
    });

    // Total Row
    doc.rect(35, y, 525, 24).fill('#0f172a');
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    doc.text('ECHTE GESAMT-LANDED-COSTS:', 45, y + 7);
    doc.text(`${data.calc.variant_a.total_real_cost.toFixed(2)} € (+${data.calc.variant_a.markup_percent}%)`, 260, y + 7);
    doc.text(`${data.calc.variant_b.total_real_cost.toFixed(2)} € (+${data.calc.variant_b.markup_percent}%)`, 410, y + 7);
    y += 32;

    // Items Section
    doc.fillColor(primaryColor).fontSize(11).font('Helvetica-Bold')
       .text('Positionen & Einstandspreise pro Gerät', 35, y);
    y += 18;

    doc.rect(35, y, 525, 18).fill('#e2e8f0');
    doc.fillColor(primaryColor).fontSize(8).font('Helvetica-Bold');
    doc.text('Artikel / Modell', 45, y + 4);
    doc.text('Menge', 190, y + 4);
    doc.text('HS-Code / Zoll', 230, y + 4);
    doc.text('Warenwert (EUR)', 310, y + 4);
    doc.text('Einstandspreis A', 390, y + 4);
    doc.text('Einstandspreis B', 465, y + 4);
    y += 20;

    data.calc.items.forEach((it, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      doc.rect(35, y, 525, 18).fill(bg);
      doc.fillColor(primaryColor).fontSize(8).font('Helvetica');
      doc.text(it.item_name, 45, y + 4, { width: 140, lineBreak: false });
      doc.text(`${it.quantity} Stk.`, 190, y + 4);
      doc.text(`${it.hs_code || '—'} (${it.duty_rate_percent}%)`, 230, y + 4);
      doc.text(`${it.total_price_eur.toFixed(2)} €`, 310, y + 4);
      doc.font('Helvetica-Bold').text(`${it.landed_cost_unit_a.toFixed(2)} €`, 390, y + 4);
      doc.text(`${it.landed_cost_unit_b.toFixed(2)} €`, 465, y + 4);
      y += 18;
    });

    y += 20;

    // Disclaimer Box
    doc.rect(35, y, 525, 38).fillAndStroke('#fffbeb', '#fef3c7');
    doc.fillColor('#92400e').fontSize(7.5).font('Helvetica-Bold')
       .text('HINWEIS & RECHTLICHE BEDINGUNGEN', 45, y + 6);
    doc.font('Helvetica').fontSize(7.5)
       .text('Kalkulationshilfe, ersetzt keine Steuerberatung. Verfahren 42 nur bei direkter Weiterlieferung in einen anderen EU-Mitgliedstaat und gültigen USt-IdNr./EORI. Die tatsächlichen Frachtsätze, Zölle und Nebenkosten richten sich nach den finalen Speditions- und Zollbescheiden.', 45, y + 17, { width: 505 });

    doc.end();
    stream.on('finish', () => resolve(outputPath));
    stream.on('error', reject);
  });
}
