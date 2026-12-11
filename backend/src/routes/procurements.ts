import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = Router();

async function getNextOrderId() {
  try {
    const procurements = await prisma.procurement.findMany({
      where: {
        order_id: {
          startsWith: 'B-ID-'
        }
      },
      select: { order_id: true }
    });
    
    let maxId = 999;
    for (const p of procurements) {
      if (p.order_id) {
        const numPart = parseInt(p.order_id.replace('B-ID-', ''));
        if (!isNaN(numPart) && numPart > maxId) {
          maxId = numPart;
        }
      }
    }
    return `B-ID-${maxId + 1}`;
  } catch (err) {
    console.error('Error generating order ID:', err);
    return `B-ID-${Math.floor(1000 + Math.random() * 9000)}`;
  }
}

// Get all procurements
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const procurements = await prisma.procurement.findMany({
      where: getTenantFilter(tenantId),
      include: {
        manufacturer: true,
        product: true
      },
      orderBy: { order_date: 'desc' }
    });
    res.json(procurements);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching procurements' });
  }
});

// Create a new procurement
router.post('/', async (req, res) => {
  try {
    const { 
      items, 
      manufacturer_id, 
      product_id, 
      purchase_price, 
      quantity, 
      shipping_method, 
      status, 
      comment, 
      invoice_number, 
      shipping_cost, 
      other_cost, 
      bank_fee, 
      order_date, 
      pi_file, 
      ci_file, 
      pl_file, 
      payment_file, 
      logistics_invoice_file,
      customs_file,
      arrival_date,
      payment_date,
      spedition,
      tracking_number
    } = req.body;

    if (!manufacturer_id || !shipping_method) {
      return res.status(400).json({ error: 'Lieferant und Versandmethode sind erforderlich' });
    }

    if (status === 'Abgeschlossen' && !(pi_file && ci_file && pl_file && payment_file && arrival_date)) {
      return res.status(400).json({ error: "Der Status 'Abgeschlossen' kann erst gesetzt werden, wenn alle Dokumente (PI, CI, PL, Beleg) hochgeladen sind und ein Ankunftsdatum eingetragen ist." });
    }

    const generatedOrderId = req.body.order_id || await getNextOrderId();

    // If items array is provided, create multiple records
    if (Array.isArray(items) && items.length > 0) {
      const createdProcurements = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const isFirst = i === 0;
        const procurement = await prisma.procurement.create({
          data: {
            order_id: generatedOrderId,
            manufacturer_id,
            product_id: item.product_id,
            purchase_price: parseFloat(item.purchase_price),
            quantity: parseInt(item.quantity),
            shipping_method,
            status: status || 'Bestellt',
            comment: comment || null,
            invoice_number: invoice_number || null,
            shipping_cost: isFirst ? (shipping_cost ? parseFloat(shipping_cost) : 0) : 0,
            other_cost: isFirst ? (other_cost ? parseFloat(other_cost) : 0) : 0,
            bank_fee: isFirst ? (bank_fee ? parseFloat(bank_fee) : 0) : 0,
            pi_file: pi_file || null,
            ci_file: ci_file || null,
            pl_file: pl_file || null,
            payment_file: payment_file || null,
            logistics_invoice_file: logistics_invoice_file || null,
            customs_file: customs_file || null,
            order_date: order_date ? new Date(order_date) : undefined,
            arrival_date: arrival_date ? new Date(arrival_date) : null,
            payment_date: payment_date ? new Date(payment_date) : null,
            spedition: spedition || null,
            tracking_number: tracking_number || null,
            tenant_id: req.body.tenant_id || getTenantId(req)
          },
          include: {
            manufacturer: true,
            product: true
          }
        });

        // Automatisch den Lagerbestand des Produkts erhöhen, wenn sofort "Geliefert" ausgewählt wurde
        if (status === 'Geliefert') {
          await prisma.product.update({
            where: { id: item.product_id },
            data: {
              stock_quantity: {
                increment: parseInt(item.quantity)
              }
            }
          });
        }
        createdProcurements.push(procurement);
      }
      return res.json(createdProcurements[0]);
    }

    // Fallback: Create single record (legacy / edits fallback if post is called)
    if (!product_id || !purchase_price || !quantity) {
      return res.status(400).json({ error: 'Produkt, Einkaufspreis und Menge sind erforderlich' });
    }

    const procurement = await prisma.procurement.create({
      data: {
        order_id: generatedOrderId,
        manufacturer_id,
        product_id,
        purchase_price: parseFloat(purchase_price),
        quantity: parseInt(quantity),
        shipping_method,
        status: status || 'Bestellt',
        comment: comment || null,
        invoice_number: invoice_number || null,
        shipping_cost: shipping_cost ? parseFloat(shipping_cost) : 0,
        other_cost: other_cost ? parseFloat(other_cost) : 0,
        bank_fee: bank_fee ? parseFloat(bank_fee) : 0,
        pi_file: pi_file || null,
        ci_file: ci_file || null,
        pl_file: pl_file || null,
        payment_file: payment_file || null,
        logistics_invoice_file: logistics_invoice_file || null,
        customs_file: customs_file || null,
        order_date: order_date ? new Date(order_date) : undefined,
        arrival_date: arrival_date ? new Date(arrival_date) : null,
        payment_date: payment_date ? new Date(payment_date) : null,
        spedition: spedition || null,
        tracking_number: tracking_number || null,
        tenant_id: req.body.tenant_id || getTenantId(req)
      },
      include: {
        manufacturer: true,
        product: true
      }
    });

    if (status === 'Geliefert') {
      await prisma.product.update({
        where: { id: product_id },
        data: {
          stock_quantity: {
            increment: parseInt(quantity)
          }
        }
      });
    }

    res.json(procurement);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating procurement' });
  }
});

// Update procurement status
router.put('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const oldProcurement = await prisma.procurement.findUnique({
      where: { id }
    });

    if (!oldProcurement) {
      return res.status(404).json({ error: 'Procurement not found' });
    }

    if (status === 'Abgeschlossen' && !(oldProcurement.pi_file && oldProcurement.ci_file && oldProcurement.pl_file && oldProcurement.payment_file && oldProcurement.arrival_date)) {
      return res.status(400).json({ error: "Der Status 'Abgeschlossen' kann erst gesetzt werden, wenn alle Dokumente (PI, CI, PL, Beleg) hochgeladen sind und ein Ankunftsdatum eingetragen ist." });
    }

    const updated = await prisma.procurement.update({
      where: { id },
      data: { status }
    });

    // Wenn der Status auf "Geliefert" wechselt und er vorher anders war,
    // erhöhen wir den Lagerbestand des verknüpften Produkts im System!
    if (status === 'Geliefert' && oldProcurement.status !== 'Geliefert') {
      await prisma.product.update({
        where: { id: oldProcurement.product_id },
        data: {
          stock_quantity: {
            increment: oldProcurement.quantity
          }
        }
      });
    }

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating status' });
  }
});

// Update procurement
router.put('/:id', async (req, res) => {
  try {
    const { manufacturer_id, product_id, purchase_price, quantity, shipping_method, status, comment, invoice_number, shipping_cost, other_cost, bank_fee, order_date, pi_file, ci_file, pl_file, payment_file, arrival_date, payment_date, spedition, tracking_number, logistics_invoice_file, customs_file } = req.body;
    
    const oldProcurement = await prisma.procurement.findUnique({
      where: { id: req.params.id }
    });
    
    if (!oldProcurement) {
      return res.status(404).json({ error: 'Procurement not found' });
    }

    // Kombinierte Validierung für "Abgeschlossen"
    const finalPi = pi_file !== undefined ? pi_file : oldProcurement.pi_file;
    const finalCi = ci_file !== undefined ? ci_file : oldProcurement.ci_file;
    const finalPl = pl_file !== undefined ? pl_file : oldProcurement.pl_file;
    const finalPayment = payment_file !== undefined ? payment_file : oldProcurement.payment_file;
    const finalArrival = arrival_date !== undefined ? arrival_date : oldProcurement.arrival_date;

    if (status === 'Abgeschlossen' && !(finalPi && finalCi && finalPl && finalPayment && finalArrival)) {
      return res.status(400).json({ error: "Der Status 'Abgeschlossen' kann erst gesetzt werden, wenn alle Dokumente (PI, CI, PL, Beleg) hochgeladen sind und ein Ankunftsdatum eingetragen ist." });
    }

    const updated = await prisma.procurement.update({
      where: { id: req.params.id },
      data: {
        manufacturer_id,
        product_id,
        purchase_price: parseFloat(purchase_price),
        quantity: parseInt(quantity),
        shipping_method,
        status,
        comment: comment === undefined ? undefined : (comment || null),
        invoice_number: invoice_number === undefined ? undefined : (invoice_number || null),
        shipping_cost: shipping_cost === undefined ? undefined : (shipping_cost ? parseFloat(shipping_cost) : 0),
        other_cost: other_cost === undefined ? undefined : (other_cost ? parseFloat(other_cost) : 0),
        bank_fee: bank_fee === undefined ? undefined : (bank_fee ? parseFloat(bank_fee) : 0),
        order_date: order_date ? new Date(order_date) : undefined,
        pi_file: pi_file === undefined ? undefined : (pi_file || null),
        ci_file: ci_file === undefined ? undefined : (ci_file || null),
        pl_file: pl_file === undefined ? undefined : (pl_file || null),
        payment_file: payment_file === undefined ? undefined : (payment_file || null),
        arrival_date: arrival_date === undefined ? undefined : (arrival_date ? new Date(arrival_date) : null),
        payment_date: payment_date === undefined ? undefined : (payment_date ? new Date(payment_date) : null),
        spedition: spedition === undefined ? undefined : (spedition || null),
        tracking_number: tracking_number === undefined ? undefined : (tracking_number || null),
        logistics_invoice_file: logistics_invoice_file === undefined ? undefined : (logistics_invoice_file || null),
        customs_file: customs_file === undefined ? undefined : (customs_file || null)
      },
      include: {
        manufacturer: true,
        product: true
      }
    });

    // Wenn der Status auf "Geliefert" gewechselt wird und vorher anders war,
    // erhöhen wir den Lagerbestand des Produkts!
    if (status === 'Geliefert' && oldProcurement.status !== 'Geliefert') {
      await prisma.product.update({
        where: { id: product_id },
        data: {
          stock_quantity: {
            increment: parseInt(quantity)
          }
        }
      });
    }

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating procurement' });
  }
});

// Delete procurement
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.procurement.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting procurement' });
  }
});

export default router;
