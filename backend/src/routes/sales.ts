import { Router } from 'express';
import { prisma } from '../index';
import { generateUBLInvoiceXML } from '../utils/xrechnung';
import { getTenantId, getTenantFilter, getEffectiveTenantSettings } from '../utils/tenant';
import { generateZUGFeRDPdf } from '../utils/zugferdPdf';
import { generateZUGFeRDCiiXml, validateZUGFeRDXml } from '../utils/zugferdCii';
import nodemailer from 'nodemailer';

const router = Router();

// Get all sales orders
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const orders = await prisma.salesOrder.findMany({
      where: getTenantFilter(tenantId),
      include: {
        customer: true,
        originalOrder: {
          select: {
            id: true,
            invoice_number: true,
            invoice_date: true,
            order_date: true,
            totalAmount: true
          }
        },
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: { order_date: 'desc' }
    });
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching sales orders' });
  }
});

// Create a new sales order
router.post('/', async (req, res) => {
  try {
    const { 
      customer_id, items, status, delivery_status, tracking_number, shipping_carrier,
      payment_date, payment_receipt_url, payment_status,
      intro_text, payment_terms, footer_text, delivery_date, order_date,
      customer_name_override, customer_address_override, is_gross_prices, leitweg_id,
      down_payment, delivery_note_number, delivery_note_date, contract_number
    } = req.body;

    if (!customer_id || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Kunde und mindestens ein Produkt sind erforderlich.' });
    }

    // Calculate total amount
    let totalAmount = 0;
    for (const item of items) {
      const price = Math.round(((parseFloat(item.unit_price) || 0) + Number.EPSILON) * 100) / 100;
      const qty = parseInt(item.quantity) || 1;
      const discount = parseFloat(item.discount_percent) || 0;
      const discountedPrice = Math.round((price * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
      totalAmount += discountedPrice * qty;
    }
    totalAmount = Math.round((totalAmount + Number.EPSILON) * 100) / 100;

    // Create order and its items in a transaction
    const order = await prisma.$transaction(async (tx) => {
      // 1. Create order
      const newOrder = await tx.salesOrder.create({
        data: {
          customer_id,
          status: status || 'pending',
          delivery_status: delivery_status || 'Vorbereitet',
          tracking_number,
          shipping_carrier,
          payment_date: payment_date ? new Date(payment_date) : null,
          payment_receipt_url: payment_receipt_url || null,
          payment_status: payment_status || (down_payment && parseFloat(down_payment) > 0 ? 'angezahlt' : 'offen'),
          totalAmount,
          down_payment: (down_payment !== undefined && down_payment !== null && down_payment !== '') ? (parseFloat(down_payment) || 0) : 0,
          delivery_note_number: delivery_note_number || null,
          delivery_note_date: delivery_note_date ? new Date(delivery_note_date) : null,
          contract_number: contract_number || null,
          intro_text,
          payment_terms,
          footer_text,
          delivery_date: delivery_date ? new Date(delivery_date) : null,
          order_date: order_date ? new Date(order_date) : new Date(),
          customer_name_override,
          customer_address_override,
          is_gross_prices: is_gross_prices || false,
          leitweg_id: leitweg_id || null,
          tenant_id: req.body.tenant_id || getTenantId(req),
          items: {
            create: items.map((it: any) => ({
              product_id: it.product_id || null,
              name_override: it.name_override || null,
              serial_number: it.serial_number || null,
              warranty_period: it.warranty_period || null,
              quantity: parseInt(it.quantity) || 1,
              unit_price: Math.round(((parseFloat(it.unit_price) || 0) + Number.EPSILON) * 100) / 100,
              discount_percent: Math.round(((parseFloat(it.discount_percent) || 0) + Number.EPSILON) * 100) / 100
            }))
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

      // 2. Decrement product stocks (only if status is not cancelled and product_id is set)
      if (status !== 'storniert') {
        for (const item of items) {
          if (item.product_id) {
            await tx.product.update({
              where: { id: item.product_id },
              data: {
                stock_quantity: {
                  decrement: parseInt(item.quantity) || 1
                }
              }
            });
          }
        }
      }

      return newOrder;
    });

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating sales order' });
  }
});

// Update sales order status or details
router.put('/:id', async (req, res) => {
  try {
    const { 
      status, customer_id, items, delivery_status, tracking_number, shipping_carrier, 
      payment_date, payment_receipt_url, payment_status,
      intro_text, payment_terms, footer_text, delivery_date, order_date, invoice_date,
      customer_name_override, customer_address_override, is_gross_prices, leitweg_id,
      down_payment, delivery_note_number, delivery_note_date, contract_number
    } = req.body;
    const { id } = req.params;

    const oldOrder = await prisma.salesOrder.findUnique({
      where: { id },
      include: { items: true }
    });

    if (!oldOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      let newStatus = status || oldOrder.status;
      if (newStatus === 'angezahlt') {
        newStatus = 'invoice';
      }
      
      if (payment_status === 'beglichen' && (oldOrder.status === 'invoice' || newStatus === 'invoice')) {
        newStatus = 'paid';
      } else if ((payment_status === 'offen' || payment_status === 'anzahlung' || payment_status === 'angezahlt') && oldOrder.status === 'paid') {
        newStatus = 'invoice';
      }
      const newCustomerId = customer_id || oldOrder.customer_id;

      let newTotalAmount = oldOrder.totalAmount;

      if (items && Array.isArray(items)) {
        newTotalAmount = items.reduce((sum: number, it: any) => {
          const price = Math.round(((parseFloat(it.unit_price) || 0) + Number.EPSILON) * 100) / 100;
          const qty = parseInt(it.quantity) || 1;
          const discount = parseFloat(it.discount_percent) || 0;
          const discountedPrice = Math.round((price * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
          return sum + (discountedPrice * qty);
        }, 0);
        newTotalAmount = Math.round((newTotalAmount + Number.EPSILON) * 100) / 100;

        if (oldOrder.status !== 'storniert') {
          for (const item of oldOrder.items) {
            if (item.product_id) {
              await tx.product.update({
                where: { id: item.product_id },
                data: { stock_quantity: { increment: item.quantity } }
              });
            }
          }
        }

        await tx.salesOrderItem.deleteMany({ where: { sales_order_id: id } });

        await tx.salesOrderItem.createMany({
          data: items.map((it: any) => ({
            sales_order_id: id,
            product_id: it.product_id || null,
            name_override: it.name_override || null,
            serial_number: it.serial_number || null,
            warranty_period: it.warranty_period || null,
            quantity: parseInt(it.quantity) || 1,
            unit_price: Math.round(((parseFloat(it.unit_price) || 0) + Number.EPSILON) * 100) / 100,
            discount_percent: Math.round(((parseFloat(it.discount_percent) || 0) + Number.EPSILON) * 100) / 100
          }))
        });

        if (newStatus !== 'storniert') {
          for (const item of items) {
            if (item.product_id) {
              await tx.product.update({
                where: { id: item.product_id },
                data: { stock_quantity: { decrement: parseInt(item.quantity) || 1 } }
              });
            }
          }
        }
      } else if (status && status !== oldOrder.status) {
        if (newStatus === 'storniert' && oldOrder.status !== 'storniert') {
          for (const item of oldOrder.items) {
            if (item.product_id) {
              await tx.product.update({
                where: { id: item.product_id },
                data: { stock_quantity: { increment: item.quantity } }
              });
            }
          }
        } else if (oldOrder.status === 'storniert' && newStatus !== 'storniert') {
          for (const item of oldOrder.items) {
            if (item.product_id) {
              await tx.product.update({
                where: { id: item.product_id },
                data: { stock_quantity: { decrement: item.quantity } }
              });
            }
          }
        }
      }

      const updateData: any = {
        customer_id: newCustomerId,
        status: newStatus,
        totalAmount: newTotalAmount
      };
      
      if (delivery_status !== undefined) updateData.delivery_status = delivery_status;
      if (tracking_number !== undefined) updateData.tracking_number = tracking_number;
      if (shipping_carrier !== undefined) updateData.shipping_carrier = shipping_carrier;
      if (payment_date !== undefined) updateData.payment_date = payment_date ? new Date(payment_date) : null;
      if (payment_receipt_url !== undefined) updateData.payment_receipt_url = payment_receipt_url;
      if (payment_status !== undefined) {
        updateData.payment_status = payment_status;
      } else if (status === 'angezahlt') {
        updateData.payment_status = 'angezahlt';
        if (!oldOrder.payment_date && !updateData.payment_date) {
          updateData.payment_date = new Date();
        }
      }
      if (intro_text !== undefined) updateData.intro_text = intro_text;
      if (payment_terms !== undefined) updateData.payment_terms = payment_terms;
      if (footer_text !== undefined) updateData.footer_text = footer_text;
      if (delivery_date !== undefined) updateData.delivery_date = delivery_date ? new Date(delivery_date) : null;
      if (order_date !== undefined) {
        updateData.order_date = order_date ? new Date(order_date) : null;
        if (invoice_date === undefined) {
          updateData.invoice_date = order_date ? new Date(order_date) : null;
        }
      }
      if (invoice_date !== undefined) {
        updateData.invoice_date = invoice_date ? new Date(invoice_date) : null;
      }
      if (customer_name_override !== undefined) updateData.customer_name_override = customer_name_override;
      if (customer_address_override !== undefined) updateData.customer_address_override = customer_address_override;
      if (is_gross_prices !== undefined) updateData.is_gross_prices = is_gross_prices;
      if (leitweg_id !== undefined) updateData.leitweg_id = leitweg_id;
      if (down_payment !== undefined) {
        updateData.down_payment = (down_payment !== null && down_payment !== '') ? (parseFloat(down_payment) || 0) : 0;
      }
      if (delivery_note_number !== undefined) updateData.delivery_note_number = delivery_note_number;
      if (delivery_note_date !== undefined) updateData.delivery_note_date = delivery_note_date ? new Date(delivery_note_date) : null;
      if (contract_number !== undefined) updateData.contract_number = contract_number;

      return await tx.salesOrder.update({
        where: { id },
        data: updateData,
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

    res.json(updatedOrder);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating sales order' });
  }
});

// Delete a sales order
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const oldOrder = await prisma.salesOrder.findUnique({
      where: { id },
      include: { items: true }
    });

    if (!oldOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (oldOrder.invoice_number || oldOrder.is_storno) {
      return res.status(400).json({ 
        error: 'Ausgestellte Rechnungen und Stornobelege dürfen aus gesetzlichen Gründen (GoBD) nicht gelöscht werden. Bitte erstellen Sie stattdessen eine Stornorechnung.' 
      });
    }

    await prisma.$transaction(async (tx) => {
      // Return stock if order was not cancelled
      if (oldOrder.status !== 'storniert') {
        for (const item of oldOrder.items) {
          if (item.product_id) {
            await tx.product.update({
              where: { id: item.product_id },
              data: {
                stock_quantity: {
                  increment: item.quantity
                }
              }
            });
          }
        }
      }

      // Delete items and order
      await tx.salesOrderItem.deleteMany({
        where: { sales_order_id: id }
      });
      await tx.salesOrder.delete({
        where: { id }
      });
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting sales order' });
  }
});

// Generate an invoice for a sales order
router.post('/:id/invoice', async (req, res) => {
  try {
    const { id } = req.params;

    const order = await prisma.salesOrder.findUnique({
      where: { id }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.invoice_number) {
      return res.status(400).json({ error: 'Invoice already generated for this order', invoice_number: order.invoice_number });
    }

    // Fetch invoice settings in a transaction to ensure atomic increment
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const tenant = order.tenant_id || 'doclaser';
      const prefixKey = tenant === 'doclaser' ? 'invoice_prefix' : `${tenant}_invoice_prefix`;
      const nextNumberKey = tenant === 'doclaser' ? 'invoice_next_number' : `${tenant}_invoice_next_number`;

      const prefixSetting = await tx.setting.findUnique({ where: { key: prefixKey } });
      const nextNumberSetting = await tx.setting.findUnique({ where: { key: nextNumberKey } });
      const tenantNextSetting = tenant === 'doclaser'
        ? await tx.setting.findUnique({ where: { key: 'doclaser_invoice_next_number' } })
        : null;

      const prefix = prefixSetting?.value || (tenant === 'alexdelaser' ? 'ADL-RE-' : 'RE-');
      let nextNumber = 1000;

      if (nextNumberSetting && !isNaN(parseInt(nextNumberSetting.value))) {
        nextNumber = Math.max(nextNumber, parseInt(nextNumberSetting.value));
      }
      if (tenantNextSetting && !isNaN(parseInt(tenantNextSetting.value))) {
        nextNumber = Math.max(nextNumber, parseInt(tenantNextSetting.value));
      }

      const existingWithPrefix = await tx.salesOrder.findMany({
        where: { invoice_number: { startsWith: prefix } },
        select: { invoice_number: true }
      });
      for (const row of existingWithPrefix) {
        if (row.invoice_number) {
          const suffix = row.invoice_number.slice(prefix.length);
          if (/^\d+$/.test(suffix)) {
            const num = parseInt(suffix, 10);
            if (!isNaN(num) && num >= nextNumber) {
              nextNumber = num + 1;
            }
          }
        }
      }

      let invoiceNumber = `${prefix}${nextNumber}`;
      while (await tx.salesOrder.findUnique({ where: { invoice_number: invoiceNumber } })) {
        nextNumber += 1;
        invoiceNumber = `${prefix}${nextNumber}`;
      }

      const nextValStr = (nextNumber + 1).toString();
      // Increment the next number and save it
      await tx.setting.upsert({
        where: { key: nextNumberKey },
        update: { value: nextValStr },
        create: { key: nextNumberKey, value: nextValStr }
      });
      if (tenant === 'doclaser') {
        await tx.setting.upsert({
          where: { key: 'doclaser_invoice_next_number' },
          update: { value: nextValStr },
          create: { key: 'doclaser_invoice_next_number', value: nextValStr }
        });
      }

      // Update the sales order with the new invoice number
      return await tx.salesOrder.update({
        where: { id },
        data: {
          invoice_number: invoiceNumber,
          invoice_date: order.order_date ? new Date(order.order_date) : new Date()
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

    res.json(updatedOrder);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error generating invoice' });
  }
});

// Create a Stornorechnung for an existing invoice (GoBD-konform)
router.post('/:id/storno', async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellation_reason, cancellation_notes, reissue_planned, reissue_planned_date } = req.body;

    const originalOrder = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: { product: true }
        }
      }
    });

    if (!originalOrder) {
      return res.status(404).json({ error: 'Rechnung nicht gefunden.' });
    }

    if (!originalOrder.invoice_number) {
      if (['invoice', 'paid', 'completed'].includes(originalOrder.status)) {
        const fallbackNo = `RE-${originalOrder.id.slice(0, 8).toUpperCase()}`;
        await prisma.salesOrder.update({
          where: { id: originalOrder.id },
          data: { invoice_number: fallbackNo, invoice_date: originalOrder.order_date || new Date() }
        });
        originalOrder.invoice_number = fallbackNo;
      } else {
        return res.status(400).json({ error: 'Nur bereits ausgestellte Rechnungen mit Rechnungsnummer können storniert werden.' });
      }
    }

    if (originalOrder.status === 'storniert' || originalOrder.storno_invoice_id) {
      return res.status(400).json({ 
        error: `Diese Rechnung wurde bereits storniert (Stornonummer: ${originalOrder.storno_number || 'vorhanden'}). Eine doppelte Stornierung ist unzulässig.` 
      });
    }

    if (originalOrder.is_storno) {
      return res.status(400).json({ error: 'Eine Stornorechnung kann nicht erneut storniert werden.' });
    }

    const reason = (cancellation_reason || '').trim() || 'Stornierung gem. Kundenwunsch';
    const notes = (cancellation_notes || '').trim();
    const plannedReissue = Boolean(reissue_planned);
    const plannedDate = reissue_planned_date ? new Date(reissue_planned_date) : null;
    const cancellationDate = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const tenant = originalOrder.tenant_id || 'doclaser';
      const prefixKey = tenant === 'doclaser' ? 'storno_prefix' : `${tenant}_storno_prefix`;
      const nextNumberKey = tenant === 'doclaser' ? 'storno_next_number' : `${tenant}_storno_next_number`;

      const prefixSetting = await tx.setting.findUnique({ where: { key: prefixKey } });
      const nextNumberSetting = await tx.setting.findUnique({ where: { key: nextNumberKey } });
      const tenantNextSetting = tenant === 'doclaser'
        ? await tx.setting.findUnique({ where: { key: 'doclaser_storno_next_number' } })
        : null;

      const prefix = prefixSetting?.value || (tenant === 'alexdelaser' ? 'ADL-SR-' : 'SR-');
      let nextNumber = 1000;

      if (nextNumberSetting && !isNaN(parseInt(nextNumberSetting.value))) {
        nextNumber = Math.max(nextNumber, parseInt(nextNumberSetting.value));
      }
      if (tenantNextSetting && !isNaN(parseInt(tenantNextSetting.value))) {
        nextNumber = Math.max(nextNumber, parseInt(tenantNextSetting.value));
      }

      const existingWithPrefix = await tx.salesOrder.findMany({
        where: { invoice_number: { startsWith: prefix } },
        select: { invoice_number: true }
      });
      for (const row of existingWithPrefix) {
        if (row.invoice_number) {
          const suffix = row.invoice_number.slice(prefix.length);
          if (/^\d+$/.test(suffix)) {
            const num = parseInt(suffix, 10);
            if (!isNaN(num) && num >= nextNumber) {
              nextNumber = num + 1;
            }
          }
        }
      }

      let stornoNumber = `${prefix}${nextNumber}`;
      while (await tx.salesOrder.findUnique({ where: { invoice_number: stornoNumber } })) {
        nextNumber += 1;
        stornoNumber = `${prefix}${nextNumber}`;
      }

      const nextValStr = (nextNumber + 1).toString();
      // Increment storno sequence number atomically
      await tx.setting.upsert({
        where: { key: nextNumberKey },
        update: { value: nextValStr },
        create: { key: nextNumberKey, value: nextValStr }
      });
      if (tenant === 'doclaser') {
        await tx.setting.upsert({
          where: { key: 'doclaser_storno_next_number' },
          update: { value: nextValStr },
          create: { key: 'doclaser_storno_next_number', value: nextValStr }
        });
      }

      // Format original invoice date
      const origInvDate = originalOrder.invoice_date || originalOrder.order_date;
      const origDateStr = origInvDate ? new Date(origInvDate).toLocaleDateString('de-DE') : '';

      // Invert totalAmount and downPayment
      const invertedTotal = -Math.abs(originalOrder.totalAmount);
      const invertedDownPayment = originalOrder.down_payment ? -Math.abs(originalOrder.down_payment) : 0;

      // Create Stornorechnung order
      const newStornoOrder = await tx.salesOrder.create({
        data: {
          customer_id: originalOrder.customer_id,
          order_date: cancellationDate,
          status: 'storniert',
          payment_status: 'storniert',
          invoice_number: stornoNumber,
          invoice_date: cancellationDate,
          storno_number: stornoNumber,
          original_invoice_id: originalOrder.id,
          is_storno: true,
          cancellation_reason: reason,
          cancellation_notes: notes,
          cancellation_date: cancellationDate,
          totalAmount: invertedTotal,
          down_payment: invertedDownPayment,
          is_gross_prices: originalOrder.is_gross_prices,
          customer_name_override: originalOrder.customer_name_override,
          customer_address_override: originalOrder.customer_address_override,
          contract_number: originalOrder.contract_number,
          leitweg_id: originalOrder.leitweg_id,
          tenant_id: originalOrder.tenant_id,
          intro_text: `Stornorechnung / Rechnungskorrektur zur Rechnung ${originalOrder.invoice_number} vom ${origDateStr}.`,
          footer_text: `Hinweis: Dieser Beleg storniert die Rechnung ${originalOrder.invoice_number} vom ${origDateStr} vollumfänglich und dient zur steuerlichen Korrektur gem. § 14 UStG.` + (reason ? ` Grund: ${reason}` : ''),
          items: {
            create: originalOrder.items.map((it: any) => ({
              product_id: it.product_id || null,
              name_override: it.name_override || null,
              serial_number: it.serial_number || null,
              warranty_period: it.warranty_period || null,
              quantity: it.quantity,
              unit_price: -Math.abs(it.unit_price),
              discount_percent: it.discount_percent || 0
            }))
          }
        },
        include: {
          customer: true,
          originalOrder: true,
          items: {
            include: { product: true }
          }
        }
      });

      // Update original order: set status to 'storniert', link storno invoice, save reason & reissue flag
      const updatedOriginal = await tx.salesOrder.update({
        where: { id: originalOrder.id },
        data: {
          status: 'storniert',
          storno_invoice_id: newStornoOrder.id,
          storno_number: stornoNumber,
          cancellation_reason: reason,
          cancellation_notes: notes,
          cancellation_date: cancellationDate,
          reissue_planned: plannedReissue,
          reissue_planned_date: plannedDate
        },
        include: {
          customer: true,
          items: {
            include: { product: true }
          }
        }
      });

      // Product stock: return items to stock since invoice is reversed
      for (const item of originalOrder.items) {
        if (item.product_id) {
          await tx.product.update({
            where: { id: item.product_id },
            data: { stock_quantity: { increment: item.quantity } }
          });
        }
      }

      return {
        originalOrder: updatedOriginal,
        stornoOrder: newStornoOrder
      };
    });

    res.json(result);
  } catch (error) {
    console.error('Error creating cancellation invoice (Storno):', error);
    res.status(500).json({ error: 'Fehler beim Erstellen der Stornorechnung.' });
  }
});

// Re-issue an invoice after cancellation (separater Geschäftsvorgang)
router.post('/:id/reissue', async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      items, customer_id, order_date, delivery_date, intro_text, payment_terms, footer_text,
      customer_name_override, customer_address_override, is_gross_prices, down_payment
    } = req.body;

    const originalOrder = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } }
      }
    });

    if (!originalOrder) {
      return res.status(404).json({ error: 'Ursprünglicher Auftrag nicht gefunden.' });
    }

    if (originalOrder.status !== 'storniert') {
      return res.status(400).json({ error: 'Nur stornierte Rechnungen können neu ausgestellt werden.' });
    }

    if (originalOrder.reissued_invoice_id) {
      return res.status(400).json({ error: 'Zu dieser stornierten Rechnung wurde bereits eine Neuausstellung durchgeführt.' });
    }

    // Determine items to use: provided in body or mapped from original (with positive prices)
    const itemsToUse = (Array.isArray(items) && items.length > 0)
      ? items
      : originalOrder.items.map((it: any) => ({
          product_id: it.product_id || null,
          name_override: it.name_override || null,
          serial_number: it.serial_number || null,
          warranty_period: it.warranty_period || null,
          quantity: it.quantity,
          unit_price: Math.abs(it.unit_price),
          discount_percent: it.discount_percent || 0
        }));

    // Calculate total amount
    let totalAmount = 0;
    for (const item of itemsToUse) {
      const price = Math.round(((parseFloat(item.unit_price) || 0) + Number.EPSILON) * 100) / 100;
      const qty = parseInt(item.quantity) || 1;
      const discount = parseFloat(item.discount_percent) || 0;
      const discountedPrice = Math.round((price * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
      totalAmount += discountedPrice * qty;
    }
    totalAmount = Math.round((totalAmount + Number.EPSILON) * 100) / 100;

    const newOrderDate = order_date ? new Date(order_date) : new Date();

    const result = await prisma.$transaction(async (tx) => {
      // Create new sales order (draft / pending with positive amounts, ready for invoicing)
      const newOrder = await tx.salesOrder.create({
        data: {
          customer_id: customer_id || originalOrder.customer_id,
          order_date: newOrderDate,
          delivery_date: delivery_date ? new Date(delivery_date) : null,
          status: 'quote',
          payment_status: 'offen',
          totalAmount,
          down_payment: (down_payment !== undefined && down_payment !== null && down_payment !== '') 
            ? (parseFloat(down_payment) || 0) 
            : (originalOrder.down_payment ? Math.abs(originalOrder.down_payment) : 0),
          original_invoice_id: originalOrder.id,
          tenant_id: originalOrder.tenant_id,
          is_gross_prices: is_gross_prices !== undefined ? is_gross_prices : originalOrder.is_gross_prices,
          customer_name_override: customer_name_override !== undefined ? customer_name_override : originalOrder.customer_name_override,
          customer_address_override: customer_address_override !== undefined ? customer_address_override : originalOrder.customer_address_override,
          intro_text: intro_text || `Neuausstellung zu stornierter Rechnung ${originalOrder.invoice_number}.`,
          payment_terms: payment_terms || originalOrder.payment_terms,
          footer_text: footer_text || originalOrder.footer_text,
          contract_number: originalOrder.contract_number,
          items: {
            create: itemsToUse.map((it: any) => ({
              product_id: it.product_id || null,
              name_override: it.name_override || null,
              serial_number: it.serial_number || null,
              warranty_period: it.warranty_period || null,
              quantity: parseInt(it.quantity) || 1,
              unit_price: Math.abs(parseFloat(it.unit_price) || 0),
              discount_percent: parseFloat(it.discount_percent) || 0
            }))
          }
        },
        include: {
          customer: true,
          items: {
            include: { product: true }
          }
        }
      });

      // Update original order: record reissued ID and mark reissue_planned as completed
      await tx.salesOrder.update({
        where: { id: originalOrder.id },
        data: {
          reissued_invoice_id: newOrder.id,
          reissue_planned: false
        }
      });

      return newOrder;
    });

    res.json({ success: true, order: result });
  } catch (error) {
    console.error('Error re-issuing sales order:', error);
    res.status(500).json({ error: 'Fehler bei der Neuausstellung des Auftrags.' });
  }
});

// Generate or get delivery note for a sales order
router.post('/:id/delivery-note', async (req, res) => {
  try {
    const { id } = req.params;

    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: { product: true }
        }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.delivery_note_number) {
      return res.json(order);
    }

    // Fetch delivery note settings in a transaction to ensure atomic increment
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const tenant = order.tenant_id || 'doclaser';
      const prefixKey = tenant === 'doclaser' ? 'delivery_prefix' : `${tenant}_delivery_prefix`;
      const nextNumberKey = tenant === 'doclaser' ? 'delivery_next_number' : `${tenant}_delivery_next_number`;

      let prefixSetting = await tx.setting.findUnique({ where: { key: prefixKey } });
      let nextNumberSetting = await tx.setting.findUnique({ where: { key: nextNumberKey } });

      const prefix = prefixSetting?.value || (tenant === 'alexdelaser' ? 'ADL-LS-' : 'LS-');
      let nextNumber = 1000;

      if (nextNumberSetting && !isNaN(parseInt(nextNumberSetting.value))) {
        nextNumber = parseInt(nextNumberSetting.value);
      }

      const deliveryNoteNumber = `${prefix}${nextNumber}`;

      // Increment the next number and save it
      await tx.setting.upsert({
        where: { key: nextNumberKey },
        update: { value: (nextNumber + 1).toString() },
        create: { key: nextNumberKey, value: (nextNumber + 1).toString() }
      });

      // Update the sales order with the new delivery note number
      return await tx.salesOrder.update({
        where: { id },
        data: {
          delivery_note_number: deliveryNoteNumber,
          delivery_note_date: new Date()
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

    res.json(updatedOrder);
  } catch (error) {
    console.error('Error generating delivery note', error);
    res.status(500).json({ error: 'Error generating delivery note' });
  }
});


// Download ZUGFeRD PDF/A-3 invoice
router.get('/:id/zugferd', async (req, res) => {
  try {
    const { id } = req.params;
    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const settings = await getEffectiveTenantSettings(prisma, order.tenant_id || 'doclaser');
    const result = await generateZUGFeRDPdf({ order, settings });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.pdfBuffer);
  } catch (error: any) {
    console.error('Error generating ZUGFeRD PDF:', error);
    res.status(500).json({ error: 'Fehler bei der Generierung der ZUGFeRD-Rechnung', details: error?.message });
  }
});

// View ZUGFeRD PDF/A-3 inline in browser
router.get('/:id/zugferd/preview', async (req, res) => {
  try {
    const { id } = req.params;
    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const settings = await getEffectiveTenantSettings(prisma, order.tenant_id || 'doclaser');
    const result = await generateZUGFeRDPdf({ order, settings });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${result.filename}"`);
    res.send(result.pdfBuffer);
  } catch (error: any) {
    console.error('Error generating ZUGFeRD PDF preview:', error);
    res.status(500).json({ error: 'Fehler bei der Vorschau der ZUGFeRD-Rechnung', details: error?.message });
  }
});

// Check ZUGFeRD / E-Invoice Validation Status
router.get('/:id/zugferd/status', async (req, res) => {
  try {
    const { id } = req.params;
    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const settings = await getEffectiveTenantSettings(prisma, order.tenant_id || 'doclaser');
    const ciiXml = generateZUGFeRDCiiXml(order, settings);
    const validation = await validateZUGFeRDXml(ciiXml);

    res.json({
      invoice_number: order.invoice_number || `RE-${order.id.slice(0, 8).toUpperCase()}`,
      profile: 'ZUGFeRD 2.5.2 / Factur-X 1.09.2 (EN 16931)',
      valid: validation.valid,
      layers: validation.layers,
      findings: validation.findings
    });
  } catch (error: any) {
    console.error('Error checking ZUGFeRD status:', error);
    res.status(500).json({ error: 'Fehler bei der Validierungsprüfung', details: error?.message });
  }
});

// Generate XRechnung / E-Rechnung XML (CII or UBL)
router.get('/:id/xrechnung', async (req, res) => {
  try {
    const { id } = req.params;
    const format = ((req.query.format as string) || 'cii').toLowerCase();

    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const settings = await getEffectiveTenantSettings(prisma, order.tenant_id || 'doclaser');
    const invNumber = order.invoice_number || order.id;

    if (format === 'ubl') {
      const leitwegId = order.leitweg_id || order.customer?.leitweg_id;
      const isGross = order.is_gross_prices;
      let taxAmount = 0;
      
      const lineItems = order.items.map((item, index) => {
        const price = item.unit_price;
        const qty = item.quantity;
        const discount = item.discount_percent || 0;
        const discountedUnit = Math.round((price * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
        const netTotal = isGross ? (discountedUnit * qty) / 1.19 : (discountedUnit * qty);
        taxAmount += isGross ? (discountedUnit * qty) - netTotal : (netTotal * 0.19);

        return {
          id: (index + 1).toString(),
          description: item.name_override || item.product?.name || 'Produkt',
          quantity: qty,
          unitPrice: isGross ? discountedUnit / 1.19 : discountedUnit,
          lineTotal: netTotal
        };
      });

      const totalAmount = lineItems.reduce((acc, item) => acc + item.lineTotal, 0);

      const invoiceData = {
        id: invNumber,
        issueDate: (order.order_date || order.invoice_date || new Date()).toISOString().split('T')[0],
        currency: 'EUR',
        buyerReference: leitwegId || undefined,
        totalAmount: totalAmount + taxAmount,
        supplier: {
          name: settings.briefkopf_company || 'Doc Laser GmbH',
          country: 'DE',
          street: settings.briefkopf_street || '',
          city: settings.briefkopf_city || '',
          taxNumber: settings.briefkopf_tax_id || settings.briefkopf_taxid || '135/5718/'
        },
        customer: {
          name: order.customer_name_override || order.customer?.company_name || ((order.customer?.first_name || '') + ' ' + (order.customer?.last_name || '')).trim() || order.customer?.contact_person || 'Unbekannt',
          country: 'DE',
          street: order.customer_address_override || order.customer?.street || '',
          city: order.customer?.city || '',
          postalCode: order.customer?.zip || '',
          taxNumber: order.customer?.tax_number || ''
        },
        taxTotal: {
          taxAmount: taxAmount,
          taxPercentage: 19
        },
        lineItems
      };

      const xmlString = generateUBLInvoiceXML(invoiceData);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="xrechnung_${invNumber}.xml"`);
      return res.send(xmlString);
    }

    // Default: UN/CEFACT CII (Factur-X / ZUGFeRD 2.5)
    const ciiXml = generateZUGFeRDCiiXml(order, settings);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="factur-x.xml"`);
    return res.send(ciiXml);

  } catch (error: any) {
    console.error('Error generating e-invoice XML:', error);
    res.status(500).json({ error: 'Fehler bei der Generierung der Rechnungs-XML', details: error?.message });
  }
});

// Send invoice via email (standard attachment: ZUGFeRD PDF/A-3)
router.post('/:id/send-email', async (req, res) => {
  try {
    const { id } = req.params;
    const { recipientEmail, subject, message } = req.body || {};

    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { product: true } }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const settings = await getEffectiveTenantSettings(prisma, order.tenant_id || 'doclaser');
    const targetEmail = recipientEmail || order.customer?.email;
    if (!targetEmail) {
      return res.status(400).json({ error: 'Keine Empfänger-E-Mail-Adresse für diesen Kunden hinterlegt.' });
    }

    // Generate ZUGFeRD PDF/A-3
    const result = await generateZUGFeRDPdf({ order, settings });
    const hasDownPayment = !!(order.down_payment && order.down_payment > 0);
    const docLabel = hasDownPayment ? 'Teilrechnung' : 'Rechnung';
    const invNumber = order.invoice_number || `RE-${order.id.slice(0, 8).toUpperCase()}`;

    const mailSubject = subject || `${docLabel} ${invNumber} von ${settings.briefkopf_company || 'Doc Laser GmbH'}`;
    const mailBody = message || `Sehr geehrte Damen und Herren,\n\nanbei erhalten Sie Ihre ${docLabel} ${invNumber} im elektronischen ZUGFeRD 2.5 / PDF/A-3 Format.\n\nMit freundlichen Grüßen,\n${settings.briefkopf_company || 'Doc Laser GmbH'}`;

    // Check if SMTP is configured in settings or environment
    const smtpHost = process.env.SMTP_HOST || settings.smtp_host;
    const smtpPort = parseInt(process.env.SMTP_PORT || settings.smtp_port || '587');
    const smtpUser = process.env.SMTP_USER || settings.smtp_user;
    const smtpPass = process.env.SMTP_PASS || settings.smtp_pass;
    const senderEmail = settings.briefkopf_email || process.env.SMTP_FROM || 'info@doclaser.de';

    if (smtpHost && smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass }
      });

      await transporter.sendMail({
        from: `"${settings.briefkopf_company || 'Doc Laser GmbH'}" <${senderEmail}>`,
        to: targetEmail,
        subject: mailSubject,
        text: mailBody,
        attachments: [
          {
            filename: result.filename,
            content: result.pdfBuffer,
            contentType: 'application/pdf'
          }
        ]
      });

      return res.json({
        success: true,
        sent: true,
        recipient: targetEmail,
        filename: result.filename,
        message: 'Rechnung wurde erfolgreich per E-Mail versendet.'
      });
    }

    // If SMTP is not yet configured, return the prepared details
    res.json({
      success: true,
      sent: false,
      notice: 'SMTP-Server ist nicht eingerichtet. Die E-Mail-Daten und der ZUGFeRD-Anhang wurden erfolgreich vorbereitet.',
      recipient: targetEmail,
      subject: mailSubject,
      filename: result.filename,
      fileSize: result.pdfBuffer.length
    });
  } catch (error: any) {
    console.error('Error sending invoice email:', error);
    res.status(500).json({ error: 'Fehler beim Versenden der E-Mail', details: error?.message });
  }
});

export default router;

