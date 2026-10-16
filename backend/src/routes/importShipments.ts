import { Router } from 'express';
import { prisma } from '../index';
import { calculateImportShipment, CalculationInput } from '../utils/importCalculator';
import { generateImportPdf } from '../utils/importPdfGenerator';
import path from 'path';
import fs from 'fs';

const router = Router();

// Helper to convert DB record to calculation input
function shipmentToCalcInput(shipment: any): CalculationInput {
  return {
    goods_value: shipment.goods_value,
    currency: shipment.currency || 'USD',
    exchange_rate: shipment.exchange_rate || 1.08,
    incoterm: shipment.incoterm || 'FOB',
    transport_mode: shipment.transport_mode || 'Bahn',
    transit_days: shipment.transit_days || 28,

    pre_carriage_cost: shipment.pre_carriage_cost || 0,
    main_carriage_cost: shipment.main_carriage_cost || 0,
    insurance_rate_percent: shipment.insurance_rate_percent ?? 0.3,

    customs_clearance_fee_nl: shipment.customs_clearance_fee_nl ?? 150,
    fiscal_rep_fee_nl: shipment.fiscal_rep_fee_nl ?? 120,
    on_carriage_nl_hilden: shipment.on_carriage_nl_hilden ?? 350,
    other_costs_nl: shipment.other_costs_nl ?? 0,

    customs_clearance_fee_de: shipment.customs_clearance_fee_de ?? 180,
    on_carriage_de_hilden: shipment.on_carriage_de_hilden ?? 250,
    other_costs_de: shipment.other_costs_de ?? 0,
    interest_rate_pa: shipment.interest_rate_pa ?? 6.0,
    vat_refund_days: shipment.vat_refund_days ?? 45,

    items: (shipment.items || []).map((it: any) => ({
      id: it.id,
      product_id: it.product_id,
      item_name: it.item_name,
      quantity: it.quantity,
      unit_price: it.unit_price,
      total_price: it.total_price,
      hs_code: it.hs_code,
      duty_rate_percent: it.duty_rate_percent
    })),

    packages: (shipment.packages || []).map((p: any) => ({
      package_number: p.package_number,
      length_cm: p.length_cm,
      width_cm: p.width_cm,
      height_cm: p.height_cm,
      gross_weight_kg: p.gross_weight_kg
    }))
  };
}

// 1. Dashboard / Summary Statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const shipments = await prisma.importShipment.findMany({
      include: {
        manufacturer: true,
        items: true,
        packages: true
      }
    });

    const openShipments = shipments.filter(s => s.status.toLowerCase() !== 'geliefert');

    // Monthly Landed Cost aggregation
    const monthlyMap: Record<string, { count: number; totalCost: number }> = {};
    // Supplier and carrier markup stats
    const supplierStats: Record<string, { totalMarkup: number; count: number }> = {};
    const carrierStats: Record<string, { totalMarkup: number; count: number }> = {};

    shipments.forEach(s => {
      const calc = calculateImportShipment(shipmentToCalcInput(s));
      const chosenCost = s.selected_variant === 'B' ? calc.variant_b.total_real_cost : calc.variant_a.total_real_cost;
      const chosenMarkup = s.selected_variant === 'B' ? calc.variant_b.markup_percent : calc.variant_a.markup_percent;

      // Month key: YYYY-MM
      const date = new Date(s.shipment_date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { count: 0, totalCost: 0 };
      }
      monthlyMap[monthKey].count += 1;
      monthlyMap[monthKey].totalCost += chosenCost;

      // Supplier
      const supplierName = s.manufacturer?.name || 'Unbekannt';
      if (!supplierStats[supplierName]) {
        supplierStats[supplierName] = { totalMarkup: 0, count: 0 };
      }
      supplierStats[supplierName].totalMarkup += chosenMarkup;
      supplierStats[supplierName].count += 1;

      // Carrier
      const carrierName = s.carrier_name || 'Keine Spedition';
      if (!carrierStats[carrierName]) {
        carrierStats[carrierName] = { totalMarkup: 0, count: 0 };
      }
      carrierStats[carrierName].totalMarkup += chosenMarkup;
      carrierStats[carrierName].count += 1;
    });

    const monthlySummary = Object.keys(monthlyMap).sort().map(m => ({
      month: m,
      count: monthlyMap[m].count,
      total_cost: Number(monthlyMap[m].totalCost.toFixed(2))
    }));

    const avgMarkupBySupplier = Object.keys(supplierStats).map(name => ({
      supplier: name,
      avg_markup_percent: Number((supplierStats[name].totalMarkup / supplierStats[name].count).toFixed(1)),
      shipments_count: supplierStats[name].count
    }));

    const avgMarkupByCarrier = Object.keys(carrierStats).map(name => ({
      carrier: name,
      avg_markup_percent: Number((carrierStats[name].totalMarkup / carrierStats[name].count).toFixed(1)),
      shipments_count: carrierStats[name].count
    }));

    res.json({
      total_shipments: shipments.length,
      open_shipments_count: openShipments.length,
      monthly_summary: monthlySummary,
      avg_markup_by_supplier: avgMarkupBySupplier,
      avg_markup_by_carrier: avgMarkupByCarrier
    });
  } catch (error) {
    console.error('Error fetching import statistics:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Statistiken' });
  }
});

// 2. List all shipments with search and filters
router.get('/', async (req, res) => {
  try {
    const { q, status, transport_mode, manufacturer_id } = req.query;

    const where: any = {};

    if (status && typeof status === 'string' && status !== 'all') {
      where.status = status;
    }
    if (transport_mode && typeof transport_mode === 'string' && transport_mode !== 'all') {
      where.transport_mode = transport_mode;
    }
    if (manufacturer_id && typeof manufacturer_id === 'string' && manufacturer_id !== 'all') {
      where.manufacturer_id = manufacturer_id;
    }

    if (q && typeof q === 'string' && q.trim()) {
      const search = q.trim();
      where.OR = [
        { reference_number: { contains: search } },
        { carrier_name: { contains: search } },
        { port_of_loading: { contains: search } },
        { notes: { contains: search } },
        { manufacturer: { name: { contains: search } } }
      ];
    }

    const shipments = await prisma.importShipment.findMany({
      where,
      include: {
        manufacturer: true,
        customer: true,
        salesOrder: true,
        items: {
          include: {
            product: true
          }
        },
        packages: true
      },
      orderBy: { shipment_date: 'desc' }
    });

    // Attach calculation to each shipment
    const results = shipments.map(s => {
      const calc = calculateImportShipment(shipmentToCalcInput(s));
      return {
        ...s,
        calculation: calc
      };
    });

    res.json(results);
  } catch (error) {
    console.error('Error fetching import shipments:', error);
    res.status(500).json({ error: 'Fehler beim Abrufen der Sendungen' });
  }
});

// 3. Get single shipment by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const shipment = await prisma.importShipment.findUnique({
      where: { id },
      include: {
        manufacturer: true,
        customer: true,
        salesOrder: true,
        items: {
          include: {
            product: true
          }
        },
        packages: true
      }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Sendung nicht gefunden' });
    }

    const calc = calculateImportShipment(shipmentToCalcInput(shipment));

    res.json({
      ...shipment,
      calculation: calc
    });
  } catch (error) {
    console.error('Error fetching shipment:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Sendung' });
  }
});

// 4. Create new shipment
router.post('/', async (req, res) => {
  try {
    const {
      reference_number,
      shipment_date,
      status,
      manufacturer_id,
      carrier_name,
      customer_id,
      sales_order_id,
      goods_value,
      currency,
      exchange_rate,
      incoterm,
      port_of_loading,
      transport_mode,
      transit_days,
      pre_carriage_cost,
      main_carriage_cost,
      insurance_rate_percent,
      customs_clearance_fee_nl,
      fiscal_rep_fee_nl,
      on_carriage_nl_hilden,
      other_costs_nl,
      customs_clearance_fee_de,
      on_carriage_de_hilden,
      other_costs_de,
      interest_rate_pa,
      vat_refund_days,
      selected_variant,
      invoice_file,
      packing_list_file,
      carrier_offer_file,
      other_files,
      notes,
      items,
      packages
    } = req.body;

    if (!reference_number) {
      return res.status(400).json({ error: 'Referenz-/Rechnungsnummer ist erforderlich' });
    }

    const newShipment = await prisma.importShipment.create({
      data: {
        reference_number,
        shipment_date: shipment_date ? new Date(shipment_date) : new Date(),
        status: status || 'Angebot',
        manufacturer_id: manufacturer_id || null,
        carrier_name: carrier_name || null,
        customer_id: customer_id || null,
        sales_order_id: sales_order_id || null,
        goods_value: Number(goods_value) || 0,
        currency: currency || 'USD',
        exchange_rate: Number(exchange_rate) || 1.08,
        incoterm: incoterm || 'FOB',
        port_of_loading: port_of_loading || null,
        transport_mode: transport_mode || 'Bahn',
        transit_days: Number(transit_days) || 28,
        pre_carriage_cost: Number(pre_carriage_cost) || 0,
        main_carriage_cost: Number(main_carriage_cost) || 0,
        insurance_rate_percent: Number(insurance_rate_percent ?? 0.3),
        customs_clearance_fee_nl: Number(customs_clearance_fee_nl ?? 150),
        fiscal_rep_fee_nl: Number(fiscal_rep_fee_nl ?? 120),
        on_carriage_nl_hilden: Number(on_carriage_nl_hilden ?? 350),
        other_costs_nl: Number(other_costs_nl ?? 0),
        customs_clearance_fee_de: Number(customs_clearance_fee_de ?? 180),
        on_carriage_de_hilden: Number(on_carriage_de_hilden ?? 250),
        other_costs_de: Number(other_costs_de ?? 0),
        interest_rate_pa: Number(interest_rate_pa ?? 6.0),
        vat_refund_days: Number(vat_refund_days ?? 45),
        selected_variant: selected_variant || 'A',
        invoice_file: invoice_file || null,
        packing_list_file: packing_list_file || null,
        carrier_offer_file: carrier_offer_file || null,
        other_files: other_files || null,
        notes: notes || null,
        items: {
          create: (items || []).map((it: any) => ({
            product_id: it.product_id || null,
            item_name: it.item_name || 'Artikel',
            quantity: Number(it.quantity) || 1,
            unit_price: Number(it.unit_price) || 0,
            total_price: Number(it.total_price) || (Number(it.unit_price) * Number(it.quantity)) || 0,
            hs_code: it.hs_code || null,
            duty_rate_percent: Number(it.duty_rate_percent) || 0
          }))
        },
        packages: {
          create: (packages || []).map((p: any, idx: number) => {
            const l = Number(p.length_cm) || 0;
            const w = Number(p.width_cm) || 0;
            const h = Number(p.height_cm) || 0;
            const gross = Number(p.gross_weight_kg) || 0;
            const vol = (l * w * h) / 1_000_000;
            const isAir = (transport_mode || 'Bahn') === 'Luft';
            const chg = isAir ? Math.max(gross, (l * w * h) / 6000) : Math.max(gross, vol * 1000);

            return {
              package_number: p.package_number || (idx + 1),
              length_cm: l,
              width_cm: w,
              height_cm: h,
              gross_weight_kg: gross,
              volume_cbm: Number(vol.toFixed(4)),
              chargeable_weight_kg: Number(chg.toFixed(2))
            };
          })
        }
      },
      include: {
        manufacturer: true,
        items: { include: { product: true } },
        packages: true
      }
    });

    const calc = calculateImportShipment(shipmentToCalcInput(newShipment));

    res.status(201).json({
      ...newShipment,
      calculation: calc
    });
  } catch (error) {
    console.error('Error creating shipment:', error);
    res.status(500).json({ error: 'Fehler beim Erstellen der Sendung' });
  }
});

// 5. Update shipment
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const existing = await prisma.importShipment.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Sendung nicht gefunden' });
    }

    // Delete existing items & packages to replace with new set
    if (data.items) {
      await prisma.importShipmentItem.deleteMany({ where: { shipment_id: id } });
    }
    if (data.packages) {
      await prisma.importShipmentPackage.deleteMany({ where: { shipment_id: id } });
    }

    const transport_mode = data.transport_mode || existing.transport_mode;

    const updated = await prisma.importShipment.update({
      where: { id },
      data: {
        reference_number: data.reference_number ?? existing.reference_number,
        shipment_date: data.shipment_date ? new Date(data.shipment_date) : existing.shipment_date,
        status: data.status ?? existing.status,
        manufacturer_id: data.manufacturer_id !== undefined ? data.manufacturer_id : existing.manufacturer_id,
        carrier_name: data.carrier_name !== undefined ? data.carrier_name : existing.carrier_name,
        customer_id: data.customer_id !== undefined ? data.customer_id : existing.customer_id,
        sales_order_id: data.sales_order_id !== undefined ? data.sales_order_id : existing.sales_order_id,
        goods_value: data.goods_value !== undefined ? Number(data.goods_value) : existing.goods_value,
        currency: data.currency ?? existing.currency,
        exchange_rate: data.exchange_rate !== undefined ? Number(data.exchange_rate) : existing.exchange_rate,
        incoterm: data.incoterm ?? existing.incoterm,
        port_of_loading: data.port_of_loading !== undefined ? data.port_of_loading : existing.port_of_loading,
        transport_mode: transport_mode,
        transit_days: data.transit_days !== undefined ? Number(data.transit_days) : existing.transit_days,
        pre_carriage_cost: data.pre_carriage_cost !== undefined ? Number(data.pre_carriage_cost) : existing.pre_carriage_cost,
        main_carriage_cost: data.main_carriage_cost !== undefined ? Number(data.main_carriage_cost) : existing.main_carriage_cost,
        insurance_rate_percent: data.insurance_rate_percent !== undefined ? Number(data.insurance_rate_percent) : existing.insurance_rate_percent,
        customs_clearance_fee_nl: data.customs_clearance_fee_nl !== undefined ? Number(data.customs_clearance_fee_nl) : existing.customs_clearance_fee_nl,
        fiscal_rep_fee_nl: data.fiscal_rep_fee_nl !== undefined ? Number(data.fiscal_rep_fee_nl) : existing.fiscal_rep_fee_nl,
        on_carriage_nl_hilden: data.on_carriage_nl_hilden !== undefined ? Number(data.on_carriage_nl_hilden) : existing.on_carriage_nl_hilden,
        other_costs_nl: data.other_costs_nl !== undefined ? Number(data.other_costs_nl) : existing.other_costs_nl,
        customs_clearance_fee_de: data.customs_clearance_fee_de !== undefined ? Number(data.customs_clearance_fee_de) : existing.customs_clearance_fee_de,
        on_carriage_de_hilden: data.on_carriage_de_hilden !== undefined ? Number(data.on_carriage_de_hilden) : existing.on_carriage_de_hilden,
        other_costs_de: data.other_costs_de !== undefined ? Number(data.other_costs_de) : existing.other_costs_de,
        interest_rate_pa: data.interest_rate_pa !== undefined ? Number(data.interest_rate_pa) : existing.interest_rate_pa,
        vat_refund_days: data.vat_refund_days !== undefined ? Number(data.vat_refund_days) : existing.vat_refund_days,
        selected_variant: data.selected_variant ?? existing.selected_variant,
        invoice_file: data.invoice_file !== undefined ? data.invoice_file : existing.invoice_file,
        packing_list_file: data.packing_list_file !== undefined ? data.packing_list_file : existing.packing_list_file,
        carrier_offer_file: data.carrier_offer_file !== undefined ? data.carrier_offer_file : existing.carrier_offer_file,
        other_files: data.other_files !== undefined ? data.other_files : existing.other_files,
        notes: data.notes !== undefined ? data.notes : existing.notes,
        ...(data.items ? {
          items: {
            create: data.items.map((it: any) => ({
              product_id: it.product_id || null,
              item_name: it.item_name || 'Artikel',
              quantity: Number(it.quantity) || 1,
              unit_price: Number(it.unit_price) || 0,
              total_price: Number(it.total_price) || (Number(it.unit_price) * Number(it.quantity)) || 0,
              hs_code: it.hs_code || null,
              duty_rate_percent: Number(it.duty_rate_percent) || 0
            }))
          }
        } : {}),
        ...(data.packages ? {
          packages: {
            create: data.packages.map((p: any, idx: number) => {
              const l = Number(p.length_cm) || 0;
              const w = Number(p.width_cm) || 0;
              const h = Number(p.height_cm) || 0;
              const gross = Number(p.gross_weight_kg) || 0;
              const vol = (l * w * h) / 1_000_000;
              const isAir = transport_mode === 'Luft';
              const chg = isAir ? Math.max(gross, (l * w * h) / 6000) : Math.max(gross, vol * 1000);

              return {
                package_number: p.package_number || (idx + 1),
                length_cm: l,
                width_cm: w,
                height_cm: h,
                gross_weight_kg: gross,
                volume_cbm: Number(vol.toFixed(4)),
                chargeable_weight_kg: Number(chg.toFixed(2))
              };
            })
          }
        } : {})
      },
      include: {
        manufacturer: true,
        items: { include: { product: true } },
        packages: true
      }
    });

    const calc = calculateImportShipment(shipmentToCalcInput(updated));

    res.json({
      ...updated,
      calculation: calc
    });
  } catch (error) {
    console.error('Error updating shipment:', error);
    res.status(500).json({ error: 'Fehler beim Aktualisieren der Sendung' });
  }
});

// 6. Duplicate shipment
router.post('/:id/duplicate', async (req, res) => {
  try {
    const { id } = req.params;
    const original = await prisma.importShipment.findUnique({
      where: { id },
      include: {
        items: true,
        packages: true
      }
    });

    if (!original) {
      return res.status(404).json({ error: 'Original-Sendung nicht gefunden' });
    }

    const copyRef = `${original.reference_number} (Kopie)`;

    const duplicated = await prisma.importShipment.create({
      data: {
        reference_number: copyRef,
        shipment_date: new Date(),
        status: 'Angebot',
        manufacturer_id: original.manufacturer_id,
        carrier_name: original.carrier_name,
        customer_id: original.customer_id,
        sales_order_id: original.sales_order_id,
        goods_value: original.goods_value,
        currency: original.currency,
        exchange_rate: original.exchange_rate,
        incoterm: original.incoterm,
        port_of_loading: original.port_of_loading,
        transport_mode: original.transport_mode,
        transit_days: original.transit_days,
        pre_carriage_cost: original.pre_carriage_cost,
        main_carriage_cost: original.main_carriage_cost,
        insurance_rate_percent: original.insurance_rate_percent,
        customs_clearance_fee_nl: original.customs_clearance_fee_nl,
        fiscal_rep_fee_nl: original.fiscal_rep_fee_nl,
        on_carriage_nl_hilden: original.on_carriage_nl_hilden,
        other_costs_nl: original.other_costs_nl,
        customs_clearance_fee_de: original.customs_clearance_fee_de,
        on_carriage_de_hilden: original.on_carriage_de_hilden,
        other_costs_de: original.other_costs_de,
        interest_rate_pa: original.interest_rate_pa,
        vat_refund_days: original.vat_refund_days,
        selected_variant: original.selected_variant,
        notes: original.notes,
        items: {
          create: original.items.map(it => ({
            product_id: it.product_id,
            item_name: it.item_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
            total_price: it.total_price,
            hs_code: it.hs_code,
            duty_rate_percent: it.duty_rate_percent
          }))
        },
        packages: {
          create: original.packages.map(p => ({
            package_number: p.package_number,
            length_cm: p.length_cm,
            width_cm: p.width_cm,
            height_cm: p.height_cm,
            gross_weight_kg: p.gross_weight_kg,
            volume_cbm: p.volume_cbm,
            chargeable_weight_kg: p.chargeable_weight_kg
          }))
        }
      },
      include: {
        manufacturer: true,
        items: { include: { product: true } },
        packages: true
      }
    });

    const calc = calculateImportShipment(shipmentToCalcInput(duplicated));

    res.status(201).json({
      ...duplicated,
      calculation: calc
    });
  } catch (error) {
    console.error('Error duplicating shipment:', error);
    res.status(500).json({ error: 'Fehler beim Duplizieren' });
  }
});

// 7. Delete shipment
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.importShipment.delete({ where: { id } });
    res.json({ message: 'Sendung erfolgreich gelöscht' });
  } catch (error) {
    console.error('Error deleting shipment:', error);
    res.status(500).json({ error: 'Fehler beim Löschen' });
  }
});

// 8. Apply calculated Landed Cost as "Einstandspreis" to linked Products
router.post('/:id/apply-cost-to-products', async (req, res) => {
  try {
    const { id } = req.params;
    const { variant } = req.body; // 'A' or 'B'

    const shipment = await prisma.importShipment.findUnique({
      where: { id },
      include: {
        items: {
          include: { product: true }
        },
        packages: true
      }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Sendung nicht gefunden' });
    }

    const chosenVariant = (variant || shipment.selected_variant || 'A').toUpperCase();
    const calc = calculateImportShipment(shipmentToCalcInput(shipment));

    const updatedProducts: Array<{ id: string; name: string; sku: string; old_cost: number; new_cost: number }> = [];

    // Map calculated items to database items
    for (let i = 0; i < shipment.items.length; i++) {
      const dbItem = shipment.items[i];
      const calcItem = calc.items[i];

      if (dbItem.product_id && calcItem) {
        const newCost = chosenVariant === 'B' ? calcItem.landed_cost_unit_b : calcItem.landed_cost_unit_a;

        const product = await prisma.product.findUnique({
          where: { id: dbItem.product_id }
        });

        if (product) {
          await prisma.product.update({
            where: { id: dbItem.product_id },
            data: { cost: newCost }
          });

          updatedProducts.push({
            id: product.id,
            name: product.name,
            sku: product.sku,
            old_cost: product.cost,
            new_cost: newCost
          });
        }
      }
    }

    // Save chosen variant to shipment
    await prisma.importShipment.update({
      where: { id },
      data: { selected_variant: chosenVariant }
    });

    res.json({
      message: `${updatedProducts.length} Artikel erfolgreich mit Einstandspreisen aus Variante ${chosenVariant} aktualisiert!`,
      variant: chosenVariant,
      updated_products: updatedProducts
    });
  } catch (error) {
    console.error('Error applying cost to products:', error);
    res.status(500).json({ error: 'Fehler beim Übernehmen der Einstandspreise' });
  }
});

// 9. Generate and download PDF report
router.get('/:id/pdf', async (req, res) => {
  try {
    const { id } = req.params;
    const shipment = await prisma.importShipment.findUnique({
      where: { id },
      include: {
        manufacturer: true,
        items: true,
        packages: true
      }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Sendung nicht gefunden' });
    }

    const calc = calculateImportShipment(shipmentToCalcInput(shipment));

    const uploadsDir = path.join(__dirname, '../../uploads');
    const safeRef = shipment.reference_number.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Import_Kalkulation_${safeRef}_${Date.now()}.pdf`;
    const outputPath = path.join(uploadsDir, filename);

    const pdfData = {
      shipment: {
        reference_number: shipment.reference_number,
        shipment_date: new Date(shipment.shipment_date).toLocaleDateString('de-DE'),
        status: shipment.status,
        supplier_name: shipment.manufacturer?.name,
        carrier_name: shipment.carrier_name,
        incoterm: shipment.incoterm,
        port_of_loading: shipment.port_of_loading,
        transport_mode: shipment.transport_mode,
        transit_days: shipment.transit_days,
        notes: shipment.notes
      },
      calc
    };

    await generateImportPdf(pdfData, outputPath);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Import_Kalkulation_${safeRef}.pdf"`);
    const fileStream = fs.createReadStream(outputPath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error generating import PDF:', error);
    res.status(500).json({ error: 'Fehler beim Erzeugen des PDFs' });
  }
});

// 10. Export shipment as CSV
router.get('/:id/csv', async (req, res) => {
  try {
    const { id } = req.params;
    const shipment = await prisma.importShipment.findUnique({
      where: { id },
      include: {
        manufacturer: true,
        items: true,
        packages: true
      }
    });

    if (!shipment) {
      return res.status(404).json({ error: 'Sendung nicht gefunden' });
    }

    const calc = calculateImportShipment(shipmentToCalcInput(shipment));

    let csv = '\uFEFF'; // BOM for Excel UTF-8
    csv += 'IMPORT-KOSTENRECHNER LANDED COST EXPORT - DOC LASER GMBH\n';
    csv += `Referenz;${shipment.reference_number}\n`;
    csv += `Datum;${new Date(shipment.shipment_date).toLocaleDateString('de-DE')}\n`;
    csv += `Lieferant;${shipment.manufacturer?.name || ''}\n`;
    csv += `Spedition;${shipment.carrier_name || ''}\n`;
    csv += `Incoterm;${shipment.incoterm}\n`;
    csv += `Transportart;${shipment.transport_mode}\n`;
    csv += `Warenwert USD;${calc.goods_value_doc}\n`;
    csv += `Wechselkurs;${calc.exchange_rate}\n`;
    csv += `Warenwert EUR;${calc.goods_value_eur}\n`;
    csv += `Zollwert EUR;${calc.customs_value_eur}\n\n`;

    csv += 'KOSTENVERGLEICH;Variante A (NL Verf. 42);Variante B (DE Direkt)\n';
    csv += `Zollbetrag;${calc.variant_a.customs_duty};${calc.variant_b.customs_duty}\n`;
    csv += `Zollabfertigung;${calc.variant_a.clearance_fee};${calc.variant_b.clearance_fee}\n`;
    csv += `Fiskalvertretung;${calc.variant_a.fiscal_rep_fee};0\n`;
    csv += `Nachlauf nach Hilden;${calc.variant_a.on_carriage};${calc.variant_b.on_carriage}\n`;
    csv += `Einfuhrumsatzsteuer 19%;0;${calc.variant_b.eust_amount}\n`;
    csv += `Liquiditaetskosten EUSt;0;${calc.variant_b.liquidity_cost}\n`;
    csv += `Echte Gesamtkosten;${calc.variant_a.total_real_cost};${calc.variant_b.total_real_cost}\n`;
    csv += `Aufschlag auf Warenwert %;${calc.variant_a.markup_percent}%;${calc.variant_b.markup_percent}%\n`;
    csv += `Guenstigere Variante;${calc.cheaper_variant};Ersparnis: ${calc.savings_amount} EUR\n\n`;

    csv += 'POSITIONEN;Menge;Einzelpreis;Gesamtpreis;HS-Code;Zollsatz %;Einstandspreis A;Einstandspreis B\n';
    calc.items.forEach(it => {
      csv += `"${it.item_name}";${it.quantity};${it.unit_price} ${calc.currency};${it.total_price} ${calc.currency};"${it.hs_code}";${it.duty_rate_percent}%;${it.landed_cost_unit_a};${it.landed_cost_unit_b}\n`;
    });

    const safeRef = shipment.reference_number.replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="Import_${safeRef}.csv"`);
    res.send(csv);
  } catch (error) {
    console.error('Error generating CSV:', error);
    res.status(500).json({ error: 'Fehler beim Erzeugen der CSV-Datei' });
  }
});

export default router;
