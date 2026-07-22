import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all contracts
router.get('/', async (req, res) => {
  try {
    const contracts = await prisma.contract.findMany({
      include: {
        customer: true,
        product: true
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
      include: { customer: true, product: true }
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
      additional_products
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
        file_path: file_path || null,
        notes: notes || null,
        contract_type: contract_type || 'Kaufvertrag',
        product_id: product_id || null,
        additional_products: additional_products || null,
        salutation_kundendaten: salutation_kundendaten || null,
        first_name_kundendaten: first_name_kundendaten || null,
        street_kundendaten: street_kundendaten || null,
        zip_kundendaten: zip_kundendaten || null,
        city_kundendaten: city_kundendaten || null,
        serial_number: serial_number || null,
        warranty: warranty || null,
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
        guarantor_email: guarantor_email || null
      },
      include: { customer: true, product: true }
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
      additional_products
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
        file_path: file_path !== undefined ? file_path : undefined,
        notes: notes !== undefined ? notes : undefined,
        contract_type: contract_type !== undefined ? contract_type : undefined,
        product_id: product_id !== undefined ? (product_id || null) : undefined,
        additional_products: additional_products !== undefined ? (additional_products || null) : undefined,
        salutation_kundendaten: salutation_kundendaten !== undefined ? (salutation_kundendaten || null) : undefined,
        first_name_kundendaten: first_name_kundendaten !== undefined ? (first_name_kundendaten || null) : undefined,
        street_kundendaten: street_kundendaten !== undefined ? (street_kundendaten || null) : undefined,
        zip_kundendaten: zip_kundendaten !== undefined ? (zip_kundendaten || null) : undefined,
        city_kundendaten: city_kundendaten !== undefined ? (city_kundendaten || null) : undefined,
        serial_number: serial_number !== undefined ? (serial_number || null) : undefined,
        warranty: warranty !== undefined ? (warranty || null) : undefined,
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
        guarantor_email: guarantor_email !== undefined ? (guarantor_email || null) : undefined
      },
      include: { customer: true, product: true }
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

export default router;
