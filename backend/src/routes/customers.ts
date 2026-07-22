import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all customers
router.get('/', async (req, res) => {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(customers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching customers' });
  }
});

// Create a new customer
router.post('/', async (req, res) => {
  try {
    const {
      company_name,
      first_name,
      last_name,
      street,
      zip,
      city,
      email,
      phone,
      type,
      lead_status,
      reminder_date,
      contact_date,
      contact_status,
      whatsapp_sent,
      fb_lead_id,
      ad_id,
      ad_name,
      adset_id,
      adset_name,
      campaign_id,
      campaign_name,
      form_id,
      form_name,
      is_organic,
      platform,
      salutation,
      customer_number
    } = req.body;

    let finalCustomerNumber = customer_number;
    if (finalCustomerNumber && finalCustomerNumber.trim() !== '') {
      const exists = await prisma.customer.findFirst({ where: { customer_number: finalCustomerNumber } });
      if (exists) {
        return res.status(400).json({ error: 'Diese Nummer existiert bereits.' });
      }
    } else {
      const isLead = (type || 'lead') === 'lead';
      const prefix = isLead ? 'LD-' : 'KD-';
      const count = await prisma.customer.count();
      let generated = `${prefix}${10000 + count + 1}`;
      let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
      let retries = 0;
      while (exists && retries < 10) {
        generated = `${prefix}${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
        exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
        retries++;
      }
      finalCustomerNumber = generated;
    }

    const contact_person = req.body.contact_person || `${first_name || ''} ${last_name || ''}`.trim() || 'Unbekannt';
    const address = req.body.address || `${street || ''}\n${zip || ''} ${city || ''}`.trim() || null;

    const customer = await prisma.customer.create({
      data: {
        company_name,
        contact_person,
        email,
        phone,
        address,
        first_name: first_name || null,
        last_name: last_name || null,
        street: street || null,
        zip: zip || null,
        city: city || null,
        salutation: salutation || null,
        customer_number: finalCustomerNumber || null,
        type: type || 'lead',
        lead_status,
        reminder_date: reminder_date ? new Date(reminder_date) : null,
        contact_date: contact_date ? new Date(contact_date) : null,
        contact_status,
        whatsapp_sent: whatsapp_sent !== undefined ? Boolean(whatsapp_sent) : undefined,
        fb_lead_id,
        ad_id,
        ad_name,
        adset_id,
        adset_name,
        campaign_id,
        campaign_name,
        form_id,
        form_name,
        is_organic,
        platform
      }
    });
    res.json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating customer' });
  }
});

// Import multiple customers (e.g. from CSV)
router.post('/import', async (req, res) => {
  try {
    const leads = req.body;
    if (!Array.isArray(leads)) {
      return res.status(400).json({ error: 'Expected an array of leads' });
    }

    let importedCount = 0;
    
    for (const lead of leads) {
      // Skip if we already have this fb_lead_id
      if (lead.fb_lead_id) {
        const existing = await prisma.customer.findFirst({
          where: { fb_lead_id: lead.fb_lead_id }
        });
        if (existing) continue;
      }
      
      if (!lead.customer_number || lead.customer_number.trim() === '') {
        const isLead = (lead.type || 'lead') === 'lead';
        const prefix = isLead ? 'LD-' : 'KD-';
        const count = await prisma.customer.count();
        let generated = `${prefix}${10000 + count + 1}`;
        let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
        let retries = 0;
        while (exists && retries < 10) {
          generated = `${prefix}${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
          exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
          retries++;
        }
        lead.customer_number = generated;
      }

      await prisma.customer.create({
        data: lead
      });
      importedCount++;
    }

    res.json({ success: true, count: importedCount });
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ error: 'Error importing leads' });
  }
});

// Bulk delete customers
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Ungültige IDs' });
    }

    await prisma.$transaction([
      prisma.card.deleteMany({ where: { related_customer_id: { in: ids } } }),
      prisma.interaction.deleteMany({ where: { customer_id: { in: ids } } }),
      prisma.salesOrder.deleteMany({ where: { customer_id: { in: ids } } }),
      prisma.customer.deleteMany({ where: { id: { in: ids } } })
    ]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error bulk deleting customers' });
  }
});

// Bulk update customers/leads
router.post('/bulk-update', async (req, res) => {
  try {
    const { ids, data } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Ungültige IDs' });
    }

    const updateData: any = {};
    if (data.lead_status !== undefined) updateData.lead_status = data.lead_status;
    if (data.platform !== undefined) updateData.platform = data.platform;
    if (data.contact_status !== undefined) updateData.contact_status = data.contact_status;

    await prisma.customer.updateMany({
      where: { id: { in: ids } },
      data: updateData
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error bulk updating customers' });
  }
});

// Get a single customer by ID
router.get('/:id', async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: { interactions: true, salesOrders: true, contracts: { include: { product: true } } }
    });
    if (customer) {
      res.json(customer);
    } else {
      res.status(404).json({ error: 'Customer not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Error fetching customer' });
  }
});

// Delete a customer
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.$transaction([
      prisma.card.deleteMany({ where: { related_customer_id: id } }),
      prisma.interaction.deleteMany({ where: { customer_id: id } }),
      prisma.salesOrder.deleteMany({ where: { customer_id: id } }),
      prisma.customer.delete({ where: { id } })
    ]);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting customer' });
  }
});

// Update a customer
router.put('/:id', async (req, res) => {
  try {
    const {
      company_name,
      first_name,
      last_name,
      street,
      zip,
      city,
      email,
      phone,
      type,
      lead_status,
      reminder_date,
      contact_date,
      contact_status,
      whatsapp_sent,
      salutation,
      customer_number,
      platform,
      form_name
    } = req.body;

    const existingCustomer = await prisma.customer.findUnique({
      where: { id: req.params.id }
    });

    if (!existingCustomer) {
      return res.status(404).json({ error: 'Kunde nicht gefunden.' });
    }

    let finalCustomerNumber = customer_number;

    // Auto-migrate number prefix if type changes
    if (type && type !== existingCustomer.type) {
      const wasLead = existingCustomer.type === 'lead';
      const isNowLead = type === 'lead';

      if (!customer_number) {
        const currentNum = existingCustomer.customer_number || '';
        if (isNowLead && (currentNum.startsWith('KD-') || currentNum === '')) {
          const count = await prisma.customer.count();
          let generated = `LD-${10000 + count + 1}`;
          let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
          let retries = 0;
          while (exists && retries < 10) {
            generated = `LD-${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
            exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
            retries++;
          }
          finalCustomerNumber = generated;
        } else if (!isNowLead && (currentNum.startsWith('LD-') || currentNum === '')) {
          const count = await prisma.customer.count();
          let generated = `KD-${10000 + count + 1}`;
          let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
          let retries = 0;
          while (exists && retries < 10) {
            generated = `KD-${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
            exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
            retries++;
          }
          finalCustomerNumber = generated;
        }
      }
    }

    if (finalCustomerNumber && finalCustomerNumber !== existingCustomer.customer_number) {
      const exists = await prisma.customer.findFirst({
        where: { customer_number: finalCustomerNumber }
      });
      if (exists) {
        return res.status(400).json({ error: 'Diese Nummer existiert bereits.' });
      }
    }

    const contact_person = req.body.contact_person || `${first_name || ''} ${last_name || ''}`.trim() || 'Unbekannt';
    const address = req.body.address || `${street || ''}\n${zip || ''} ${city || ''}`.trim() || null;

    const customer = await prisma.customer.update({
      where: { id: req.params.id },
      data: { 
        company_name, 
        contact_person, 
        email, 
        phone, 
        address,
        first_name: first_name !== undefined ? (first_name || null) : undefined,
        last_name: last_name !== undefined ? (last_name || null) : undefined,
        street: street !== undefined ? (street || null) : undefined,
        zip: zip !== undefined ? (zip || null) : undefined,
        city: city !== undefined ? (city || null) : undefined,
        salutation: salutation !== undefined ? (salutation || null) : undefined,
        customer_number: finalCustomerNumber !== undefined ? (finalCustomerNumber || null) : undefined,
        type,
        lead_status,
        reminder_date: reminder_date ? new Date(reminder_date) : null,
        contact_date: contact_date ? new Date(contact_date) : null,
        contact_status,
        whatsapp_sent: whatsapp_sent !== undefined ? Boolean(whatsapp_sent) : undefined,
        platform: platform !== undefined ? (platform || null) : undefined,
        form_name: form_name !== undefined ? (form_name || null) : undefined
      }
    });
    res.json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating customer' });
  }
});

export default router;
