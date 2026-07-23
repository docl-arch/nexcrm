import { Router } from 'express';
import { prisma } from '../index';
import axios from 'axios';

const router = Router();

// Tokens are now fetched dynamically from settings

// 1. Webhook Verification (GET)
// Meta (Instagram) calls this when setting up the Webhook in the Developer Portal
router.get('/instagram', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    const verifyTokenSetting = await prisma.setting.findUnique({ where: { key: 'meta_verify_token' } });
    const IG_VERIFY_TOKEN = verifyTokenSetting?.value || '0815_ig_leads';

    if (mode === 'subscribe' && token === IG_VERIFY_TOKEN) {
      console.log('Instagram Webhook verified successfully!');
      return res.status(200).send(challenge);
    } else {
      console.warn('Instagram Webhook verification failed: Token mismatch.');
      return res.sendStatus(403);
    }
  }
  return res.sendStatus(400);
});

// 2. Webhook Event Handling (POST)
// Meta calls this when a new Instagram lead is submitted
router.post('/instagram', async (req, res) => {
  const body = req.body;

  console.log('Received Webhook call from Instagram:', JSON.stringify(body, null, 2));

  if (body.object === 'instagram' || body.object === 'page') {
    try {
      for (const entry of body.entry) {
        // Instagram Lead Ads send changes similarly to FB page changes
        const changes = entry.changes || [];
        for (const change of changes) {
          if (change.field === 'leadgen') {
            const leadgenId = change.value.leadgen_id;
            const formId = change.value.form_id;

            console.log(`Processing Instagram Lead: ${leadgenId} from Form: ${formId}`);

            let leadData = {
              name: `IG Lead #${leadgenId.substring(0, 6)}`,
              email: `ig_lead_${leadgenId}@instagram-leads.com`,
              phone: 'Keine Angabe'
            };

            // If Access Token is provided, fetch details from Meta Graph API
            const accessTokenSetting = await prisma.setting.findUnique({ where: { key: 'meta_access_token' } });
            const IG_PAGE_ACCESS_TOKEN = accessTokenSetting?.value || '';

            if (IG_PAGE_ACCESS_TOKEN) {
              try {
                const fbResponse = await axios.get(
                  `https://graph.facebook.com/v18.0/${leadgenId}?access_token=${IG_PAGE_ACCESS_TOKEN}`
                );
                
                const fieldData = fbResponse.data.field_data;
                if (Array.isArray(fieldData)) {
                  const emailField = fieldData.find((f: any) => f.name === 'email');
                  const nameField = fieldData.find((f: any) => f.name === 'full_name');
                  const phoneField = fieldData.find((f: any) => f.name === 'phone_number');

                  if (emailField) leadData.email = emailField.values[0];
                  if (nameField) leadData.name = nameField.values[0];
                  if (phoneField) leadData.phone = phoneField.values[0];
                }
              } catch (apiError) {
                console.error('Failed to fetch IG lead details from Graph API, using placeholder instead:', apiError);
              }
            }

            const count = await prisma.customer.count();
            let generated = `LD-${10000 + count + 1}`;
            let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
            let retries = 0;
            while (exists && retries < 10) {
              generated = `LD-${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
              exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
              retries++;
            }

            // Create lead in the database
            await prisma.customer.create({
              data: {
                type: 'lead',
                customer_number: generated,
                company_name: `Instagram Lead Ad (Form: ${formId})`,
                contact_person: leadData.name,
                email: leadData.email,
                phone: leadData.phone,
                address: `Instagram Lead-ID: ${leadgenId}`
              }
            });

            console.log(`Successfully imported IG Lead: ${leadData.name}`);
          }
        }
      }
      return res.status(200).send('EVENT_RECEIVED');
    } catch (error) {
      console.error('Error processing Instagram webhook event:', error);
      return res.status(500).json({ error: 'Error processing webhook' });
    }
  }

  return res.sendStatus(404);
});

// 3. Webhook Simulation endpoint for local development testing
router.post('/simulate-instagram-lead', async (req, res) => {
  try {
    const { name, email, phone, formId } = req.body;
    const fakeLeadgenId = 'ig_fake_' + Math.random().toString(36).substr(2, 9);
    
    const count = await prisma.customer.count();
    let generated = `LD-${10000 + count + 1}`;
    let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
    let retries = 0;
    while (exists && retries < 10) {
      generated = `LD-${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
      exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
      retries++;
    }

    await prisma.customer.create({
      data: {
        type: 'lead',
        customer_number: generated,
        company_name: `Simulierter IG Lead (Form: ${formId || 'IG_Promo_Form'})`,
        contact_person: name || 'Max Mustermann',
        email: email || 'max@instagram-user.de',
        phone: phone || '+49 152 9876543',
        address: `Instagram Simuliert (ID: ${fakeLeadgenId})`
      }
    });

    res.json({ success: true, leadgen_id: fakeLeadgenId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error simulating Instagram lead' });
  }
});

// 4. Instagram Leads Direct Sync endpoint
router.post('/instagram/sync', async (req, res) => {
  const { accessToken, pageId } = req.body;
  if (!accessToken || !pageId) {
    return res.status(400).json({ error: 'Access Token und Page ID sind erforderlich.' });
  }

  try {
    console.log(`Starting Meta Graph API sync for Page ID: ${pageId}`);
    
    // Get all Leadgen Forms for the Page
    const formsResponse = await axios.get(
      `https://graph.facebook.com/v18.0/${pageId}/leadgen_forms?access_token=${accessToken}`
    );
    
    const forms = formsResponse.data.data || [];
    console.log(`Found ${forms.length} lead forms.`);
    
    let totalImported = 0;
    
    // Fetch leads for each form
    for (const form of forms) {
      const formId = form.id;
      const formName = form.name;
      
      const leadsResponse = await axios.get(
        `https://graph.facebook.com/v18.0/${formId}/leads?access_token=${accessToken}`
      );
      
      const leads = leadsResponse.data.data || [];
      console.log(`Found ${leads.length} leads in form ${formName} (${formId}).`);
      
      for (const lead of leads) {
        const leadId = lead.id;
        const fieldData = lead.field_data || [];
        
        let name = `IG Lead #${leadId.substring(0, 6)}`;
        let email = `ig_lead_${leadId}@instagram-leads.com`;
        let phone = 'Keine Angabe';
        
        const emailField = fieldData.find((f: any) => f.name === 'email');
        const nameField = fieldData.find((f: any) => f.name === 'full_name');
        const phoneField = fieldData.find((f: any) => f.name === 'phone_number');

        if (emailField && emailField.values?.[0]) email = emailField.values[0];
        if (nameField && nameField.values?.[0]) name = nameField.values[0];
        if (phoneField && phoneField.values?.[0]) phone = phoneField.values[0];

        // Check if lead already exists in DB
        const existing = await prisma.customer.findFirst({
          where: {
            address: {
              contains: leadId
            }
          }
        });

        if (!existing) {
          const count = await prisma.customer.count();
          let generated = `LD-${10000 + count + 1}`;
          let exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
          let retries = 0;
          while (exists && retries < 10) {
            generated = `LD-${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
            exists = await prisma.customer.findFirst({ where: { customer_number: generated } });
            retries++;
          }

          await prisma.customer.create({
            data: {
              type: 'lead',
              customer_number: generated,
              company_name: `Instagram Lead Ad (Form: ${formName || formId})`,
              contact_person: name,
              email: email,
              phone: phone,
              address: `Instagram Lead-ID: ${leadId}`
            }
          });
          totalImported++;
        }
      }
    }
    
    res.json({ success: true, count: totalImported });
  } catch (error: any) {
    const errorMsg = error.response?.data?.error?.message || error.message;
    console.error('Meta Graph API Sync Error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Fehler beim Synchronisieren mit Meta.', 
      details: errorMsg
    });
  }
});

export default router;
