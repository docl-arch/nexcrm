import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = Router();

// Get all contracts
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const contracts = await prisma.contract.findMany({
      where: getTenantFilter(tenantId),
      include: {
        customer: true,
        product: true,
        assigned_user: { select: { id: true, name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(contracts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching contracts' });
  }
});

// Get single contract
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const contract = await prisma.contract.findUnique({
      where: { id },
      include: {
        customer: true,
        product: true,
        assigned_user: { select: { id: true, name: true, email: true } }
      }
    });
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }
    res.json(contract);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching contract' });
  }
});

// Create a new contract
router.post('/', async (req, res) => {
  try {
    const {
      title,
      contract_number,
      customer_id,
      start_date,
      end_date,
      amount,
      status,
      assigned_user_id,
      file_path,
      notes,
      contract_type,
      product_id,
      salutation_kundendaten,
      first_name_kundendaten,
      street_kundendaten,
      zip_kundendaten,
      city_kundendaten,
      serial_number,
      warranty,
      device_condition,
      rental_duration,
      included_shots,
      company_name_gewerbe,
      dob_gewerbe,
      last_name_gewerbe,
      first_name_gewerbe,
      street_gewerbe,
      zip_ort_gewerbe,
      phone_gewerbe,
      mobile_gewerbe,
      installment_duration,
      down_payment,
      delivery_days,
      email_gewerbe,
      country_gewerbe,
      monthly_rent,
      deposit,
      guarantor_last_name,
      guarantor_first_name,
      guarantor_dob,
      guarantor_street,
      guarantor_zip_ort,
      guarantor_phone,
      guarantor_email,
      additional_products,
      zubehoer_text,
      gifts_json,
      template_snapshot,
      is_finalized,
      quantity
    } = req.body;

    if (!title || !contract_number || !customer_id || !start_date) {
      return res.status(400).json({ error: 'Titel, Vertragsnummer, Kunde und Startdatum sind erforderlich.' });
    }

    // Check unique contract_number
    const existing = await prisma.contract.findUnique({
      where: { contract_number }
    });
    if (existing) {
      return res.status(400).json({ error: 'Eine Vereinbarung mit dieser Vertragsnummer existiert bereits.' });
    }

    const contract = await prisma.contract.create({
      data: {
        title,
        contract_number,
        customer_id,
        start_date: new Date(start_date),
        end_date: end_date ? new Date(end_date) : null,
        amount: parseFloat(amount) || 0,
        status: status || 'Entwurf',
        assigned_user_id: assigned_user_id || null,
        file_path: file_path || null,
        notes: notes || null,
        contract_type: contract_type || 'Kaufvertrag',
        product_id: product_id || null,
        additional_products: additional_products || null,
        zubehoer_text: zubehoer_text || null,
        gifts_json: gifts_json ? (typeof gifts_json === 'string' ? gifts_json : JSON.stringify(gifts_json)) : null,
        salutation_kundendaten: salutation_kundendaten || null,
        first_name_kundendaten: first_name_kundendaten || null,
        street_kundendaten: street_kundendaten || null,
        zip_kundendaten: zip_kundendaten || null,
        city_kundendaten: city_kundendaten || null,
        serial_number: serial_number || null,
        warranty: warranty || null,
        device_condition: device_condition || 'neu / unbenutzt',
        rental_duration: rental_duration || null,
        included_shots: included_shots || null,
        company_name_gewerbe: company_name_gewerbe || null,
        dob_gewerbe: dob_gewerbe || null,
        last_name_gewerbe: last_name_gewerbe || null,
        first_name_gewerbe: first_name_gewerbe || null,
        street_gewerbe: street_gewerbe || null,
        zip_ort_gewerbe: zip_ort_gewerbe || null,
        phone_gewerbe: phone_gewerbe || null,
        mobile_gewerbe: mobile_gewerbe || null,
        email_gewerbe: email_gewerbe || null,
        country_gewerbe: country_gewerbe || null,
        monthly_rent: monthly_rent ? parseFloat(monthly_rent) : null,
        deposit: deposit ? parseFloat(deposit) : null,
        guarantor_last_name: guarantor_last_name || null,
        guarantor_first_name: guarantor_first_name || null,
        guarantor_dob: guarantor_dob || null,
        guarantor_street: guarantor_street || null,
        guarantor_zip_ort: guarantor_zip_ort || null,
        guarantor_phone: guarantor_phone || null,
        guarantor_email: guarantor_email || null,
        installment_duration: (installment_duration !== undefined && installment_duration !== null && installment_duration !== '') ? parseInt(installment_duration) : null,
        down_payment: (down_payment !== undefined && down_payment !== null && down_payment !== '') ? parseFloat(down_payment) : null,
        delivery_days: (delivery_days !== undefined && delivery_days !== null && delivery_days !== "") ? parseInt(delivery_days) : null,
        quantity: (quantity !== undefined && quantity !== null && quantity !== '') ? parseInt(quantity) : 1,
        template_snapshot: template_snapshot ? (typeof template_snapshot === 'string' ? template_snapshot : JSON.stringify(template_snapshot)) : null,
        is_finalized: is_finalized === true,
        tenant_id: req.body.tenant_id || getTenantId(req)
      },
      include: { customer: true, product: true, assigned_user: { select: { id: true, name: true, email: true } } }
    });

    res.json(contract);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating contract' });
  }
});

// Update a contract
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      contract_number,
      customer_id,
      start_date,
      end_date,
      amount,
      status,
      assigned_user_id,
      file_path,
      notes,
      contract_type,
      product_id,
      salutation_kundendaten,
      first_name_kundendaten,
      street_kundendaten,
      zip_kundendaten,
      city_kundendaten,
      serial_number,
      warranty,
      device_condition,
      rental_duration,
      included_shots,
      company_name_gewerbe,
      dob_gewerbe,
      last_name_gewerbe,
      first_name_gewerbe,
      street_gewerbe,
      zip_ort_gewerbe,
      phone_gewerbe,
      mobile_gewerbe,
      installment_duration,
      down_payment,
      delivery_days,
      email_gewerbe,
      country_gewerbe,
      monthly_rent,
      deposit,
      guarantor_last_name,
      guarantor_first_name,
      guarantor_dob,
      guarantor_street,
      guarantor_zip_ort,
      guarantor_phone,
      guarantor_email,
      additional_products,
      zubehoer_text,
      gifts_json,
      template_snapshot,
      is_finalized,
      quantity
    } = req.body;

    const existingContract = await prisma.contract.findUnique({
      where: { id }
    });
    if (!existingContract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    // Check unique contract_number if changed
    if (contract_number && contract_number !== existingContract.contract_number) {
      const existing = await prisma.contract.findUnique({
        where: { contract_number }
      });
      if (existing) {
        return res.status(400).json({ error: 'Eine Vereinbarung mit dieser Vertragsnummer existiert bereits.' });
      }
    }

    const contract = await prisma.contract.update({
      where: { id },
      data: {
        title: title !== undefined ? title : undefined,
        contract_number: contract_number !== undefined ? contract_number : undefined,
        customer_id: customer_id !== undefined ? customer_id : undefined,
        start_date: start_date ? new Date(start_date) : undefined,
        end_date: end_date === null ? null : (end_date ? new Date(end_date) : undefined),
        amount: amount !== undefined ? parseFloat(amount) : undefined,
        status: status !== undefined ? status : undefined,
        assigned_user_id: assigned_user_id !== undefined ? (assigned_user_id || null) : undefined,
        file_path: file_path !== undefined ? file_path : undefined,
        notes: notes !== undefined ? notes : undefined,
        contract_type: contract_type !== undefined ? contract_type : undefined,
        product_id: product_id !== undefined ? (product_id || null) : undefined,
        additional_products: additional_products !== undefined ? (additional_products || null) : undefined,
        zubehoer_text: zubehoer_text !== undefined ? (zubehoer_text || null) : undefined,
        gifts_json: gifts_json !== undefined ? (gifts_json ? (typeof gifts_json === 'string' ? gifts_json : JSON.stringify(gifts_json)) : null) : undefined,
        salutation_kundendaten: salutation_kundendaten !== undefined ? (salutation_kundendaten || null) : undefined,
        first_name_kundendaten: first_name_kundendaten !== undefined ? (first_name_kundendaten || null) : undefined,
        street_kundendaten: street_kundendaten !== undefined ? (street_kundendaten || null) : undefined,
        zip_kundendaten: zip_kundendaten !== undefined ? (zip_kundendaten || null) : undefined,
        city_kundendaten: city_kundendaten !== undefined ? (city_kundendaten || null) : undefined,
        serial_number: serial_number !== undefined ? (serial_number || null) : undefined,
        warranty: warranty !== undefined ? (warranty || null) : undefined,
        device_condition: device_condition !== undefined ? (device_condition || null) : undefined,
        rental_duration: rental_duration !== undefined ? (rental_duration || null) : undefined,
        included_shots: included_shots !== undefined ? (included_shots || null) : undefined,
        company_name_gewerbe: company_name_gewerbe !== undefined ? (company_name_gewerbe || null) : undefined,
        dob_gewerbe: dob_gewerbe !== undefined ? (dob_gewerbe || null) : undefined,
        last_name_gewerbe: last_name_gewerbe !== undefined ? (last_name_gewerbe || null) : undefined,
        first_name_gewerbe: first_name_gewerbe !== undefined ? (first_name_gewerbe || null) : undefined,
        street_gewerbe: street_gewerbe !== undefined ? (street_gewerbe || null) : undefined,
        zip_ort_gewerbe: zip_ort_gewerbe !== undefined ? (zip_ort_gewerbe || null) : undefined,
        phone_gewerbe: phone_gewerbe !== undefined ? (phone_gewerbe || null) : undefined,
        mobile_gewerbe: mobile_gewerbe !== undefined ? (mobile_gewerbe || null) : undefined,
        email_gewerbe: email_gewerbe !== undefined ? (email_gewerbe || null) : undefined,
        country_gewerbe: country_gewerbe !== undefined ? (country_gewerbe || null) : undefined,
        monthly_rent: monthly_rent !== undefined ? (monthly_rent ? parseFloat(monthly_rent) : null) : undefined,
        deposit: deposit !== undefined ? (deposit ? parseFloat(deposit) : null) : undefined,
        guarantor_last_name: guarantor_last_name !== undefined ? (guarantor_last_name || null) : undefined,
        guarantor_first_name: guarantor_first_name !== undefined ? (guarantor_first_name || null) : undefined,
        guarantor_dob: guarantor_dob !== undefined ? (guarantor_dob || null) : undefined,
        guarantor_street: guarantor_street !== undefined ? (guarantor_street || null) : undefined,
        guarantor_zip_ort: guarantor_zip_ort !== undefined ? (guarantor_zip_ort || null) : undefined,
        guarantor_phone: guarantor_phone !== undefined ? (guarantor_phone || null) : undefined,
        guarantor_email: guarantor_email !== undefined ? (guarantor_email || null) : undefined,
        installment_duration: installment_duration !== undefined ? (installment_duration !== null && installment_duration !== '' ? parseInt(installment_duration) : null) : undefined,
        down_payment: down_payment !== undefined ? (down_payment !== null && down_payment !== '' ? parseFloat(down_payment) : null) : undefined,
        delivery_days: delivery_days !== undefined ? (delivery_days !== null && delivery_days !== "" ? parseInt(delivery_days) : null) : undefined,
        quantity: quantity !== undefined ? (quantity !== null && quantity !== '' ? parseInt(quantity) : 1) : undefined,
        template_snapshot: template_snapshot !== undefined ? (template_snapshot ? (typeof template_snapshot === 'string' ? template_snapshot : JSON.stringify(template_snapshot)) : null) : undefined,
        is_finalized: is_finalized !== undefined ? is_finalized === true : undefined
      },
      include: { customer: true, product: true, assigned_user: { select: { id: true, name: true, email: true } } }
    });

    res.json(contract);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating contract' });
  }
});

// Delete a contract
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.contract.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting contract' });
  }
});

// Generate invoice from contract
router.post('/:id/invoice', async (req, res) => {
  try {
    const { id } = req.params;
    const contract = await prisma.contract.findUnique({
      where: { id },
      include: { product: true }
    });

    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    const isRental = !!(contract.monthly_rent && contract.monthly_rent > 0);
    const mainQty = contract.quantity && contract.quantity > 0 ? contract.quantity : 1;

    let mainUnitPrice = 0;
    if (isRental) {
      mainUnitPrice = Math.round(((contract.monthly_rent || 0) + Number.EPSILON) * 100) / 100;
    } else if (contract.amount && contract.amount > 0) {
      mainUnitPrice = Math.round(((contract.amount / mainQty) + Number.EPSILON) * 100) / 100;
    } else if (contract.product?.price) {
      mainUnitPrice = Math.round(((contract.product.price) + Number.EPSILON) * 100) / 100;
    }

    // Name vom Produkt dahinter die passende VTR-Nummer
    const cleanProdName = contract.product?.name || (contract.title ? contract.title.replace(/^(?:Kaufvertrag|Ratenkaufvertrag|Mietvertrag|Leasing)\s*-\s*/i, '').replace(new RegExp(`\\b${contract.contract_number}\\b`, 'i'), '').trim() : '') || 'Produkt';
    const mainItemName = `${cleanProdName} - ${contract.contract_number}`;

    const itemsToCreate: any[] = [{
      product_id: contract.product_id,
      name_override: mainItemName,
      quantity: mainQty,
      unit_price: mainUnitPrice,
      discount_percent: 0,
      serial_number: contract.serial_number || null,
      warranty_period: contract.warranty || null
    }];

    let totalAmount = Math.round((mainUnitPrice * mainQty + Number.EPSILON) * 100) / 100;

    // Zusatzprodukte aus dem Vertrag hinzufügen
    if (contract.additional_products) {
      try {
        const addProds = JSON.parse(contract.additional_products);
        if (Array.isArray(addProds)) {
          for (const ap of addProds) {
            let apProdName = ap.name;
            const apProductId = ap.productId || ap.product_id || null;
            if (apProductId) {
              const p = await prisma.product.findUnique({ where: { id: apProductId } });
              if (p) {
                apProdName = p.name;
              }
            }
            const finalApName = apProdName || 'Zusatzartikel';
            const apQty = ap.quantity && ap.quantity > 0 ? parseInt(ap.quantity) : 1;
            const apPrice = ap.isGift ? 0 : Math.round(((parseFloat(ap.price) || 0) + Number.EPSILON) * 100) / 100;

            itemsToCreate.push({
              product_id: apProductId,
              name_override: `${finalApName} - ${contract.contract_number}`,
              quantity: apQty,
              unit_price: apPrice,
              discount_percent: 0,
              serial_number: ap.serialNumber || null
            });
            totalAmount = Math.round((totalAmount + (apPrice * apQty) + Number.EPSILON) * 100) / 100;
          }
        }
      } catch (err) {
        console.error('Error parsing additional_products in contract invoice generation', err);
      }
    }

    const contractTypeLabel = contract.contract_type === 'Ratenkaufvertrag'
      ? 'Ratenkaufvertrag'
      : (contract.contract_type === 'Mietvertrag' ? 'Mietvertrag' : (contract.contract_type === 'Leasing' ? 'Leasingvertrag' : 'Kaufvertrag'));

    const tenant = contract.tenant_id || getTenantId(req) || 'doclaser';

    // Transaction for atomic invoice number assignment and sales order creation
    const salesOrder = await prisma.$transaction(async (tx) => {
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

      const now = new Date();
      return await tx.salesOrder.create({
        data: {
          customer_id: contract.customer_id,
          status: 'invoice',
          invoice_number: invoiceNumber,
          invoice_date: now,
          tenant_id: tenant,
          is_gross_prices: false,
          order_date: now,
          contract_number: contract.contract_number,
          intro_text: `Rechnung zu ${contractTypeLabel} ${contract.contract_number}`,
          payment_terms: 'Zahlbar sofort, rein netto',
          footer_text: 'Vielen Dank für das Vertrauen in unsere Geräte und die gute Zusammenarbeit.',
          down_payment: contract.down_payment || 0,
          payment_status: (contract.down_payment && contract.down_payment > 0) ? 'angezahlt' : 'offen',
          payment_date: (contract.down_payment && contract.down_payment > 0) ? now : null,
          totalAmount,
          items: {
            create: itemsToCreate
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
    });

    res.json(salesOrder);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error generating invoice' });
  }
});

export default router;
