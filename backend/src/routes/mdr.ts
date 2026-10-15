import { Router } from 'express';
import { prisma } from '../index';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { generateInspectionPdf, InspectionChecklistItem } from '../utils/mdrPdfGenerator';

const router = Router();

// Ensure upload directory exists
const uploadsDir = path.join(__dirname, '../../uploads');
const reportsDir = path.join(uploadsDir, 'mdr-reports');
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

// Multer storage for MDR documents
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_'));
  }
});
const upload = multer({ storage });

// Helper to log device audit trail
async function logDeviceAudit(deviceId: string, action: string, details: string, userId?: string) {
  try {
    await prisma.mdrHistory.create({
      data: {
        device_id: deviceId,
        user_id: userId || null,
        action,
        details
      }
    });
  } catch (err) {
    console.error('Error logging MDR audit trail:', err);
  }
}

function formatModel(m: any) {
  if (!m) return m;
  return {
    ...m,
    modelName: m.model_name,
    modelNumber: m.model_number,
    deviceType: m.device_type,
    riskClass: m.risk_class?.replace('Class_', '') || m.risk_class,
    basicUdiDi: m.basic_udi_di,
    udiDi: m.udi_di,
    swissRepName: m.ch_rep_name,
    swissRepAddress: m.ch_rep_address,
    swissmedicNumber: m.swissmedic_reg_number,
    swissmedicStatus: m.swissmedic_status,
    manufacturerName: m.manufacturer?.name || m.manufacturer_name,
    deviceCount: m._count?.devices ?? m.devices?.length ?? 0,
    docCount: m._count?.documents ?? m.documents?.length ?? 0
  };
}

function formatDoc(doc: any) {
  if (!doc) return doc;
  return {
    ...doc,
    docNumber: doc.document_number || doc.doc_number,
    docType: doc.doc_type,
    fileName: doc.file_name,
    filePath: doc.file_path,
    fileSize: doc.file_size,
    mimeType: doc.mime_type,
    modelId: doc.mdr_model_id,
    deviceId: doc.device_id,
    model: doc.mdrModel ? formatModel(doc.mdrModel) : undefined,
    device: doc.device ? {
      id: doc.device.id,
      deviceId: doc.device.device_id,
      serialNumber: doc.device.serial_number
    } : undefined
  };
}

function formatCertificate(c: any) {
  if (!c) return c;
  const now = new Date();
  const in30d = new Date();
  in30d.setDate(now.getDate() + 30);
  const in90d = new Date();
  in90d.setDate(now.getDate() + 90);
  const exp = new Date(c.expiry_date);

  let calculatedStatus = c.verification_status;
  if (exp < now) {
    calculatedStatus = 'expired';
  } else if (exp <= in30d) {
    calculatedStatus = 'warning_30d';
  } else if (exp <= in90d) {
    calculatedStatus = 'warning_90d';
  } else if (c.verification_status !== 'pending') {
    calculatedStatus = 'valid';
  }

  return {
    ...c,
    certNumber: c.cert_number,
    certType: c.cert_type,
    issuer: c.issuer,
    issueDate: c.issue_date,
    expiryDate: c.expiry_date,
    manufacturerName: c.manufacturer?.name || c.manufacturer_name || 'Doc Laser Medical GmbH',
    modelId: c.mdr_model_id,
    model: c.mdrModel ? {
      id: c.mdrModel.id,
      modelName: c.mdrModel.model_name,
      deviceType: c.mdrModel.device_type
    } : undefined,
    filePath: c.document_path,
    documentPath: c.document_path,
    documentId: c.document_id || c.documentId || c.documents?.[0]?.id,
    verificationStatus: c.verification_status,
    lastVerifiedAt: c.last_verified_at,
    computed_status: calculatedStatus,
    days_until_expiry: Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  };
}

function formatInspection(insp: any) {
  if (!insp) return insp;
  let checklist = [];
  try {
    if (typeof insp.checklist_data === 'string') {
      checklist = JSON.parse(insp.checklist_data);
    } else if (Array.isArray(insp.checklist_data)) {
      checklist = insp.checklist_data;
    }
  } catch (e) {}

  return {
    ...insp,
    inspectionNumber: insp.inspection_number,
    inspectionType: insp.inspection_type,
    inspectionStandard: insp.standard,
    inspectorName: insp.inspector_name || insp.inspector?.name || 'Qualitätsprüfer',
    inspectionDate: insp.inspection_date,
    result: (insp.overall_result || 'pending').toUpperCase(),
    overallResult: insp.overall_result,
    releaseStatus: insp.release_status,
    releaseNote: insp.release_note,
    checklist,
    reportPdfPath: insp.report_pdf_path,
    device: insp.device ? {
      id: insp.device.id,
      deviceId: insp.device.device_id,
      serialNumber: insp.device.serial_number,
      status: insp.device.status,
      releaseStatus: insp.device.release_status,
      modelName: insp.device.mdrModel?.model_name,
      deviceType: insp.device.mdrModel?.device_type
    } : undefined
  };
}

function formatDevice(d: any) {
  if (!d) return d;
  const customerName = d.customer?.name || d.customer?.company_name || d.customer?.contact_person || (d.customer?.first_name ? `${d.customer.first_name} ${d.customer.last_name}` : null);
  const formattedDocs = (d.documents || []).map(formatDoc);
  const formattedInspections = (d.inspections || []).map(formatInspection);
  const formattedHistory = (d.history || []).map((h: any) => ({
    ...h,
    userName: h.user?.name || h.user_name || 'System',
    deviceId: h.device_id
  }));

  return {
    ...d,
    deviceId: d.device_id,
    serialNumber: d.serial_number,
    lotNumber: d.lot_number,
    modelId: d.mdr_model_id,
    modelName: d.mdrModel?.model_name || d.model_name,
    deviceType: d.mdrModel?.device_type || d.device_type,
    riskClass: d.mdrModel?.risk_class?.replace('Class_', '') || d.risk_class || 'IIa',
    basicUdiDi: d.mdrModel?.basic_udi_di || d.basic_udi_di,
    udiDi: d.udi_di || d.mdrModel?.udi_di,
    manufacturerName: d.mdrModel?.manufacturer?.name || d.manufacturer_name,
    incomingDate: d.goods_receipt_date || d.incoming_date,
    deliveryCountry: d.delivery_country,
    deliveryDate: d.delivery_date,
    status: d.status?.toUpperCase() || 'AUF_LAGER',
    customer: d.customer ? { ...d.customer, name: customerName } : null,
    documents: formattedDocs,
    inspections: formattedInspections,
    history: formattedHistory
  };
}

// ==========================================
// 1. DASHBOARD & COMPLIANCE STATS
// ==========================================
router.get('/dashboard/stats', async (req, res) => {
  try {
    const totalDevices = await prisma.medicalDevice.count();
    const devicesInStock = await prisma.medicalDevice.count({ where: { status: 'lager' } });
    const devicesSold = await prisma.medicalDevice.count({
      where: { OR: [{ status: 'verkauft' }, { customer_id: { not: null } }] }
    });
    const blockedDevices = await prisma.medicalDevice.count({
      where: { OR: [{ release_status: 'gesperrt' }, { status: 'gesperrt' }] }
    });

    const now = new Date();
    const in30d = new Date();
    in30d.setDate(now.getDate() + 30);
    const in90d = new Date();
    in90d.setDate(now.getDate() + 90);

    const allCerts = await prisma.mdrCertificate.findMany();
    let certsExpiring90d = 0;
    let certsExpiring30d = 0;
    let certsExpired = 0;

    for (const cert of allCerts) {
      const exp = new Date(cert.expiry_date);
      if (exp < now) {
        certsExpired++;
      } else if (exp <= in30d) {
        certsExpiring30d++;
      } else if (exp <= in90d) {
        certsExpiring90d++;
      }
    }

    // Pending inspections (devices in status 'in_pruefung' or next inspection due)
    const pendingInspections = await prisma.medicalDevice.count({
      where: {
        OR: [
          { release_status: 'in_pruefung' },
          { next_inspection_date: { lte: in30d } }
        ]
      }
    });

    // Failed inspections in history
    const failedInspections = await prisma.mdrInspection.count({
      where: { overall_result: 'fail' }
    });

    // Devices delivered to Switzerland
    const swissDeliveries = await prisma.medicalDevice.count({
      where: { delivery_country: 'CH' }
    });

    // Incomplete documentation devices:
    // A device is incomplete if it has no completed inspection report or model lacks DoC / CE cert
    const devices = await prisma.medicalDevice.findMany({
      include: {
        mdrModel: {
          include: {
            certificates: true,
            documents: true
          }
        },
        documents: true,
        inspections: { where: { status: 'completed' } }
      }
    });

    let incompleteDocsCount = 0;
    const openTasks: Array<{ id: string; type: string; title: string; severity: 'critical' | 'warning' | 'info'; link: string }> = [];

    for (const dev of devices) {
      const hasCompletedInspection = dev.inspections.length > 0;
      const modelDocs = dev.mdrModel.documents;
      const hasDoC = modelDocs.some(d => d.doc_type === 'declaration_of_conformity') ||
                     dev.documents.some(d => d.doc_type === 'declaration_of_conformity');
      const hasCE = dev.mdrModel.certificates.some(c => new Date(c.expiry_date) > now && c.cert_type === 'CE');

      if (!hasCompletedInspection || !hasDoC || !hasCE) {
        incompleteDocsCount++;
        if (!hasCompletedInspection) {
          openTasks.push({
            id: `insp-${dev.id}`,
            type: 'inspection',
            title: `Gerät ${dev.serial_number} (${dev.mdrModel.model_name}): Keine freigegebene Prüfung`,
            severity: 'critical',
            link: `/mdr/devices/${dev.id}`
          });
        }
      }

      // Check CH delivery compliance
      if (dev.delivery_country === 'CH') {
        const hasCHDoc = dev.documents.some(d => d.doc_type === 'customs_ch') ||
                         dev.mdrModel.documents.some(d => d.doc_type === 'customs_ch');
        if (!dev.mdrModel.ch_rep_name) {
          openTasks.push({
            id: `chrep-${dev.id}`,
            type: 'swiss_compliance',
            title: `CH-Export ${dev.serial_number}: Kein Schweizer Bevollmächtigter (CH-REP) im Modell hinterlegt`,
            severity: 'critical',
            link: `/mdr/models/${dev.mdr_model_id}`
          });
        }
        if (!hasCHDoc) {
          openTasks.push({
            id: `chdoc-${dev.id}`,
            type: 'swiss_compliance',
            title: `CH-Export ${dev.serial_number}: Zolldokumentation / Schweizer Deklaration fehlt`,
            severity: 'warning',
            link: `/mdr/devices/${dev.id}`
          });
        }
      }
    }

    // Add certificate expiry alerts to open tasks
    for (const cert of allCerts) {
      const exp = new Date(cert.expiry_date);
      if (exp < now) {
        openTasks.push({
          id: `cert-exp-${cert.id}`,
          type: 'certificate',
          title: `Zertifikat ${cert.cert_number} (${cert.issuer}): ABGELAUFEN am ${exp.toLocaleDateString('de-DE')}`,
          severity: 'critical',
          link: '/mdr/certificates'
        });
      } else if (exp <= in30d) {
        openTasks.push({
          id: `cert-30-${cert.id}`,
          type: 'certificate',
          title: `Zertifikat ${cert.cert_number}: Läuft in weniger als 30 Tagen ab (${exp.toLocaleDateString('de-DE')})`,
          severity: 'critical',
          link: '/mdr/certificates'
        });
      }
    }

    res.json({
      total_devices: totalDevices,
      devices_in_stock: devicesInStock,
      devices_sold: devicesSold,
      blocked_devices: blockedDevices,
      incomplete_docs_count: incompleteDocsCount,
      certs_expiring_90d: certsExpiring90d,
      certs_expiring_30d: certsExpiring30d,
      certs_expired: certsExpired,
      pending_inspections: pendingInspections,
      failed_inspections: failedInspections,
      swiss_deliveries: swissDeliveries,
      open_tasks: openTasks.slice(0, 15)
    });
  } catch (error) {
    console.error('Error fetching MDR stats:', error);
    res.status(500).json({ error: 'Fehler beim Laden der MDR-Statistiken' });
  }
});

// ==========================================
// 2. PRODUCT & MODEL DOSSIERS (MDR-MODELLE)
// ==========================================
router.get('/models', async (req, res) => {
  try {
    const models = await prisma.mdrModel.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true, price: true, image_url: true } },
        manufacturer: { select: { id: true, name: true, email: true, phone: true } },
        devices: { select: { id: true, device_id: true, serial_number: true, status: true } },
        documents: true,
        _count: {
          select: {
            devices: true,
            documents: true,
            certificates: true
          }
        }
      },
      orderBy: { model_name: 'asc' }
    });
    res.json(models.map(formatModel));
  } catch (error) {
    console.error('Error fetching MDR models:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Modelle' });
  }
});

router.post('/models', async (req, res) => {
  try {
    const model_name = (req.body.model_name || req.body.modelName || '').trim();
    const product_id = req.body.product_id || req.body.productId || null;
    const manufacturer_id = req.body.manufacturer_id || req.body.manufacturerId || null;
    const device_type = req.body.device_type || req.body.deviceType || 'Medizinisches Lasersystem';
    let risk_class = req.body.risk_class || req.body.riskClass || 'Class_IIa';
    if (!risk_class.startsWith('Class_')) risk_class = `Class_${risk_class}`;
    const basic_udi_di = req.body.basic_udi_di || req.body.basicUdiDi || null;
    const gmdn_code = req.body.gmdn_code || req.body.gmdnCode || null;
    const emdn_code = req.body.emdn_code || req.body.emdnCode || null;
    const intended_purpose = req.body.intended_purpose || req.body.intendedPurpose || null;
    const ce_marking = req.body.ce_marking !== undefined ? Boolean(req.body.ce_marking) : req.body.ceMarking !== undefined ? Boolean(req.body.ceMarking) : true;
    const notified_body_number = req.body.notified_body_number || req.body.notifiedBody || '0123';
    const conformity_status = req.body.conformity_status || req.body.conformityStatus || 'Konform';
    const ch_rep_name = req.body.ch_rep_name || req.body.swissRepName || null;
    const ch_rep_address = req.body.ch_rep_address || req.body.swissRepAddress || null;
    const ch_rep_email = req.body.ch_rep_email || req.body.swissRepEmail || null;
    const ch_rep_phone = req.body.ch_rep_phone || req.body.swissRepPhone || null;
    const swissmedic_reg_number = req.body.swissmedic_reg_number || req.body.swissmedicNumber || null;
    const swissmedic_status = req.body.swissmedic_status || req.body.swissmedicStatus || 'Nicht gemeldet';
    const prrc_name = req.body.prrc_name || req.body.prrcName || null;
    const prrc_contact = req.body.prrc_contact || req.body.prrcContact || null;
    const notes = req.body.notes || null;

    if (!model_name) {
      return res.status(400).json({ error: 'Modellname ist erforderlich' });
    }

    const model = await prisma.mdrModel.create({
      data: {
        product_id,
        manufacturer_id,
        model_name,
        device_type,
        risk_class,
        basic_udi_di,
        gmdn_code,
        emdn_code,
        intended_purpose,
        ce_marking,
        notified_body_number,
        conformity_status,
        ch_rep_name,
        ch_rep_address,
        ch_rep_email,
        ch_rep_phone,
        swissmedic_reg_number,
        swissmedic_status,
        prrc_name,
        prrc_contact,
        notes
      }
    });

    res.json(formatModel(model));
  } catch (error) {
    console.error('Error creating MDR model:', error);
    res.status(500).json({ error: 'Fehler beim Anlegen des Modells' });
  }
});

router.get('/models/:id', async (req, res) => {
  try {
    const model = await prisma.mdrModel.findUnique({
      where: { id: req.params.id },
      include: {
        product: true,
        manufacturer: true,
        certificates: true,
        documents: {
          include: { uploaded_by: { select: { id: true, name: true } } }
        },
        devices: {
          include: {
            customer: { select: { id: true, company_name: true, contact_person: true } },
            inspections: { select: { id: true, inspection_number: true, overall_result: true, inspection_date: true } }
          }
        }
      }
    });
    if (!model) return res.status(404).json({ error: 'Modell nicht gefunden' });
    res.json(model);
  } catch (error) {
    console.error('Error fetching model detail:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Modells' });
  }
});

router.put('/models/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    delete updateData.devices;
    delete updateData.documents;
    delete updateData.certificates;
    delete updateData.product;
    delete updateData.manufacturer;

    const updated = await prisma.mdrModel.update({
      where: { id },
      data: updateData
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating MDR model:', error);
    res.status(500).json({ error: 'Fehler beim Aktualisieren des Modells' });
  }
});

router.delete('/models/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deviceCount = await prisma.medicalDevice.count({ where: { mdr_model_id: id } });
    if (deviceCount > 0) {
      return res.status(400).json({ error: `Modell kann nicht gelöscht werden: ${deviceCount} Geräte sind damit verknüpft.` });
    }
    await prisma.mdrModel.delete({ where: { id } });
    res.json({ message: 'Modell erfolgreich gelöscht' });
  } catch (error) {
    console.error('Error deleting MDR model:', error);
    res.status(500).json({ error: 'Fehler beim Löschen des Modells' });
  }
});

// ==========================================
// 3. MEDICAL DEVICES (GERÄTEDATENBANK)
// ==========================================
router.get('/devices', async (req, res) => {
  try {
    const { query, status, release_status, delivery_country, model_id, customer_id } = req.query;

    const where: any = {};
    if (status) where.status = String(status);
    if (release_status) where.release_status = String(release_status);
    if (delivery_country) where.delivery_country = String(delivery_country);
    if (model_id) where.mdr_model_id = String(model_id);
    if (customer_id) where.customer_id = String(customer_id);

    const q = String(query || req.query.search || '').trim().toLowerCase();
    if (q) {
      where.OR = [
        { serial_number: { contains: q } },
        { device_id: { contains: q } },
        { lot_number: { contains: q } },
        { udi_di: { contains: q } },
        { mdrModel: { model_name: { contains: q } } },
        { customer: { company_name: { contains: q } } },
        { customer: { contact_person: { contains: q } } }
      ];
    }

    const devices = await prisma.medicalDevice.findMany({
      where,
      include: {
        mdrModel: {
          include: {
            manufacturer: { select: { id: true, name: true } },
            product: { select: { id: true, name: true, sku: true } }
          }
        },
        customer: { select: { id: true, company_name: true, contact_person: true, city: true, country_code: true } },
        documents: true,
        inspections: true,
        history: true,
        _count: {
          select: {
            inspections: true,
            documents: true,
            history: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(devices.map(formatDevice));
  } catch (error) {
    console.error('Error fetching medical devices:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Gerätedatenbank' });
  }
});

router.post('/devices', async (req, res) => {
  try {
    let mdr_model_id = req.body.mdr_model_id || req.body.modelId || req.body.model_id;
    const serial_number = (req.body.serial_number || req.body.serialNumber || '').trim();
    const lot_number = req.body.lot_number || req.body.lotNumber || null;
    const manufacturing_date = req.body.manufacturing_date || req.body.manufacturingDate || null;
    const goods_receipt_date = req.body.goods_receipt_date || req.body.incomingDate || req.body.incoming_date || null;
    const customer_id = req.body.customer_id || req.body.customerId || null;
    const sales_order_id = req.body.sales_order_id || req.body.salesOrderId || null;
    const invoice_reference = req.body.invoice_reference || req.body.invoiceReference || null;
    const delivery_date = req.body.delivery_date || req.body.deliveryDate || null;
    const delivery_country = req.body.delivery_country || req.body.deliveryCountry || 'DE';
    const status = (req.body.status || 'AUF_LAGER').toLowerCase();
    const notes = req.body.notes || null;
    const custom_device_id = req.body.device_id || req.body.deviceId;

    if (!mdr_model_id && (req.body.modelName || req.body.model_name)) {
      const mName = (req.body.modelName || req.body.model_name).trim();
      let m = await prisma.mdrModel.findFirst({ where: { model_name: mName } });
      if (!m) {
        m = await prisma.mdrModel.create({
          data: {
            model_name: mName,
            device_type: req.body.deviceType || 'Medizinisches Lasersystem',
            risk_class: req.body.riskClass || 'Class_IIa',
            product_id: req.body.productId || null
          }
        });
      }
      mdr_model_id = m.id;
    }

    if (!mdr_model_id || !serial_number) {
      return res.status(400).json({ error: 'Modell und Seriennummer sind Pflichtfelder' });
    }

    // Check serial uniqueness
    const existing = await prisma.medicalDevice.findUnique({
      where: { serial_number }
    });
    if (existing) {
      return res.status(400).json({ error: `Ein Gerät mit der Seriennummer ${serial_number} existiert bereits.` });
    }

    // Auto-generate internal Device ID if not provided
    let generatedId = custom_device_id;
    if (!generatedId) {
      const count = await prisma.medicalDevice.count();
      generatedId = `DEV-${new Date().getFullYear()}-${1000 + count + 1}`;
    }
    const idExists = await prisma.medicalDevice.findUnique({ where: { device_id: generatedId } });
    if (idExists && !custom_device_id) {
      generatedId = `DEV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const mdrModel = await prisma.mdrModel.findUnique({ where: { id: mdr_model_id } });
    const udiDi = req.body.udiDi || req.body.udi_di || mdrModel?.udi_di || mdrModel?.basic_udi_di || '';
    const mfgStr = manufacturing_date ? new Date(manufacturing_date).toISOString().slice(2, 10).replace(/-/g, '') : '';
    const udiPi = udiDi ? `(01)${udiDi}(11)${mfgStr}(21)${serial_number}` : `(21)${serial_number}`;

    const device = await prisma.medicalDevice.create({
      data: {
        device_id: generatedId,
        mdr_model_id,
        serial_number,
        lot_number,
        udi_di: udiDi || null,
        udi_pi: udiPi,
        manufacturing_date: manufacturing_date ? new Date(manufacturing_date) : null,
        goods_receipt_date: goods_receipt_date ? new Date(goods_receipt_date) : new Date(),
        release_status: 'in_pruefung',
        customer_id,
        sales_order_id,
        invoice_reference,
        delivery_date: delivery_date ? new Date(delivery_date) : null,
        delivery_country,
        status,
        notes
      },
      include: {
        mdrModel: { include: { manufacturer: true, product: true } },
        customer: true
      }
    });

    await logDeviceAudit(
      device.id,
      'created',
      `Gerät ${generatedId} mit Seriennummer ${serial_number} erfasst. Modell: ${mdrModel?.model_name || ''}`,
      (req as any).user?.id
    );

    res.json(formatDevice(device));
  } catch (error) {
    console.error('Error creating medical device:', error);
    res.status(500).json({ error: 'Fehler beim Anlegen des Geräts' });
  }
});

router.get('/devices/:id', async (req, res) => {
  try {
    const device = await prisma.medicalDevice.findUnique({
      where: { id: req.params.id },
      include: {
        mdrModel: {
          include: {
            manufacturer: true,
            product: true,
            documents: true,
            certificates: true
          }
        },
        customer: true,
        salesOrder: {
          include: { items: true }
        },
        documents: {
          include: { uploaded_by: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' }
        },
        inspections: {
          include: { inspector: { select: { id: true, name: true } } },
          orderBy: { inspection_date: 'desc' }
        },
        history: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!device) return res.status(404).json({ error: 'Gerät nicht gefunden' });
    res.json(formatDevice(device));
  } catch (error) {
    console.error('Error fetching device detail:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Geräteakte' });
  }
});

router.put('/devices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const old = await prisma.medicalDevice.findUnique({ where: { id } });
    if (!old) return res.status(404).json({ error: 'Gerät nicht gefunden' });

    const serial_number = req.body.serial_number !== undefined ? req.body.serial_number : req.body.serialNumber;
    const lot_number = req.body.lot_number !== undefined ? req.body.lot_number : req.body.lotNumber;
    const manufacturing_date = req.body.manufacturing_date || req.body.manufacturingDate;
    const goods_receipt_date = req.body.goods_receipt_date || req.body.incomingDate || req.body.incoming_date;
    const customer_id = req.body.customer_id !== undefined ? req.body.customer_id : req.body.customerId;
    const sales_order_id = req.body.sales_order_id !== undefined ? req.body.sales_order_id : req.body.salesOrderId;
    const invoice_reference = req.body.invoice_reference !== undefined ? req.body.invoice_reference : req.body.invoiceReference;
    const delivery_date = req.body.delivery_date !== undefined ? req.body.delivery_date : req.body.deliveryDate;
    const delivery_country = req.body.delivery_country !== undefined ? req.body.delivery_country : req.body.deliveryCountry;
    const status = req.body.status !== undefined ? (typeof req.body.status === 'string' ? req.body.status.toLowerCase() : req.body.status) : old.status;
    const release_status = req.body.release_status || req.body.releaseStatus;
    const release_note = req.body.release_note !== undefined ? req.body.release_note : req.body.releaseNote;
    const notes = req.body.notes;

    const updated = await prisma.medicalDevice.update({
      where: { id },
      data: {
        serial_number: serial_number !== undefined ? serial_number.trim() : old.serial_number,
        lot_number: lot_number !== undefined ? lot_number : old.lot_number,
        manufacturing_date: manufacturing_date ? new Date(manufacturing_date) : old.manufacturing_date,
        goods_receipt_date: goods_receipt_date ? new Date(goods_receipt_date) : old.goods_receipt_date,
        customer_id: customer_id !== undefined ? (customer_id || null) : old.customer_id,
        sales_order_id: sales_order_id !== undefined ? (sales_order_id || null) : old.sales_order_id,
        invoice_reference: invoice_reference !== undefined ? invoice_reference : old.invoice_reference,
        delivery_date: delivery_date ? new Date(delivery_date) : (delivery_date === null ? null : old.delivery_date),
        delivery_country: delivery_country || old.delivery_country,
        status: status || old.status,
        release_status: release_status || old.release_status,
        release_note: release_note !== undefined ? release_note : old.release_note,
        notes: notes !== undefined ? notes : old.notes
      }
    });

    // Check what changed for audit log
    const changes: string[] = [];
    if (old.status !== updated.status) changes.push(`Status: ${old.status} -> ${updated.status}`);
    if (old.release_status !== updated.release_status) changes.push(`Freigabestatus: ${old.release_status} -> ${updated.release_status}`);
    if (old.customer_id !== updated.customer_id) changes.push(`Kunde zugeordnet / geändert`);
    if (old.delivery_country !== updated.delivery_country) changes.push(`Lieferland: ${old.delivery_country} -> ${updated.delivery_country}`);

    if (changes.length > 0) {
      await logDeviceAudit(id, 'updated', changes.join(', '), (req as any).user?.id);
    }

    res.json(formatDevice(updated));
  } catch (error) {
    console.error('Error updating medical device:', error);
    res.status(500).json({ error: 'Fehler beim Aktualisieren des Geräts' });
  }
});

router.put('/devices/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;
    const old = await prisma.medicalDevice.findUnique({ where: { id } });
    if (!old) return res.status(404).json({ error: 'Gerät nicht gefunden' });

    let release_status = old.release_status;
    let release_date = old.release_date;
    const stUpper = (status || '').toUpperCase();
    if (stUpper === 'FREIGEGEBEN') {
      release_status = 'freigegeben';
      release_date = new Date();
    } else if (stUpper === 'GESPERRT') {
      release_status = 'gesperrt';
    }

    const updated = await prisma.medicalDevice.update({
      where: { id },
      data: {
        status: (status || old.status).toLowerCase(),
        release_status,
        release_date,
        release_note: reason || old.release_note
      }
    });

    await logDeviceAudit(
      id,
      'status_changed',
      `Status geändert auf ${stUpper}. Begründung: ${reason || 'Keine'}`,
      (req as any).user?.id
    );

    res.json(formatDevice(updated));
  } catch (error) {
    console.error('Error updating device status:', error);
    res.status(500).json({ error: 'Fehler bei Statusänderung' });
  }
});

router.post('/devices/:id/release', async (req, res) => {
  try {
    const { id } = req.params;
    const { release_status, release_note } = req.body;

    if (!release_status) {
      return res.status(400).json({ error: 'Freigabestatus erforderlich' });
    }

    const device = await prisma.medicalDevice.update({
      where: { id },
      data: {
        release_status,
        release_note: release_note || null,
        release_date: release_status === 'freigegeben' ? new Date() : null
      }
    });

    await logDeviceAudit(
      id,
      release_status === 'freigegeben' ? 'released' : 'blocked',
      `Freigabestatus geändert auf: ${release_status.toUpperCase()}. Vermerk: ${release_note || 'Kein Vermerk'}`,
      (req as any).user?.id
    );

    res.json(device);
  } catch (error) {
    console.error('Error changing device release status:', error);
    res.status(500).json({ error: 'Fehler beim Ändern des Freigabestatus' });
  }
});

router.delete('/devices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dev = await prisma.medicalDevice.findUnique({
      where: { id },
      include: { inspections: true }
    });

    if (!dev) return res.status(404).json({ error: 'Gerät nicht gefunden' });
    if (dev.customer_id || dev.status === 'verkauft') {
      return res.status(400).json({ error: 'Verkaufte Geräte können aus Revisionssicherheitsgründen nicht gelöscht werden.' });
    }

    await prisma.medicalDevice.delete({ where: { id } });
    res.json({ message: 'Gerät erfolgreich gelöscht' });
  } catch (error) {
    console.error('Error deleting medical device:', error);
    res.status(500).json({ error: 'Fehler beim Löschen des Geräts' });
  }
});

// ==========================================
// 4. DIGITAL INSPECTION PROTOCOLS (PRÜFPROTOKOLLE)
// ==========================================

// Default standard checklist generator based on inspection type
function getDefaultChecklist(inspectionType: string): InspectionChecklistItem[] {
  switch (inspectionType) {
    case 'elektrische_sicherheit':
    case 'stk_mtk':
      return [
        { category: 'Sichtprüfung', item: 'Gehäuse, Bedienelemente und Warnaufkleber unbeschädigt', requirement: 'Keine Risse, Beschädigungen, CE- & Laserwarnschild vorhanden', result: 'pass' },
        { category: 'Sichtprüfung', item: 'Netzkabel, Netzstecker und Zugentlastung', requirement: 'Einwandfrei, ohne Knick- oder Scheuerstellen', result: 'pass' },
        { category: 'Elektrische Sicherheit', item: 'Schutzleiterwiderstand (R_SL)', requirement: 'R_SL <= 0.20 Ohm (nach DIN EN 62353)', actual_value: '0.08 Ohm', result: 'pass' },
        { category: 'Elektrische Sicherheit', item: 'Isolationswiderstand (R_ISO)', requirement: 'R_ISO >= 2.00 MOhm (500V DC Prüfspannung)', actual_value: '> 50 MOhm', result: 'pass' },
        { category: 'Elektrische Sicherheit', item: 'Geräteableitstrom (I_GA, Ersatz- oder Direktmessung)', requirement: 'I_GA <= 500 µA (Grenzwert nach DIN EN 62353)', actual_value: '85 µA', result: 'pass' },
        { category: 'Elektrische Sicherheit', item: 'Gehäuseableitstrom / Berührungsstrom', requirement: 'I_B <= 100 µA', actual_value: '12 µA', result: 'pass' },
        { category: 'Sicherheitssysteme', item: 'Not-Aus-Schalter (Funktion & Rückstellung)', requirement: 'Sofortige Abschaltung der Laseremission', result: 'pass' },
        { category: 'Sicherheitssysteme', item: 'Schlüsselschalter / Interlock-Schnittstelle', requirement: 'Sichere Verriegelung gegen unbefugten Zugriff', result: 'pass' },
        { category: 'Funktionsprüfung', item: 'Kühlsystem / Wasserkühlung & Durchfluss', requirement: 'Kühltemperatur 4-8 °C, kein Leck', actual_value: '5.2 °C', result: 'pass' },
        { category: 'Funktionsprüfung', item: 'Laserenergie- / Leistungsabgabe Handstück', requirement: 'Abweichung <= 10% vom Kalibrierwert', actual_value: '100% nominal', result: 'pass' }
      ];

    case 'wareneingang':
    default:
      return [
        { category: 'Wareneingang', item: 'Transportverpackung und Umkarton', requirement: 'Unbeschädigt, keine Nässe- oder Stoßspuren', result: 'pass' },
        { category: 'Wareneingang', item: 'Lieferumfang & Vollständigkeit gemäß Lieferschein', requirement: 'Gerät, Handstücke, Zubehör, Netzkabel, Schlüssel vollständig', result: 'pass' },
        { category: 'Kennzeichnung', item: 'Typenschild & CE-Kennzeichnung', requirement: 'Vorhanden, lesbar, CE-Nummer (0197) angegeben', result: 'pass' },
        { category: 'Kennzeichnung', item: 'Seriennummernabgleich (Typenschild vs. Lieferschein/Zoll)', requirement: '100% Übereinstimmung der Seriennummer', result: 'pass' },
        { category: 'Begleitpapiere', item: 'Bedienungsanleitung (IFU) in deutscher Sprache', requirement: 'Vorhanden (Papier oder digital beigefügt)', result: 'pass' },
        { category: 'Begleitpapiere', item: 'EU-Konformitätserklärung des Herstellers (DoC)', requirement: 'Gültig, unterzeichnet, auf Modell referenziert', result: 'pass' },
        { category: 'Sichtprüfung', item: 'Mechanische Unversehrtheit / Handstückkabel', requirement: 'Keine Kratzer, optische Linsen sauber und kratzfrei', result: 'pass' },
        { category: 'Funktionstest', item: 'Einschalt- und Selbsttest (POST)', requirement: 'Fehlerfreier Hochlauf, Displayanzeige einwandfrei', result: 'pass' },
        { category: 'Sicherheitstest', item: 'Not-Aus-Schalter Funktion', requirement: 'Gerät schaltet bei Betätigung sofort ab', result: 'pass' },
        { category: 'Elektrische Vorprüfung', item: 'Schutzleiterwiderstand', requirement: '<= 0.20 Ohm', actual_value: '0.07 Ohm', result: 'pass' }
      ];
  }
}

router.get('/inspections', async (req, res) => {
  try {
    const { device_id, type, status } = req.query;
    const where: any = {};
    if (device_id) where.device_id = String(device_id);
    if (type) where.inspection_type = String(type);
    if (status) where.status = String(status);

    const inspections = await prisma.mdrInspection.findMany({
      where,
      include: {
        device: {
          select: {
            id: true,
            device_id: true,
            serial_number: true,
            status: true,
            release_status: true,
            mdrModel: { select: { model_name: true, device_type: true } }
          }
        },
        inspector: { select: { id: true, name: true, email: true } }
      },
      orderBy: { inspection_date: 'desc' }
    });
    res.json(inspections.map(formatInspection));
  } catch (error) {
    console.error('Error fetching inspections:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Prüfprotokolle' });
  }
});

router.post('/inspections', async (req, res) => {
  try {
    const device_id = req.body.device_id || req.body.deviceId;
    const inspection_type = req.body.inspection_type || req.body.inspectionType || 'wareneingang';
    const standard = req.body.standard || req.body.inspectionStandard || (inspection_type === 'elektrische_sicherheit' ? 'DIN EN 62353' : 'EU-MDR 2017/745 Anhang I');
    const inspector_name = req.body.inspector_name || req.body.inspectorName || (req as any).user?.name || 'Qualitätsprüfer';
    const rawDate = req.body.inspection_date || req.body.inspectionDate;
    const inspection_date = rawDate ? new Date(rawDate) : new Date();
    const checklist_raw = req.body.checklist || req.body.checklist_data;
    const notes = req.body.notes || null;
    const overall_result = (req.body.result || req.body.overall_result || 'pending').toLowerCase();
    const release_status = (req.body.release_status || req.body.releaseStatus || (overall_result === 'pass' || overall_result === 'bestanden' ? 'freigegeben' : 'in_pruefung')).toLowerCase();
    const release_note = req.body.release_note || req.body.releaseNote || null;

    if (!device_id) {
      return res.status(400).json({ error: 'Geräte-ID ist erforderlich' });
    }

    const device = await prisma.medicalDevice.findUnique({
      where: { id: device_id },
      include: { mdrModel: true }
    });
    if (!device) return res.status(404).json({ error: 'Gerät nicht gefunden' });

    // Auto-generate inspection number: PR-2026-0001
    const year = new Date().getFullYear();
    const count = await prisma.mdrInspection.count();
    let inspectionNumber = `PR-${year}-${String(count + 1).padStart(4, '0')}`;
    let exists = await prisma.mdrInspection.findUnique({ where: { inspection_number: inspectionNumber } });
    let retries = 0;
    while (exists && retries < 20) {
      inspectionNumber = `PR-${year}-${String(count + 1 + Math.floor(Math.random() * 500)).padStart(4, '0')}`;
      exists = await prisma.mdrInspection.findUnique({ where: { inspection_number: inspectionNumber } });
      retries++;
    }

    const items = checklist_raw 
      ? (typeof checklist_raw === 'string' ? checklist_raw : JSON.stringify(checklist_raw)) 
      : JSON.stringify(getDefaultChecklist(inspection_type));

    const inspectorUser = (req as any).user;
    const isCompleted = overall_result === 'pass' || overall_result === 'bestanden' || overall_result === 'fail';

    const inspection = await prisma.mdrInspection.create({
      data: {
        inspection_number: inspectionNumber,
        device_id,
        inspection_type,
        standard,
        inspector_id: inspectorUser?.id || null,
        inspector_name,
        inspection_date,
        status: isCompleted ? 'completed' : 'in_progress',
        overall_result,
        release_status,
        release_note,
        checklist_data: items,
        notes
      },
      include: {
        device: {
          include: {
            mdrModel: true
          }
        },
        inspector: { select: { id: true, name: true, email: true } }
      }
    });

    if (isCompleted) {
      const completedAt = new Date();
      const nextInsp = new Date();
      nextInsp.setFullYear(completedAt.getFullYear() + 1);

      await prisma.medicalDevice.update({
        where: { id: device_id },
        data: {
          release_status,
          release_note: release_note || null,
          release_date: release_status === 'freigegeben' ? completedAt : null,
          last_inspection_date: completedAt,
          next_inspection_date: nextInsp
        }
      });
    }

    await logDeviceAudit(
      device_id,
      'inspection',
      `Prüfprotokoll ${inspectionNumber} erfasst (${inspection_type}) durch ${inspector_name}. Ergebnis: ${overall_result.toUpperCase()}`,
      inspectorUser?.id
    );

    res.json(formatInspection(inspection));
  } catch (error) {
    console.error('Error creating inspection:', error);
    res.status(500).json({ error: 'Fehler beim Erstellen des Prüfprotokolls' });
  }
});

router.get('/inspections/:id', async (req, res) => {
  try {
    const inspection = await prisma.mdrInspection.findUnique({
      where: { id: req.params.id },
      include: {
        device: {
          include: {
            mdrModel: { include: { manufacturer: true } },
            customer: true
          }
        },
        inspector: { select: { id: true, name: true, email: true } }
      }
    });
    if (!inspection) return res.status(404).json({ error: 'Prüfung nicht gefunden' });
    res.json(formatInspection(inspection));
  } catch (error) {
    console.error('Error fetching inspection:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Prüfberichts' });
  }
});

router.get('/inspections/:id/pdf', async (req, res) => {
  try {
    const { id } = req.params;
    const inspection = await prisma.mdrInspection.findUnique({
      where: { id },
      include: {
        device: {
          include: {
            mdrModel: { include: { manufacturer: true } }
          }
        },
        inspector: { select: { id: true, name: true, email: true } }
      }
    });

    if (!inspection) {
      return res.status(404).json({ error: 'Prüfbericht nicht gefunden' });
    }

    const pdfFilename = `Pruefbericht-${inspection.inspection_number}-${inspection.device.serial_number}.pdf`;
    const pdfAbsolutePath = path.join(reportsDir, pdfFilename);

    if (!fs.existsSync(pdfAbsolutePath)) {
      let checklist: any[] = [];
      try {
        if (inspection.checklist_data) {
          checklist = typeof inspection.checklist_data === 'string' 
            ? JSON.parse(inspection.checklist_data) 
            : inspection.checklist_data;
        }
      } catch (e) {
        checklist = [];
      }

      const normalizedChecklist = checklist.map((c: any) => ({
        category: c.category || 'Prüfung',
        item: c.item || c.description || 'Prüfpunkt',
        requirement: c.requirement || c.expectedValue || 'Gemäß Spezifikation',
        actual_value: c.actual_value || c.actualValue || (c.passed ? 'In Ordnung' : 'Abweichung'),
        result: c.result ? c.result.toLowerCase() : (c.passed ? 'pass' : 'fail')
      }));

      const isPass = inspection.overall_result?.toLowerCase() === 'pass' || inspection.overall_result?.toLowerCase() === 'bestanden';
      const isFreigegeben = inspection.release_status?.toLowerCase() === 'freigegeben';

      const pdfData: InspectionPdfData = {
        inspection_number: inspection.inspection_number,
        inspection_type: inspection.inspection_type,
        standard: inspection.standard || 'DIN EN 62353',
        inspection_date: new Date(inspection.inspection_date).toLocaleDateString('de-DE'),
        inspector_name: inspection.inspector_name || inspection.inspector?.name || 'Qualitätsprüfer',
        overall_result: isPass ? 'pass' : 'fail',
        release_status: isFreigegeben ? 'freigegeben' : 'gesperrt',
        release_note: inspection.release_note || undefined,
        notes: inspection.notes || undefined,
        device: {
          device_id: inspection.device.device_id,
          serial_number: inspection.device.serial_number,
          lot_number: inspection.device.lot_number,
          model_name: inspection.device.mdrModel.model_name,
          device_type: inspection.device.mdrModel.device_type,
          risk_class: inspection.device.mdrModel.risk_class,
          basic_udi_di: inspection.device.mdrModel.basic_udi_di,
          udi_pi: inspection.device.udi_pi,
          manufacturer_name: inspection.device.mdrModel.manufacturer?.name || 'Doc Laser Medical GmbH'
        },
        checklist: normalizedChecklist
      };

      await generateInspectionPdf(pdfData, pdfAbsolutePath);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${pdfFilename}"`);
    const fileStream = fs.createReadStream(pdfAbsolutePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error serving inspection PDF:', error);
    res.status(500).json({ error: 'Fehler beim Abrufen des Prüfberichts als PDF' });
  }
});

router.put('/inspections/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const old = await prisma.mdrInspection.findUnique({ where: { id } });
    if (!old) return res.status(404).json({ error: 'Prüfprotokoll nicht gefunden' });

    if (old.status === 'locked') {
      return res.status(400).json({ error: 'Dieses Prüfprotokoll ist revisionssicher abgeschlossen und kann nicht verändert werden.' });
    }

    const { checklist_data, notes, overall_result, release_status, release_note } = req.body;

    const updated = await prisma.mdrInspection.update({
      where: { id },
      data: {
        checklist_data: checklist_data ? (typeof checklist_data === 'string' ? checklist_data : JSON.stringify(checklist_data)) : old.checklist_data,
        notes: notes !== undefined ? notes : old.notes,
        overall_result: overall_result || old.overall_result,
        release_status: release_status || old.release_status,
        release_note: release_note !== undefined ? release_note : old.release_note
      }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error updating inspection:', error);
    res.status(500).json({ error: 'Fehler beim Speichern des Prüfprotokolls' });
  }
});

// Complete & lock inspection + generate professional PDF report!
router.post('/inspections/:id/complete', async (req, res) => {
  try {
    const { id } = req.params;
    const inspection = await prisma.mdrInspection.findUnique({
      where: { id },
      include: {
        device: {
          include: {
            mdrModel: { include: { manufacturer: true } }
          }
        }
      }
    });
    if (!inspection) return res.status(404).json({ error: 'Prüfprotokoll nicht gefunden' });

    const { overall_result, release_status, release_note, notes } = req.body;

    const finalResult = overall_result || 'pass';
    const finalRelease = release_status || (finalResult === 'pass' ? 'freigegeben' : 'gesperrt');

    // Parse checklist
    let checklist: InspectionChecklistItem[] = [];
    try {
      if (inspection.checklist_data) {
        checklist = JSON.parse(inspection.checklist_data);
      }
    } catch (e) {
      checklist = [];
    }

    // Generate PDF file path
    const pdfFilename = `Pruefbericht-${inspection.inspection_number}-${inspection.device.serial_number}.pdf`;
    const pdfRelativePath = `/uploads/mdr-reports/${pdfFilename}`;
    const pdfAbsolutePath = path.join(reportsDir, pdfFilename);

    const pdfData = {
      inspection_number: inspection.inspection_number,
      inspection_type: inspection.inspection_type,
      standard: inspection.standard || 'DIN EN 62353',
      inspection_date: new Date().toLocaleDateString('de-DE'),
      inspector_name: inspection.inspector_name,
      overall_result: finalResult as any,
      release_status: finalRelease as any,
      release_note: release_note || inspection.release_note || undefined,
      notes: notes || inspection.notes || undefined,
      device: {
        device_id: inspection.device.device_id,
        serial_number: inspection.device.serial_number,
        lot_number: inspection.device.lot_number,
        model_name: inspection.device.mdrModel.model_name,
        device_type: inspection.device.mdrModel.device_type,
        risk_class: inspection.device.mdrModel.risk_class,
        basic_udi_di: inspection.device.mdrModel.basic_udi_di,
        udi_pi: inspection.device.udi_pi,
        manufacturer_name: inspection.device.mdrModel.manufacturer?.name || 'Doc Laser GmbH'
      },
      checklist
    };

    // Generate the PDF
    await generateInspectionPdf(pdfData, pdfAbsolutePath);

    const completedAt = new Date();

    // Next inspection date: +12 months
    const nextInsp = new Date();
    nextInsp.setFullYear(completedAt.getFullYear() + 1);

    // Update inspection record to completed & locked
    const updatedInspection = await prisma.mdrInspection.update({
      where: { id },
      data: {
        status: 'locked',
        overall_result: finalResult,
        release_status: finalRelease,
        release_note: release_note || null,
        notes: notes !== undefined ? notes : inspection.notes,
        completed_at: completedAt,
        report_pdf_path: pdfRelativePath
      }
    });

    // Update device release status and inspection dates
    await prisma.medicalDevice.update({
      where: { id: inspection.device_id },
      data: {
        release_status: finalRelease,
        release_note: release_note || null,
        release_date: finalRelease === 'freigegeben' ? completedAt : null,
        last_inspection_date: completedAt,
        next_inspection_date: nextInsp
      }
    });

    // Store PDF as a permanent MdrDocument in the device file
    const docCount = await prisma.mdrDocument.count();
    const docNumber = `DOC-${completedAt.getFullYear()}-${String(docCount + 1).padStart(4, '0')}`;

    const stat = fs.statSync(pdfAbsolutePath);

    await prisma.mdrDocument.create({
      data: {
        document_number: docNumber,
        title: `Prüfbericht ${inspection.inspection_number} (${formatInspectionType(inspection.inspection_type)})`,
        doc_type: 'test_report',
        file_path: pdfRelativePath,
        file_name: pdfFilename,
        mime_type: 'application/pdf',
        file_size: stat.size,
        version: '1.0',
        uploaded_by_user_id: (req as any).user?.id || null,
        device_id: inspection.device_id,
        notes: `Automatisch generierter Revisionsprüfbericht für ${inspection.inspection_number}`
      }
    });

    // Log to Audit Trail
    await logDeviceAudit(
      inspection.device_id,
      'inspection',
      `Prüfbericht ${inspection.inspection_number} abgeschlossen. Ergebnis: ${finalResult.toUpperCase()}, Freigabe: ${finalRelease.toUpperCase()}. PDF archiviert: ${docNumber}`,
      (req as any).user?.id
    );

    res.json(updatedInspection);
  } catch (error) {
    console.error('Error completing inspection:', error);
    res.status(500).json({ error: 'Fehler beim Abschließen der Prüfung und PDF-Erstellung' });
  }
});

// Helper
function formatInspectionType(type: string): string {
  const map: Record<string, string> = {
    wareneingang: 'Wareneingangsprüfung',
    sichtpruefung: 'Sicht- & Vollständigkeitsprüfung',
    funktion: 'Funktionsprüfung',
    elektrische_sicherheit: 'Elektrische Sicherheitsprüfung',
    installation: 'Installationsprüfung',
    wartung: 'Wartungsprüfung',
    stk_mtk: 'Wiederkehrende Prüfung (STK/MTK)',
    nach_reparatur: 'Nachprüfung nach Reparatur'
  };
  return map[type] || type;
}

// ==========================================
// 5. REVISION-SAFE DOCUMENT MANAGEMENT (DOKUMENTE)
// ==========================================
// ==========================================
// 5. REVISION-SAFE DOCUMENT MANAGEMENT (DOKUMENTE)
// ==========================================
router.get('/documents', async (req, res) => {
  try {
    const { device_id, model_id, doc_type, query } = req.query;
    const where: any = {};
    if (device_id) where.device_id = String(device_id);
    if (model_id) where.mdr_model_id = String(model_id);
    if (doc_type) where.doc_type = String(doc_type);

    if (query) {
      const q = String(query).toLowerCase();
      where.OR = [
        { title: { contains: q } },
        { document_number: { contains: q } },
        { file_name: { contains: q } }
      ];
    }

    const documents = await prisma.mdrDocument.findMany({
      where,
      include: {
        uploaded_by: { select: { id: true, name: true } },
        device: { select: { id: true, device_id: true, serial_number: true } },
        mdrModel: { select: { id: true, model_name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(documents.map(formatDoc));
  } catch (error) {
    console.error('Error fetching MDR documents:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Dokumente' });
  }
});

router.post('/documents', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Keine Datei ausgewählt' });
    }

    const title = req.body.title || req.file.originalname;
    const doc_type = req.body.docType || req.body.doc_type || 'other';
    const version = req.body.version || '1.0';
    const notes = req.body.notes || null;
    const mdr_model_id = req.body.modelId || req.body.mdr_model_id || null;
    const device_id = req.body.deviceId || req.body.device_id || null;

    if (!title) {
      return res.status(400).json({ error: 'Dokumententitel erforderlich' });
    }

    // Auto-generate document number: DOC-2026-0001
    const year = new Date().getFullYear();
    const count = await prisma.mdrDocument.count();
    let docNumber = `DOC-${year}-${String(count + 1).padStart(4, '0')}`;
    let exists = await prisma.mdrDocument.findUnique({ where: { document_number: docNumber } });
    let retries = 0;
    while (exists && retries < 20) {
      docNumber = `DOC-${year}-${String(count + 1 + Math.floor(Math.random() * 500)).padStart(4, '0')}`;
      exists = await prisma.mdrDocument.findUnique({ where: { document_number: docNumber } });
      retries++;
    }

    const doc = await prisma.mdrDocument.create({
      data: {
        document_number: docNumber,
        title,
        doc_type,
        file_path: `/uploads/${req.file.filename}`,
        file_name: req.file.originalname,
        mime_type: req.file.mimetype,
        file_size: req.file.size,
        version,
        uploaded_by_user_id: (req as any).user?.id || null,
        mdr_model_id,
        device_id,
        notes
      },
      include: {
        device: { select: { id: true, device_id: true, serial_number: true } },
        mdrModel: { select: { id: true, model_name: true } }
      }
    });

    if (device_id) {
      await logDeviceAudit(
        device_id,
        'document_added',
        `Dokument hochgeladen: [${doc_type}] ${title} (${docNumber}, v${version})`,
        (req as any).user?.id
      );
    }

    res.json(formatDoc(doc));
  } catch (error) {
    console.error('Error uploading MDR document:', error);
    res.status(500).json({ error: 'Fehler beim Hochladen des Dokuments' });
  }
});

router.get('/documents/:id/view', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await prisma.mdrDocument.findUnique({ where: { id } });
    if (!doc) return res.status(404).json({ error: 'Dokument nicht gefunden' });

    let fullPath = path.join(uploadsDir, path.basename(doc.file_path));
    if (!fs.existsSync(fullPath)) {
      fullPath = path.join(reportsDir, path.basename(doc.file_path));
    }
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Datei auf dem Server nicht gefunden' });
    }

    res.setHeader('Content-Type', doc.mime_type || 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.file_name)}"`);
    res.sendFile(fullPath);
  } catch (error) {
    console.error('Error viewing document:', error);
    res.status(500).json({ error: 'Fehler beim Öffnen des Dokuments' });
  }
});

router.get('/documents/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await prisma.mdrDocument.findUnique({ where: { id } });
    if (!doc) return res.status(404).json({ error: 'Dokument nicht gefunden' });

    let fullPath = path.join(uploadsDir, path.basename(doc.file_path));
    if (!fs.existsSync(fullPath)) {
      fullPath = path.join(reportsDir, path.basename(doc.file_path));
    }
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Datei auf dem Server nicht gefunden' });
    }

    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(doc.file_name)}"`);
    res.download(fullPath, doc.file_name);
  } catch (error) {
    console.error('Error downloading document:', error);
    res.status(500).json({ error: 'Fehler beim Herunterladen des Dokuments' });
  }
});

router.delete('/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await prisma.mdrDocument.findUnique({ where: { id } });
    if (!doc) return res.status(404).json({ error: 'Dokument nicht gefunden' });

    // Remove file if exists
    const filename = path.basename(doc.file_path);
    const fullPath = path.join(uploadsDir, filename);
    if (fs.existsSync(fullPath)) {
      try { fs.unlinkSync(fullPath); } catch (e) { /* ignore */ }
    }

    await prisma.mdrDocument.delete({ where: { id } });

    if (doc.device_id) {
      await logDeviceAudit(
        doc.device_id,
        'document_deleted',
        `Dokument gelöscht: ${doc.title} (${doc.document_number})`,
        (req as any).user?.id
      );
    }

    res.json({ message: 'Dokument erfolgreich gelöscht' });
  } catch (error) {
    console.error('Error deleting document:', error);
    res.status(500).json({ error: 'Fehler beim Löschen des Dokuments' });
  }
});

// ==========================================
// 6. CERTIFICATE MANAGEMENT (ZERTIFIKATE)
// ==========================================
router.get('/certificates', async (req, res) => {
  try {
    const { model_id, manufacturer_id, status } = req.query;
    const where: any = {};
    if (model_id) where.mdr_model_id = String(model_id);
    if (manufacturer_id) where.manufacturer_id = String(manufacturer_id);

    const certs = await prisma.mdrCertificate.findMany({
      where,
      include: {
        mdrModel: { select: { id: true, model_name: true, device_type: true } },
        manufacturer: { select: { id: true, name: true } }
      },
      orderBy: { expiry_date: 'asc' }
    });

    const formatted = certs.map(formatCertificate);

    if (status) {
      return res.json(formatted.filter(c => c.computed_status === status));
    }

    res.json(formatted);
  } catch (error) {
    console.error('Error fetching certificates:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Zertifikate' });
  }
});

router.post('/certificates', upload.single('file'), async (req, res) => {
  try {
    const cert_number = req.body.cert_number || req.body.certNumber;
    const cert_type = req.body.cert_type || req.body.certType || 'CE';
    const issuer = req.body.issuer;
    const rawIssueDate = req.body.issue_date || req.body.issueDate;
    const issue_date = rawIssueDate ? new Date(rawIssueDate) : new Date();
    const rawExpDate = req.body.expiry_date || req.body.expiryDate;
    const expiry_date = rawExpDate ? new Date(rawExpDate) : null;
    const manufacturer_id = req.body.manufacturer_id || req.body.manufacturerId || null;
    const mdr_model_id = req.body.mdr_model_id || req.body.modelId || null;
    const verification_status = req.body.verification_status || req.body.verificationStatus || 'valid';
    const notes = req.body.notes || null;

    if (!cert_number || !issuer || !expiry_date) {
      return res.status(400).json({ error: 'Zertifikatsnummer, Aussteller und Ablaufdatum sind Pflichtfelder' });
    }

    const docPath = req.file ? `/uploads/${req.file.filename}` : null;

    const cert = await prisma.mdrCertificate.create({
      data: {
        cert_number,
        cert_type,
        issuer,
        issue_date,
        expiry_date,
        manufacturer_id,
        mdr_model_id,
        document_path: docPath,
        verification_status,
        last_verified_at: new Date(),
        notes
      },
      include: {
        mdrModel: true,
        manufacturer: true
      }
    });

    let documentId: string | null = null;
    if (req.file) {
      const year = new Date().getFullYear();
      const count = await prisma.mdrDocument.count();
      const docNumber = `DOC-${year}-${String(count + 1).padStart(4, '0')}`;
      const mdrDoc = await prisma.mdrDocument.create({
        data: {
          document_number: docNumber,
          title: `Zertifikat ${cert_number} (${issuer})`,
          doc_type: 'certificate',
          file_path: docPath!,
          file_name: req.file.originalname,
          mime_type: req.file.mimetype,
          file_size: req.file.size,
          version: '1.0',
          uploaded_by_user_id: (req as any).user?.id || null,
          mdr_model_id,
          notes: notes || null
        }
      });
      documentId = mdrDoc.id;
    }

    res.json(formatCertificate({
      ...cert,
      document_id: documentId,
      manufacturer_name: req.body.manufacturerName || req.body.manufacturer_name
    }));
  } catch (error) {
    console.error('Error creating certificate:', error);
    res.status(500).json({ error: 'Fehler beim Erstellen des Zertifikats' });
  }
});

router.put('/certificates/:id', upload.single('file'), async (req, res) => {
  try {
    const { id } = req.params;
    const old = await prisma.mdrCertificate.findUnique({ where: { id } });
    if (!old) return res.status(404).json({ error: 'Zertifikat nicht gefunden' });

    const cert_number = req.body.cert_number || req.body.certNumber;
    const cert_type = req.body.cert_type || req.body.certType;
    const issuer = req.body.issuer;
    const rawIssueDate = req.body.issue_date || req.body.issueDate;
    const issue_date = rawIssueDate ? new Date(rawIssueDate) : old.issue_date;
    const rawExpDate = req.body.expiry_date || req.body.expiryDate;
    const expiry_date = rawExpDate ? new Date(rawExpDate) : old.expiry_date;
    const manufacturer_id = req.body.manufacturer_id !== undefined ? (req.body.manufacturer_id || null) : (req.body.manufacturerId !== undefined ? (req.body.manufacturerId || null) : old.manufacturer_id);
    const mdr_model_id = req.body.mdr_model_id !== undefined ? (req.body.mdr_model_id || null) : (req.body.modelId !== undefined ? (req.body.modelId || null) : old.mdr_model_id);
    const verification_status = req.body.verification_status || req.body.verificationStatus || old.verification_status;
    const notes = req.body.notes !== undefined ? req.body.notes : old.notes;
    const verify_now = req.body.verify_now || req.body.verifyNow;

    const docPath = req.file ? `/uploads/${req.file.filename}` : old.document_path;

    const updated = await prisma.mdrCertificate.update({
      where: { id },
      data: {
        cert_number: cert_number || old.cert_number,
        cert_type: cert_type || old.cert_type,
        issuer: issuer || old.issuer,
        issue_date,
        expiry_date,
        manufacturer_id,
        mdr_model_id,
        document_path: docPath,
        verification_status,
        last_verified_at: verify_now === 'true' || verify_now === true ? new Date() : old.last_verified_at,
        notes
      },
      include: {
        mdrModel: true,
        manufacturer: true
      }
    });

    res.json(formatCertificate(updated));
  } catch (error) {
    console.error('Error updating certificate:', error);
    res.status(500).json({ error: 'Fehler beim Aktualisieren des Zertifikats' });
  }
});

router.delete('/certificates/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.mdrCertificate.delete({ where: { id } });
    res.json({ message: 'Zertifikat gelöscht' });
  } catch (error) {
    console.error('Error deleting certificate:', error);
    res.status(500).json({ error: 'Fehler beim Löschen des Zertifikats' });
  }
});

// ==========================================
// 7. MAINTENANCE & PRÜFTERMINE
// ==========================================
const handleMaintenance = async (req: any, res: any) => {
  try {
    const now = new Date();
    const in60d = new Date();
    in60d.setDate(now.getDate() + 60);

    const devices = await prisma.medicalDevice.findMany({
      include: {
        mdrModel: { select: { model_name: true, device_type: true } },
        customer: { select: { id: true, company_name: true, contact_person: true, city: true, phone: true } },
        inspections: {
          orderBy: { inspection_date: 'desc' },
          take: 1
        }
      },
      orderBy: { next_inspection_date: 'asc' }
    });

    const maintenanceList = devices.map(d => {
      const nextDate = d.next_inspection_date ? new Date(d.next_inspection_date) : null;
      const daysDiff = nextDate ? Math.ceil((nextDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 999;
      let urgency: 'OVERDUE' | 'URGENT' | 'UPCOMING' | 'OK' = 'OK';

      if (nextDate) {
        if (nextDate < now) {
          urgency = 'OVERDUE';
        } else if (daysDiff <= 30) {
          urgency = 'URGENT';
        } else if (daysDiff <= 90) {
          urgency = 'UPCOMING';
        }
      }

      return {
        id: d.id,
        deviceId: d.device_id,
        device_id: d.device_id,
        serialNumber: d.serial_number,
        serial_number: d.serial_number,
        modelName: d.mdrModel.model_name,
        model_name: d.mdrModel.model_name,
        deviceType: d.mdrModel.device_type,
        device_type: d.mdrModel.device_type,
        customer: d.customer?.company_name || d.customer?.contact_person || 'Auf Lager',
        customer_name: d.customer?.company_name || d.customer?.contact_person || 'Auf Lager',
        customerId: d.customer_id,
        customer_id: d.customer_id,
        customer_phone: d.customer?.phone || '',
        status: d.status,
        releaseStatus: d.release_status,
        release_status: d.release_status,
        lastInspectionDate: d.last_inspection_date,
        last_inspection_date: d.last_inspection_date,
        nextInspectionDate: d.next_inspection_date,
        next_inspection_date: d.next_inspection_date,
        urgency,
        daysDiff,
        latest_inspection: d.inspections[0] || null
      };
    });

    res.json(maintenanceList);
  } catch (error) {
    console.error('Error fetching maintenance schedule:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Prüftermine' });
  }
};

router.get('/maintenance', handleMaintenance);
router.get('/maintenance/schedule', handleMaintenance);

// ==========================================
// 8. COMPLIANCE & SWITZERLAND (CH-REGULATORIK)
// ==========================================
router.get('/compliance/swiss', async (req, res) => {
  try {
    // All devices delivered or destined for Switzerland
    const swissDevices = await prisma.medicalDevice.findMany({
      where: { delivery_country: 'CH' },
      include: {
        mdrModel: {
          include: {
            manufacturer: true,
            documents: true,
            certificates: true
          }
        },
        customer: true,
        documents: true,
        inspections: { where: { status: 'completed' } }
      },
      orderBy: { delivery_date: 'desc' }
    });

    const evaluated = swissDevices.map(dev => {
      const hasCHRep = Boolean(dev.mdrModel.ch_rep_name);
      const hasSwissmedicNotif = dev.mdrModel.swissmedic_status === 'Bestätigt' || dev.mdrModel.swissmedic_status === 'BESTAETIGT';
      const hasCustoms = dev.documents.some(d => d.doc_type === 'customs_ch' || d.doc_type?.includes('Zoll')) ||
                         dev.mdrModel.documents.some(d => d.doc_type === 'customs_ch' || d.doc_type?.includes('Zoll'));
      const hasDoC = dev.documents.some(d => d.doc_type === 'declaration_of_conformity' || d.doc_type?.includes('Konformität')) ||
                     dev.mdrModel.documents.some(d => d.doc_type === 'declaration_of_conformity' || d.doc_type?.includes('Konformität'));
      const hasInspection = dev.inspections.length > 0;

      const isFullyCompliant = hasCHRep && hasSwissmedicNotif && hasCustoms && hasDoC && hasInspection;

      return {
        id: dev.id,
        deviceId: dev.device_id,
        device_id: dev.device_id,
        serialNumber: dev.serial_number,
        serial_number: dev.serial_number,
        modelName: dev.mdrModel.model_name,
        model_name: dev.mdrModel.model_name,
        riskClass: dev.mdrModel.risk_class?.replace('Class_', '') || 'IIa',
        risk_class: dev.mdrModel.risk_class,
        customer: dev.customer?.company_name || dev.customer?.contact_person || 'Lager',
        customer_name: dev.customer?.company_name || dev.customer?.contact_person || 'Lager',
        customer_city: dev.customer?.city || '',
        deliveryDate: dev.delivery_date,
        delivery_date: dev.delivery_date,
        status: dev.status,
        releaseStatus: dev.release_status,
        release_status: dev.release_status,
        swissRepName: dev.mdrModel.ch_rep_name || null,
        ch_rep_name: dev.mdrModel.ch_rep_name || 'Fehlt!',
        ch_rep_address: dev.mdrModel.ch_rep_address,
        swissmedicNumber: dev.mdrModel.swissmedic_reg_number || null,
        swissmedic_reg_number: dev.mdrModel.swissmedic_reg_number || 'Keine Ref.',
        swissmedicStatus: dev.mdrModel.swissmedic_status || 'AUSSTEHEND',
        swissmedic_status: dev.mdrModel.swissmedic_status || 'Nicht gemeldet',
        hasDoc: hasDoC,
        has_doc: hasDoC,
        hasCustoms: hasCustoms,
        has_customs_doc: hasCustoms,
        hasInspection: hasInspection,
        has_inspection: hasInspection,
        isCompliant: isFullyCompliant,
        is_compliant: isFullyCompliant
      };
    });

    res.json(evaluated);
  } catch (error) {
    console.error('Error fetching Swiss compliance data:', error);
    res.status(500).json({ error: 'Fehler beim Laden der Schweizer Compliance-Daten' });
  }
});

// Audit Trail across all devices
const handleAuditTrail = async (req: any, res: any) => {
  try {
    const { device_id, action, limit } = req.query;
    const where: any = {};
    if (device_id) where.device_id = String(device_id);
    if (action) where.action = String(action);

    const auditTrail = await prisma.mdrHistory.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        device: { select: { id: true, device_id: true, serial_number: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: limit ? parseInt(String(limit), 10) : 100
    });

    const formatted = auditTrail.map(a => ({
      ...a,
      userName: a.user?.name || 'System',
      device: a.device ? {
        id: a.device.id,
        deviceId: a.device.device_id,
        serialNumber: a.device.serial_number
      } : undefined
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Error fetching audit trail:', error);
    res.status(500).json({ error: 'Fehler beim Laden des Audit-Trails' });
  }
};

router.get('/compliance/audit', handleAuditTrail);
router.get('/compliance/audit-trail', handleAuditTrail);

export default router;
