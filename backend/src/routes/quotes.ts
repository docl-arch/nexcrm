import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = Router();

// Helper to generate quote number if not provided
async function generateQuoteNumber(tenantId: string = 'doclaser'): Promise<string> {
  const count = await prisma.quote.count({ where: getTenantFilter(tenantId) });
  const year = new Date().getFullYear();
  const prefix = tenantId === 'alexdelaser' ? 'ADL-ANG' : 'ANG';
  let candidate = `${prefix}-${year}-${1000 + count + 1}`;
  let exists = await prisma.quote.findUnique({ where: { quote_number: candidate } });
  let tries = 0;
  while (exists && tries < 10) {
    candidate = `${prefix}-${year}-${1000 + count + 1 + Math.floor(Math.random() * 100)}`;
    exists = await prisma.quote.findUnique({ where: { quote_number: candidate } });
    tries++;
  }
  return candidate;
}

// Get all quotes
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const quotes = await prisma.quote.findMany({
      where: getTenantFilter(tenantId),
      include: {
        customer: true,
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: { quote_date: 'desc' }
    });
    res.json(quotes);
  } catch (error) {
    console.error('Error fetching quotes:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Angebote' });
  }
});

// Get single quote by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: {
            product: true
          }
        }
      }
    });
    if (!quote) {
      return res.status(404).json({ error: 'Angebot nicht gefunden' });
    }
    res.json(quote);
  } catch (error) {
    console.error('Error fetching quote:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Angebots' });
  }
});

// Create new quote
router.post('/', async (req, res) => {
  try {
    const {
      customer_id,
      quote_number,
      quote_date,
      valid_until,
      status,
      tax_rate,
      notes,
      items
    } = req.body;

    if (!customer_id) {
      return res.status(400).json({ error: 'Ein Kunde ist erforderlich.' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Mindestens eine Position ist erforderlich.' });
    }

    const tenantId = req.body.tenant_id || getTenantId(req);

    const finalQuoteNumber = quote_number && quote_number.trim() !== ''
      ? quote_number.trim()
      : await generateQuoteNumber(tenantId);

    // Calculate item totals and overall totalAmount
    let itemsSum = 0;
    const preparedItems = items.map((it: any) => {
      const qty = Math.max(1, parseInt(it.quantity) || 1);
      const price = Math.round(((parseFloat(it.unit_price) || 0) + Number.EPSILON) * 100) / 100;
      const lineTotal = Math.round(((it.total !== undefined ? parseFloat(it.total) : qty * price) + Number.EPSILON) * 100) / 100;
      itemsSum += lineTotal;
      return {
        product_id: it.product_id || null,
        description: it.description || 'Position',
        warranty_period: it.warranty_period || null,
        quantity: qty,
        unit_price: price,
        total: lineTotal
      };
    });

    const totalAmount = req.body.total_amount !== undefined 
      ? Math.round(((parseFloat(req.body.total_amount) || 0) + Number.EPSILON) * 100) / 100 
      : Math.round((itemsSum + Number.EPSILON) * 100) / 100;

    const newQuote = await prisma.quote.create({
      data: {
        quote_number: finalQuoteNumber,
        customer_id,
        quote_date: quote_date ? new Date(quote_date) : new Date(),
        valid_until: valid_until ? new Date(valid_until) : null,
        status: status || 'Entwurf',
        tax_rate: tax_rate !== undefined ? parseFloat(tax_rate) : 19,
        notes: notes || '',
        totalAmount,
        tenant_id: tenantId,
        items: {
          create: preparedItems
        }
      },
      include: {
        customer: true,
        items: {
          include: {
            product: true
          }
        }
      }
    });

    res.json(newQuote);
  } catch (error: any) {
    console.error('Error creating quote:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Diese Angebotsnummer existiert bereits.' });
    }
    res.status(500).json({ error: 'Fehler beim Erstellen des Angebots' });
  }
});

// Update existing quote
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      customer_id,
      quote_number,
      quote_date,
      valid_until,
      status,
      tax_rate,
      notes,
      items
    } = req.body;

    const existing = await prisma.quote.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Angebot nicht gefunden' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      let totalAmount = existing.totalAmount;
      let itemsSum = existing.totalAmount;

      if (items && Array.isArray(items)) {
        // Delete existing items
        await tx.quoteItem.deleteMany({ where: { quote_id: id } });

        itemsSum = 0;
        const preparedItems = items.map((it: any) => {
          const qty = Math.max(1, parseInt(it.quantity) || 1);
          const price = Math.round(((parseFloat(it.unit_price) || 0) + Number.EPSILON) * 100) / 100;
          const lineTotal = Math.round(((it.total !== undefined ? parseFloat(it.total) : qty * price) + Number.EPSILON) * 100) / 100;
          itemsSum += lineTotal;
          return {
            quote_id: id,
            product_id: it.product_id || null,
            description: it.description || 'Position',
            warranty_period: it.warranty_period || null,
            quantity: qty,
            unit_price: price,
            total: lineTotal
          };
        });

        await tx.quoteItem.createMany({
          data: preparedItems
        });
      }

      totalAmount = req.body.total_amount !== undefined 
        ? Math.round(((parseFloat(req.body.total_amount) || 0) + Number.EPSILON) * 100) / 100 
        : Math.round((itemsSum + Number.EPSILON) * 100) / 100;

      return await tx.quote.update({
        where: { id },
        data: {
          customer_id: customer_id || existing.customer_id,
          quote_number: quote_number || existing.quote_number,
          quote_date: quote_date ? new Date(quote_date) : existing.quote_date,
          valid_until: valid_until ? new Date(valid_until) : existing.valid_until,
          status: status || existing.status,
          tax_rate: tax_rate !== undefined ? parseFloat(tax_rate) : existing.tax_rate,
          notes: notes !== undefined ? notes : existing.notes,
          totalAmount
        },
        include: {
          customer: true,
          items: {
            include: {
              product: true
            }
          }
        }
      });
    });

    res.json(updated);
  } catch (error) {
    console.error('Error updating quote:', error);
    res.status(500).json({ error: 'Fehler beim Aktualisieren des Angebots' });
  }
});

// Delete quote
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.quote.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting quote:', error);
    res.status(500).json({ error: 'Fehler beim Löschen des Angebots' });
  }
});

// Convert Quote to Sales Order
router.post('/:id/convert-to-order', async (req, res) => {
  try {
    const { id } = req.params;
    const quote = await prisma.quote.findUnique({
      where: { id },
      include: {
        items: {
          include: { product: true }
        }
      }
    });

    if (!quote) {
      return res.status(404).json({ error: 'Angebot nicht gefunden' });
    }

    // Convert to SalesOrder
    const salesOrder = await prisma.$transaction(async (tx) => {
      // 1. Mark quote as Angenommen
      await tx.quote.update({
        where: { id },
        data: { status: 'Angenommen' }
      });

      // Calculate sum of items before overall discount
      const itemsSum = Math.round((quote.items.reduce((sum, item) => {
        const origTotal = Math.round(((item.unit_price * item.quantity) + Number.EPSILON) * 100) / 100;
        return sum + (item.total != null ? item.total : origTotal);
      }, 0) + Number.EPSILON) * 100) / 100;

      // Ratio of overall quote discount (if quote.totalAmount is lower than items sum)
      const overallDiscountRatio = itemsSum > 0 && quote.totalAmount < itemsSum
        ? (itemsSum - quote.totalAmount) / itemsSum
        : 0;

      // Filter items that have a product_id or description
      const validItems = quote.items.filter(it => it.product_id || (it.description && it.description.trim() !== ''));

      const itemsToCreate = validItems.map(it => {
        const origLineTotal = Math.round(((it.unit_price * it.quantity) + Number.EPSILON) * 100) / 100;
        const lineTotalAfterItemDisc = Math.round(((it.total != null ? it.total : origLineTotal) + Number.EPSILON) * 100) / 100;
        const effectiveLineTotal = Math.round(((lineTotalAfterItemDisc * (1 - overallDiscountRatio)) + Number.EPSILON) * 100) / 100;

        let discountPercent = 0;
        if (origLineTotal > 0 && effectiveLineTotal < origLineTotal) {
          const discountEuro = origLineTotal - effectiveLineTotal;
          discountPercent = Math.round((((discountEuro / origLineTotal) * 100) + Number.EPSILON) * 100) / 100;
        }

        return {
          product_id: it.product_id || null,
          name_override: it.description || it.product?.name || null,
          quantity: it.quantity,
          unit_price: it.unit_price,
          discount_percent: discountPercent,
          warranty_period: it.warranty_period || null
        };
      });

      // Calculate order total based on discounted items
      let totalAmount = 0;
      for (const item of itemsToCreate) {
        const price = Math.round(((item.unit_price || 0) + Number.EPSILON) * 100) / 100;
        const qty = item.quantity || 1;
        const discount = item.discount_percent || 0;
        const discountedPrice = Math.round((price * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
        totalAmount += discountedPrice * qty;
      }
      totalAmount = Math.round((totalAmount + Number.EPSILON) * 100) / 100;

      let introText = `Rechnung zu Angebot ${quote.quote_number}`;
      if (quote.notes && !quote.notes.toLowerCase().includes('freibleibend')) {
        introText = quote.notes;
      }

      // 3. Create SalesOrder
      const newOrder = await tx.salesOrder.create({
        data: {
          customer_id: quote.customer_id,
          status: 'pending',
          intro_text: introText,
          totalAmount: totalAmount || quote.totalAmount,
          items: {
            create: itemsToCreate
          }
        },
        include: {
          customer: true,
          items: { include: { product: true } }
        }
      });

      // 4. Decrement stock for products
      for (const item of validItems) {
        if (item.product_id) {
          await tx.product.update({
            where: { id: item.product_id },
            data: { stock_quantity: { decrement: item.quantity } }
          });
        }
      }

      return newOrder;
    });

    res.json({ success: true, salesOrder });
  } catch (error) {
    console.error('Error converting quote to order:', error);
    res.status(500).json({ error: 'Fehler beim Umwandeln des Angebots in eine Bestellung' });
  }
});

export default router;
