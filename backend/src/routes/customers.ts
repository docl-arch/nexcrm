import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = Router();

// Get all customers
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const customers = await prisma.customer.findMany({
      where: getTenantFilter(tenantId),
      orderBy: { createdAt: 'desc' },
      include: { assigned_user: true }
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
      country_code,
      email,
      phone,
      type,
      lead_status,
      reminder_date,
      contact_date,
      contact_status,
      whatsapp_sent,
      phone_called,
      phone_date,
      onsite_visit,
      onsite_visit_date,
      appointment_status,
      appointment_note,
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
      planned_purchase,
      reach_time,
      customer_description,
      financing_type,
      phone_verified,
      notes,
      salutation,
      customer_number,
      assigned_user_id,
      leitweg_id,
      is_commercial,
      legal_form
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
    const address = req.body.address || `${street || ''}\n${country_code ? country_code + '-' : ''}${zip || ''} ${city || ''}`.trim() || null;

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
        country_code: country_code !== undefined ? (country_code || null) : 'DE',
        salutation: salutation || null,
        customer_number: finalCustomerNumber || null,
        leitweg_id: leitweg_id || null,
        is_commercial: is_commercial || false,
        legal_form: legal_form || null,
        type: type || 'lead',
        lead_status,
        reminder_date: reminder_date ? new Date(reminder_date) : null,
        contact_date: contact_date ? new Date(contact_date) : null,
        contact_status,
        whatsapp_sent: whatsapp_sent !== undefined ? Boolean(whatsapp_sent) : undefined,
        phone_called: phone_called !== undefined ? Boolean(phone_called) : undefined,
        phone_date: phone_date ? new Date(phone_date) : null,
        onsite_visit: onsite_visit !== undefined ? Boolean(onsite_visit) : undefined,
        onsite_visit_date: onsite_visit_date ? new Date(onsite_visit_date) : null,
        appointment_status: appointment_status !== undefined ? (appointment_status || null) : undefined,
        appointment_note: appointment_note !== undefined ? (appointment_note || null) : undefined,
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
        planned_purchase: planned_purchase || null,
        reach_time: reach_time || null,
        customer_description: customer_description || null,
        financing_type: financing_type || null,
        phone_verified: phone_verified !== undefined ? Boolean(phone_verified) : false,
        notes: notes || null,
        assigned_user_id: assigned_user_id || null,
        tenant_id: req.body.tenant_id || getTenantId(req)
      }
    });
    res.json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating customer' });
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

// Bulk import customers/leads (CSV Import)
router.post('/import', async (req, res) => {
  try {
    const leads = req.body;
    if (!Array.isArray(leads)) {
      return res.status(400).json({ error: 'Payload must be an array of leads/customers' });
    }

    let importedCount = 0;
    const currentCount = await prisma.customer.count();

    for (let i = 0; i < leads.length; i++) {
      const item = leads[i];
      const isLead = (item.type || 'lead') === 'lead';
      const prefix = isLead ? 'LD-' : 'KD-';

      let candidate = item.customer_number || `${prefix}${10000 + currentCount + i + 1}`;
      let exists = await prisma.customer.findFirst({ where: { customer_number: candidate } });
      let retries = 0;
      while (exists && retries < 100) {
        candidate = `${prefix}${10000 + currentCount + i + 1 + Math.floor(Math.random() * 10000)}`;
        exists = await prisma.customer.findFirst({ where: { customer_number: candidate } });
        retries++;
      }

      const contact_person = item.contact_person || `${item.first_name || ''} ${item.last_name || ''}`.trim() || 'Unbekannt';
      const address = item.address || `${item.street || ''}\n${item.country_code ? item.country_code + '-' : ''}${item.zip || ''} ${item.city || ''}`.trim() || null;

      await prisma.customer.create({
        data: {
          type: item.type || 'lead',
          company_name: item.company_name || null,
          contact_person,
          first_name: item.first_name || null,
          last_name: item.last_name || null,
          email: item.email || null,
          phone: item.phone || null,
          street: item.street || null,
          zip: item.zip || null,
          city: item.city || null,
          country_code: item.country_code || 'DE',
          salutation: item.salutation || null,
          customer_number: candidate,
          address,
          fb_lead_id: item.fb_lead_id || null,
          ad_id: item.ad_id || null,
          ad_name: item.ad_name || null,
          adset_id: item.adset_id || null,
          adset_name: item.adset_name || null,
          campaign_id: item.campaign_id || null,
          campaign_name: item.campaign_name || null,
          form_id: item.form_id || null,
          form_name: item.form_name || null,
          is_organic: item.is_organic !== undefined ? Boolean(item.is_organic) : null,
          platform: item.platform || null,
          customer_description: item.customer_description || null,
          planned_purchase: item.planned_purchase || null,
          financing_type: item.financing_type || null,
          reach_time: item.reach_time || null,
          phone_verified: item.phone_verified !== undefined ? Boolean(item.phone_verified) : false,
          notes: item.notes || null,
          lead_status: item.lead_status || 'Neu',
          tenant_id: item.tenant_id || getTenantId(req),
          createdAt: item.createdAt ? new Date(item.createdAt) : undefined
        }
      });
      importedCount++;
    }

    res.json({ success: true, count: importedCount });
  } catch (error: any) {
    console.error('Error importing leads/customers:', error);
    res.status(500).json({ error: error.message || 'Error importing leads/customers' });
  }
});

// Get a single customer by ID
router.get('/:id', async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: { interactions: true, salesOrders: true, contracts: { include: { product: true } }, assigned_user: true }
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
      country_code,
      email,
      phone,
      type,
      lead_status,
      reminder_date,
      contact_date,
      contact_status,
      whatsapp_sent,
      phone_called,
      phone_date,
      onsite_visit,
      onsite_visit_date,
      appointment_status,
      appointment_note,
      salutation,
      customer_number,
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
      planned_purchase,
      reach_time,
      customer_description,
      financing_type,
      phone_verified,
      notes,
      assigned_user_id,
      leitweg_id,
      is_commercial,
      legal_form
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

    let contact_person = req.body.contact_person;
    if (contact_person === undefined) {
      if (first_name !== undefined || last_name !== undefined) {
        const fn = first_name !== undefined ? first_name : existingCustomer.first_name;
        const ln = last_name !== undefined ? last_name : existingCustomer.last_name;
        contact_person = `${fn || ''} ${ln || ''}`.trim() || existingCustomer.contact_person || 'Unbekannt';
      } else {
        contact_person = existingCustomer.contact_person;
      }
    } else if (!contact_person || contact_person.trim() === '') {
      const fn = first_name !== undefined ? first_name : existingCustomer.first_name;
      const ln = last_name !== undefined ? last_name : existingCustomer.last_name;
      contact_person = `${fn || ''} ${ln || ''}`.trim() || existingCustomer.company_name || 'Unbekannt';
    }

    const effectiveCountryCode = country_code !== undefined ? country_code : existingCustomer.country_code;
    let address = req.body.address;
    if (address === undefined) {
      if (street !== undefined || zip !== undefined || city !== undefined || country_code !== undefined) {
        const s = street !== undefined ? street : existingCustomer.street;
        const z = zip !== undefined ? zip : existingCustomer.zip;
        const c = city !== undefined ? city : existingCustomer.city;
        address = `${s || ''}\n${effectiveCountryCode ? effectiveCountryCode + '-' : ''}${z || ''} ${c || ''}`.trim() || null;
      } else {
        address = existingCustomer.address;
      }
    }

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
        country_code: country_code !== undefined ? (country_code || null) : undefined,
        salutation: salutation !== undefined ? (salutation || null) : undefined,
        customer_number: finalCustomerNumber !== undefined ? (finalCustomerNumber || null) : undefined,
        type,
        lead_status,
        reminder_date: reminder_date ? new Date(reminder_date) : null,
        contact_date: contact_date ? new Date(contact_date) : null,
        contact_status,
        whatsapp_sent: whatsapp_sent !== undefined ? Boolean(whatsapp_sent) : undefined,
        phone_called: phone_called !== undefined ? Boolean(phone_called) : undefined,
        phone_date: phone_date !== undefined ? (phone_date ? new Date(phone_date) : null) : undefined,
        onsite_visit: onsite_visit !== undefined ? Boolean(onsite_visit) : undefined,
        onsite_visit_date: onsite_visit_date !== undefined ? (onsite_visit_date ? new Date(onsite_visit_date) : null) : undefined,
        appointment_status: appointment_status !== undefined ? (appointment_status || null) : undefined,
        appointment_note: appointment_note !== undefined ? (appointment_note || null) : undefined,
        fb_lead_id: fb_lead_id !== undefined ? (fb_lead_id || null) : undefined,
        ad_id: ad_id !== undefined ? (ad_id || null) : undefined,
        ad_name: ad_name !== undefined ? (ad_name || null) : undefined,
        adset_id: adset_id !== undefined ? (adset_id || null) : undefined,
        adset_name: adset_name !== undefined ? (adset_name || null) : undefined,
        campaign_id: campaign_id !== undefined ? (campaign_id || null) : undefined,
        campaign_name: campaign_name !== undefined ? (campaign_name || null) : undefined,
        form_id: form_id !== undefined ? (form_id || null) : undefined,
        form_name: form_name !== undefined ? (form_name || null) : undefined,
        is_organic: is_organic !== undefined ? Boolean(is_organic) : undefined,
        platform: platform !== undefined ? (platform || null) : undefined,
        customer_description: customer_description !== undefined ? (customer_description || null) : undefined,
        planned_purchase: planned_purchase !== undefined ? (planned_purchase || null) : undefined,
        financing_type: financing_type !== undefined ? (financing_type || null) : undefined,
        reach_time: reach_time !== undefined ? (reach_time || null) : undefined,
        phone_verified: phone_verified !== undefined ? Boolean(phone_verified) : undefined,
        notes: notes !== undefined ? (notes || null) : undefined,
        assigned_user_id: assigned_user_id !== undefined ? (assigned_user_id || null) : undefined,
        leitweg_id: leitweg_id !== undefined ? (leitweg_id || null) : undefined,
        is_commercial: is_commercial !== undefined ? Boolean(is_commercial) : undefined,
        legal_form: legal_form !== undefined ? (legal_form || null) : undefined,
        tenant_id: req.body.tenant_id !== undefined ? req.body.tenant_id : undefined
      }
    });
    res.json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating customer' });
  }
});

export default router;
