import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { DropZone } from '../components/DropZone';
import { 
  Calculator, 
  Package, 
  Truck, 
  Plane, 
  Train, 
  Ship, 
  Plus, 
  Trash2, 
  Copy, 
  Download, 
  FileText, 
  CheckCircle, 
  AlertTriangle, 
  ArrowRight, 
  TrendingUp, 
  DollarSign, 
  Percent, 
  Search, 
  Filter, 
  X, 
  RefreshCw, 
  BarChart2, 
  Info,
  Calendar,
  Check,
  Building,
  UploadCloud,
  FileSpreadsheet,
  Layers,
  ShieldCheck,
  Tag,
  User,
  ShoppingBag,
  ExternalLink
} from 'lucide-react';

interface Manufacturer {
  id: string;
  name: string;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  cost: number;
  hs_code?: string | null;
}

interface Customer {
  id: string;
  company_name?: string | null;
  contact_person?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  customer_number?: string | null;
  city?: string | null;
  type?: string | null;
}

interface SalesOrder {
  id: string;
  invoice_number?: string | null;
  order_date: string;
  totalAmount?: number;
  customer?: {
    company_name?: string | null;
    contact_person?: string | null;
  } | null;
}

interface PackageItem {
  id?: string;
  package_number: number;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  gross_weight_kg: number;
  volume_cbm?: number;
  chargeable_weight_kg?: number;
}

interface ShipmentItem {
  id?: string;
  product_id?: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  hs_code?: string | null;
  duty_rate_percent: number;
}

interface ImportShipment {
  id: string;
  reference_number: string;
  shipment_date: string;
  status: string;
  manufacturer_id?: string | null;
  manufacturer?: Manufacturer | null;
  carrier_name?: string | null;
  customer_id?: string | null;
  customer?: Customer | null;
  sales_order_id?: string | null;
  salesOrder?: SalesOrder | null;

  goods_value: number;
  currency: string;
  exchange_rate: number;
  incoterm: string;
  port_of_loading?: string | null;
  transport_mode: string;
  transit_days: number;

  pre_carriage_cost: number;
  main_carriage_cost: number;
  insurance_rate_percent: number;

  customs_clearance_fee_nl: number;
  fiscal_rep_fee_nl: number;
  on_carriage_nl_hilden: number;
  other_costs_nl: number;

  customs_clearance_fee_de: number;
  on_carriage_de_hilden: number;
  other_costs_de: number;
  interest_rate_pa: number;
  vat_refund_days: number;

  selected_variant: string;
  invoice_file?: string | null;
  packing_list_file?: string | null;
  carrier_offer_file?: string | null;
  other_files?: string | null;
  notes?: string | null;

  items: ShipmentItem[];
  packages: PackageItem[];
  calculation?: any;
}

export default function ImportCalculator() {
  const [shipments, setShipments] = useState<ImportShipment[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [availableCarriers, setAvailableCarriers] = useState<string[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [transportFilter, setTransportFilter] = useState('all');

  // Modal / Editor State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<ImportShipment | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'comparison' | 'items' | 'packages'>('editor');
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Form Fields
  const [referenceNumber, setReferenceNumber] = useState('');
  const [shipmentDate, setShipmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState('Angebot');
  const [manufacturerId, setManufacturerId] = useState('');
  const [carrierName, setCarrierName] = useState('');
  const [isCustomCarrier, setIsCustomCarrier] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [salesOrderId, setSalesOrderId] = useState('');

  const [goodsValue, setGoodsValue] = useState<number>(0);
  const [currency, setCurrency] = useState('USD');
  const [exchangeRate, setExchangeRate] = useState<number>(1.08);
  const [incoterm, setIncoterm] = useState('FOB');
  const [portOfLoading, setPortOfLoading] = useState('Ningbo');
  const [transportMode, setTransportMode] = useState('Bahn');
  const [transitDays, setTransitDays] = useState<number>(28);

  const [preCarriageCost, setPreCarriageCost] = useState<number>(0);
  const [mainCarriageCost, setMainCarriageCost] = useState<number>(450);
  const [insuranceRatePercent, setInsuranceRatePercent] = useState<number>(0.3);

  // Variant A (NL)
  const [customsClearanceFeeNl, setCustomsClearanceFeeNl] = useState<number>(150);
  const [fiscalRepFeeNl, setFiscalRepFeeNl] = useState<number>(120);
  const [onCarriageNlHilden, setOnCarriageNlHilden] = useState<number>(350);
  const [otherCostsNl, setOtherCostsNl] = useState<number>(0);

  // Variant B (DE)
  const [customsClearanceFeeDe, setCustomsClearanceFeeDe] = useState<number>(180);
  const [onCarriageDeHilden, setOnCarriageDeHilden] = useState<number>(250);
  const [otherCostsDe, setOtherCostsDe] = useState<number>(0);
  const [interestRatePa, setInterestRatePa] = useState<number>(6.0);
  const [vatRefundDays, setVatRefundDays] = useState<number>(45);

  const [selectedVariant, setSelectedVariant] = useState<string>('A');
  const [notes, setNotes] = useState('');

  // Items & Packages
  const [formItems, setFormItems] = useState<ShipmentItem[]>([]);
  const [formPackages, setFormPackages] = useState<PackageItem[]>([]);

  // Quick Product Adder State (Tab 1)
  const [quickProductId, setQuickProductId] = useState('');
  const [quickQty, setQuickQty] = useState<number>(1);
  const [quickPrice, setQuickPrice] = useState<number | ''>('');

  // Files
  const [invoiceFile, setInvoiceFile] = useState<string | null>(null);
  const [packingListFile, setPackingListFile] = useState<string | null>(null);
  const [carrierOfferFile, setCarrierOfferFile] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Load Data
  const fetchData = async () => {
    try {
      setLoading(true);
      const [
        shipmentsRes,
        statsRes,
        mfRes,
        prodRes,
        custRes,
        setRes,
        salesRes,
        procRes
      ] = await Promise.all([
        axios.get('/api/import-shipments').catch(err => {
          console.warn('Could not load import shipments:', err);
          return { data: [] };
        }),
        axios.get('/api/import-shipments/stats/summary').catch(err => {
          console.warn('Could not load stats summary:', err);
          return { data: null };
        }),
        axios.get('/api/manufacturers').catch(err => {
          console.error('Could not load manufacturers:', err);
          return { data: [] };
        }),
        axios.get('/api/products').catch(err => {
          console.error('Could not load products:', err);
          return { data: [] };
        }),
        axios.get('/api/customers').catch(err => {
          console.error('Could not load customers:', err);
          return { data: [] };
        }),
        axios.get('/api/settings').catch(err => {
          console.warn('Could not load settings:', err);
          return { data: {} };
        }),
        axios.get('/api/sales').catch(err => {
          console.warn('Could not load sales orders:', err);
          return { data: [] };
        }),
        axios.get('/api/procurements').catch(err => {
          console.warn('Could not load procurements (Logistik):', err);
          return { data: [] };
        })
      ]);

      const loadedShipments = Array.isArray(shipmentsRes.data) ? shipmentsRes.data : [];
      const loadedManufacturers = Array.isArray(mfRes.data) ? mfRes.data : [];
      const loadedProducts = Array.isArray(prodRes.data) ? prodRes.data : [];
      const loadedCustomers = Array.isArray(custRes.data) ? custRes.data : [];
      const loadedSales = Array.isArray(salesRes.data) ? salesRes.data : [];
      const loadedProcurements = Array.isArray(procRes.data) ? procRes.data : [];

      setShipments(loadedShipments);
      setStats(statsRes.data || null);
      setManufacturers(loadedManufacturers);
      const sortedProds = [...loadedProducts].sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
      setCustomers(loadedCustomers);
      setSalesOrders(loadedSales);

      // Build Carriers list from settings, procurements (Logistik) & existing shipments
      const carrierSet = new Set<string>([
        'Dachser / Trans-Eurasia Rail',
        'DHL Global Forwarding',
        'Clearfreight',
        'Mainfreight',
        'DB Schenker',
        'Kühne + Nagel',
        'DSV Panalpina',
        'FedEx Trade Networks',
        'DDP'
      ]);

      // Add from settings
      if (typeof setRes.data?.speditionen === 'string') {
        setRes.data.speditionen.split(',').forEach((s: string) => {
          const trimmed = s.trim();
          if (trimmed) carrierSet.add(trimmed);
        });
      }

      // Add from Logistik (procurements)
      loadedProcurements.forEach((p: any) => {
        if (p.spedition && typeof p.spedition === 'string') {
          const trimmed = p.spedition.trim();
          if (trimmed) carrierSet.add(trimmed);
        }
      });

      // Add from existing import shipments
      loadedShipments.forEach((s: any) => {
        if (s.carrier_name && typeof s.carrier_name === 'string') {
          const trimmed = s.carrier_name.trim();
          if (trimmed) carrierSet.add(trimmed);
        }
      });

      const carrierList = Array.from(carrierSet).sort((a, b) => a.localeCompare(b));
      setAvailableCarriers(carrierList);
    } catch (err) {
      console.error('Error fetching import calculator data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingShipment(null);
    setReferenceNumber(`IMP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
    setShipmentDate(new Date().toISOString().split('T')[0]);
    setStatus('Angebot');
    setManufacturerId(manufacturers[0]?.id || '');
    setCarrierName(availableCarriers[0] || 'Dachser / Trans-Eurasia Rail');
    setIsCustomCarrier(false);
    setCustomerId('');
    setSalesOrderId('');

    setGoodsValue(2000);
    setCurrency('USD');
    setExchangeRate(1.08);
    setIncoterm('FOB');
    setPortOfLoading('Ningbo');
    setTransportMode('Bahn');
    setTransitDays(28);

    setPreCarriageCost(0);
    setMainCarriageCost(450);
    setInsuranceRatePercent(0.3);

    setCustomsClearanceFeeNl(150);
    setFiscalRepFeeNl(120);
    setOnCarriageNlHilden(350);
    setOtherCostsNl(0);

    setCustomsClearanceFeeDe(180);
    setOnCarriageDeHilden(250);
    setOtherCostsDe(0);
    setInterestRatePa(6.0);
    setVatRefundDays(45);

    setSelectedVariant('A');
    setNotes('');

    setFormItems([
      {
        product_id: null,
        item_name: 'DERMA-V02 (Aqua Synergy X)',
        quantity: 1,
        unit_price: 1300,
        total_price: 1300,
        hs_code: '8543709990',
        duty_rate_percent: 0.0
      },
      {
        product_id: null,
        item_name: 'DERMA-AQUA-2501 (Aqua Peel XM1)',
        quantity: 1,
        unit_price: 700,
        total_price: 700,
        hs_code: '8543709990',
        duty_rate_percent: 0.0
      }
    ]);

    setFormPackages([
      {
        package_number: 1,
        length_cm: 57,
        width_cm: 55,
        height_cm: 126,
        gross_weight_kg: 37
      },
      {
        package_number: 2,
        length_cm: 50,
        width_cm: 50,
        height_cm: 45,
        gross_weight_kg: 16.5
      }
    ]);

    setInvoiceFile(null);
    setPackingListFile(null);
    setCarrierOfferFile(null);

    setActiveTab('editor');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (shipment: ImportShipment) => {
    setEditingShipment(shipment);
    setReferenceNumber(shipment.reference_number);
    setShipmentDate(shipment.shipment_date ? new Date(shipment.shipment_date).toISOString().split('T')[0] : '');
    setStatus(shipment.status || 'Angebot');
    setManufacturerId(shipment.manufacturer_id || '');
    
    // Check carrier
    const cName = shipment.carrier_name || '';
    setCarrierName(cName);
    setIsCustomCarrier(Boolean(cName && !availableCarriers.includes(cName)));

    setCustomerId(shipment.customer_id || '');
    setSalesOrderId(shipment.sales_order_id || '');

    setGoodsValue(Number(shipment.goods_value) || 0);
    setCurrency(shipment.currency || 'USD');
    setExchangeRate(Number(shipment.exchange_rate) || 1.08);
    setIncoterm(shipment.incoterm || 'FOB');
    setPortOfLoading(shipment.port_of_loading || 'Ningbo');
    setTransportMode(shipment.transport_mode || 'Bahn');
    setTransitDays(Number(shipment.transit_days) || 28);

    setPreCarriageCost(Number(shipment.pre_carriage_cost) || 0);
    setMainCarriageCost(Number(shipment.main_carriage_cost) || 0);
    setInsuranceRatePercent(Number(shipment.insurance_rate_percent ?? 0.3));

    setCustomsClearanceFeeNl(Number(shipment.customs_clearance_fee_nl ?? 150));
    setFiscalRepFeeNl(Number(shipment.fiscal_rep_fee_nl ?? 120));
    setOnCarriageNlHilden(Number(shipment.on_carriage_nl_hilden ?? 350));
    setOtherCostsNl(Number(shipment.other_costs_nl ?? 0));

    setCustomsClearanceFeeDe(Number(shipment.customs_clearance_fee_de ?? 180));
    setOnCarriageDeHilden(Number(shipment.on_carriage_de_hilden ?? 250));
    setOtherCostsDe(Number(shipment.other_costs_de ?? 0));
    setInterestRatePa(Number(shipment.interest_rate_pa ?? 6.0));
    setVatRefundDays(Number(shipment.vat_refund_days ?? 45));

    setSelectedVariant(shipment.selected_variant || 'A');
    setNotes(shipment.notes || '');

    setFormItems(shipment.items?.map(it => ({ ...it })) || []);
    setFormPackages(shipment.packages?.map(p => ({ ...p })) || []);

    setInvoiceFile(shipment.invoice_file || null);
    setPackingListFile(shipment.packing_list_file || null);
    setCarrierOfferFile(shipment.carrier_offer_file || null);

    setActiveTab('comparison');
    setIsModalOpen(true);
  };

  // Duplicate shipment
  const handleDuplicate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await axios.post(`/api/import-shipments/${id}/duplicate`);
      showNotification('Sendung erfolgreich dupliziert!');
      fetchData();
    } catch (err) {
      console.error(err);
      showNotification('Fehler beim Duplizieren', 'error');
    }
  };

  // Delete shipment
  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Möchten Sie diese Sendung wirklich löschen?')) return;
    try {
      await axios.delete(`/api/import-shipments/${id}`);
      showNotification('Sendung gelöscht');
      fetchData();
    } catch (err) {
      console.error(err);
      showNotification('Fehler beim Löschen', 'error');
    }
  };

  // Apply cost price to products
  const handleApplyCostToProducts = async (shipmentId: string, variant: string) => {
    try {
      const res = await axios.post(`/api/import-shipments/${shipmentId}/apply-cost-to-products`, {
        variant
      });
      showNotification(res.data.message || 'Einstandspreise übernommen!');
      fetchData();
    } catch (err) {
      console.error(err);
      showNotification('Fehler beim Übernehmen der Einstandspreise', 'error');
    }
  };

  // File Upload
  const uploadImportFile = async (file: File, targetField: 'invoice' | 'packing' | 'carrier') => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', 'import_shipment');

    setIsUploading(true);
    try {
      const res = await axios.post('/api/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const filePath = res.data.file_path;
      if (targetField === 'invoice') setInvoiceFile(filePath);
      if (targetField === 'packing') setPackingListFile(filePath);
      if (targetField === 'carrier') setCarrierOfferFile(filePath);
      showNotification('Datei erfolgreich hochgeladen');
    } catch (err) {
      console.error('File upload error:', err);
      showNotification('Fehler beim Upload', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetField: 'invoice' | 'packing' | 'carrier') => {
    const file = e.target.files?.[0];
    if (file) uploadImportFile(file, targetField);
  };

  // Live Reactive Calculation in Editor Modal
  const liveCalculation = useMemo(() => {
    const rawGoodsVal = Math.max(0, Number(goodsValue) || 0);
    const exRate = Math.max(0.0001, Number(exchangeRate) || 1.08);
    const goodsValEur = currency === 'USD' ? (rawGoodsVal / exRate) : rawGoodsVal;

    // Packages metrics
    const pkgsWithMetrics = formPackages.map((p, idx) => {
      const l = Number(p.length_cm) || 0;
      const w = Number(p.width_cm) || 0;
      const h = Number(p.height_cm) || 0;
      const gross = Number(p.gross_weight_kg) || 0;
      const vol = (l * w * h) / 1_000_000;
      const isAir = transportMode === 'Luft';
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
    });

    const totalGross = pkgsWithMetrics.reduce((s, p) => s + p.gross_weight_kg, 0);
    const totalVol = pkgsWithMetrics.reduce((s, p) => s + p.volume_cbm, 0);
    const totalChargeable = pkgsWithMetrics.reduce((s, p) => s + p.chargeable_weight_kg, 0);

    const mainCarriage = Math.max(0, Number(mainCarriageCost) || 0);
    const preCarriage = Math.max(0, Number(preCarriageCost) || 0);
    const insRate = Math.max(0, Number(insuranceRatePercent) || 0.3);
    const insCost = (goodsValEur + mainCarriage) * (insRate / 100);

    // Customs value
    let zollwertEur = goodsValEur + mainCarriage + insCost;
    if (incoterm === 'EXW') zollwertEur += preCarriage;
    else if (incoterm === 'CIF' || incoterm === 'DAP') zollwertEur = goodsValEur;

    // Items Duty
    const itemsTotalDoc = formItems.reduce((s, it) => s + (Number(it.total_price) || (Number(it.unit_price) * Number(it.quantity)) || 0), 0);
    const baseDoc = itemsTotalDoc > 0 ? itemsTotalDoc : rawGoodsVal;

    let totalDutyEur = 0;
    const itemsDetailed = formItems.map(it => {
      const q = Math.max(1, Number(it.quantity) || 1);
      const uDoc = Number(it.unit_price) || 0;
      const tDoc = (Number(it.total_price) > 0) ? Number(it.total_price) : (uDoc * q);
      const tEur = currency === 'USD' ? (tDoc / exRate) : tDoc;
      const share = baseDoc > 0 ? (tDoc / baseDoc) : 0;
      const cVal = zollwertEur * share;
      const duty = cVal * ((Number(it.duty_rate_percent) || 0) / 100);

      totalDutyEur += duty;
      return {
        ...it,
        quantity: q,
        unit_price_eur: tEur / q,
        total_price_eur: tEur,
        share,
        customs_value_eur: cVal,
        duty_amount_eur: duty
      };
    });

    // Variant A
    const clNl = Number(customsClearanceFeeNl) || 0;
    const frNl = Number(fiscalRepFeeNl) || 0;
    const onNl = Number(onCarriageNlHilden) || 0;
    const othNl = Number(otherCostsNl) || 0;
    const nonGoodsA = preCarriage + mainCarriage + insCost + totalDutyEur + clNl + frNl + onNl + othNl;
    const totalA = goodsValEur + nonGoodsA;
    const markupA = goodsValEur > 0 ? ((nonGoodsA / goodsValEur) * 100) : 0;

    // Variant B
    const clDe = Number(customsClearanceFeeDe) || 0;
    const onDe = Number(onCarriageDeHilden) || 0;
    const othDe = Number(otherCostsDe) || 0;
    const intPa = Number(interestRatePa) || 6.0;
    const refDays = Number(vatRefundDays) || 45;

    const eustBase = zollwertEur + totalDutyEur + onDe;
    const eustAmount = eustBase * 0.19;
    const liquidityCost = eustAmount * (intPa / 100) * (refDays / 365);
    const nonGoodsB = preCarriage + mainCarriage + insCost + totalDutyEur + clDe + onDe + othDe + liquidityCost;
    const totalB = goodsValEur + nonGoodsB;
    const markupB = goodsValEur > 0 ? ((nonGoodsB / goodsValEur) * 100) : 0;

    // Per Item Landed Costs
    const itemsFinal = itemsDetailed.map(it => {
      const extraA = nonGoodsA * it.share;
      const landedA = it.total_price_eur + extraA;
      const unitA = landedA / it.quantity;

      const extraB = nonGoodsB * it.share;
      const landedB = it.total_price_eur + extraB;
      const unitB = landedB / it.quantity;

      return {
        ...it,
        landed_unit_a: unitA,
        landed_unit_b: unitB,
        landed_total_a: landedA,
        landed_total_b: landedB
      };
    });

    const diff = Number((totalB - totalA).toFixed(2));
    const cheaper = diff > 0.01 ? 'A' : diff < -0.01 ? 'B' : 'EQUAL';
    const savings = Math.abs(diff);

    return {
      goods_value_eur: goodsValEur,
      zollwert_eur: zollwertEur,
      total_duty_eur: totalDutyEur,
      total_gross_kg: totalGross,
      total_volume_cbm: totalVol,
      total_chargeable_kg: totalChargeable,
      ins_cost: insCost,
      pkgsWithMetrics,
      itemsFinal,
      variant_a: {
        clearance: clNl,
        fiscal_rep: frNl,
        on_carriage: onNl,
        other: othNl,
        non_goods: nonGoodsA,
        total: totalA,
        markup: markupA
      },
      variant_b: {
        clearance: clDe,
        on_carriage: onDe,
        other: othDe,
        eust_base: eustBase,
        eust_amount: eustAmount,
        liquidity_cost: liquidityCost,
        non_goods: nonGoodsB,
        total: totalB,
        markup: markupB
      },
      diff,
      cheaper,
      savings
    };
  }, [
    goodsValue, currency, exchangeRate, incoterm, transportMode,
    preCarriageCost, mainCarriageCost, insuranceRatePercent,
    customsClearanceFeeNl, fiscalRepFeeNl, onCarriageNlHilden, otherCostsNl,
    customsClearanceFeeDe, onCarriageDeHilden, otherCostsDe, interestRatePa, vatRefundDays,
    formItems, formPackages
  ]);

  // Save Shipment
  const handleSaveShipment = async () => {
    if (!referenceNumber.trim()) {
      alert('Bitte geben Sie eine Referenz-/Rechnungsnummer ein.');
      return;
    }

    const payload = {
      reference_number: referenceNumber,
      shipment_date: shipmentDate,
      status,
      manufacturer_id: manufacturerId || null,
      carrier_name: carrierName || null,
      customer_id: customerId || null,
      sales_order_id: salesOrderId || null,
      goods_value: goodsValue,
      currency,
      exchange_rate: exchangeRate,
      incoterm,
      port_of_loading: portOfLoading,
      transport_mode: transportMode,
      transit_days: transitDays,
      pre_carriage_cost: preCarriageCost,
      main_carriage_cost: mainCarriageCost,
      insurance_rate_percent: insuranceRatePercent,
      customs_clearance_fee_nl: customsClearanceFeeNl,
      fiscal_rep_fee_nl: fiscalRepFeeNl,
      on_carriage_nl_hilden: onCarriageNlHilden,
      other_costs_nl: otherCostsNl,
      customs_clearance_fee_de: customsClearanceFeeDe,
      on_carriage_de_hilden: onCarriageDeHilden,
      other_costs_de: otherCostsDe,
      interest_rate_pa: interestRatePa,
      vat_refund_days: vatRefundDays,
      selected_variant: selectedVariant,
      invoice_file: invoiceFile,
      packing_list_file: packingListFile,
      carrier_offer_file: carrierOfferFile,
      notes,
      items: formItems,
      packages: formPackages
    };

    try {
      if (editingShipment) {
        await axios.put(`/api/import-shipments/${editingShipment.id}`, payload);
        showNotification('Sendung erfolgreich aktualisiert!');
      } else {
        await axios.post('/api/import-shipments', payload);
        showNotification('Sendung erfolgreich erstellt!');
      }
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Error saving shipment:', err);
      showNotification('Fehler beim Speichern', 'error');
    }
  };

  // Add Item
  const handleAddItem = () => {
    setFormItems(prev => [
      ...prev,
      {
        product_id: null,
        item_name: 'Neues Produkt',
        quantity: 1,
        unit_price: 500,
        total_price: 500,
        hs_code: '8543709990',
        duty_rate_percent: 0.0
      }
    ]);
  };

  // Update Item
  const handleUpdateItem = (index: number, field: string, value: any) => {
    setFormItems(prev => {
      const next = [...prev];
      const cur = { ...next[index], [field]: value };
      if (field === 'unit_price' || field === 'quantity') {
        const q = field === 'quantity' ? Number(value) : cur.quantity;
        const p = field === 'unit_price' ? Number(value) : cur.unit_price;
        cur.total_price = q * p;
      }
      if (field === 'product_id') {
        const prod = products.find(p => p.id === value);
        if (prod) {
          cur.item_name = prod.name;
          cur.hs_code = prod.hs_code || cur.hs_code;
          if (prod.cost > 0 && cur.unit_price === 0) {
            cur.unit_price = prod.cost;
            cur.total_price = cur.quantity * prod.cost;
          }
        }
      }
      next[index] = cur;
      return next;
    });
  };

  // Quick Product Selection Handlers (Tab 1)
  const handleQuickProductSelect = (id: string) => {
    setQuickProductId(id);
    const prod = products.find(p => p.id === id);
    if (prod) {
      setQuickPrice(prod.cost > 0 ? prod.cost : '');
    } else {
      setQuickPrice('');
    }
  };

  const handleAddQuickProduct = () => {
    if (!quickProductId) return;
    const prod = products.find(p => p.id === quickProductId);
    if (!prod) return;
    const qty = Number(quickQty) > 0 ? Number(quickQty) : 1;
    const price = quickPrice !== '' ? Number(quickPrice) : (prod.cost || 0);
    const newItem: ShipmentItem = {
      product_id: prod.id,
      item_name: prod.name,
      quantity: qty,
      unit_price: price,
      total_price: qty * price,
      hs_code: prod.hs_code || '8543709990',
      duty_rate_percent: 0.0
    };
    setFormItems(prev => {
      const next = [...prev, newItem];
      const sum = next.reduce((s, it) => s + (it.quantity * it.unit_price), 0);
      setGoodsValue(sum);
      return next;
    });
    setQuickProductId('');
    setQuickQty(1);
    setQuickPrice('');
    showNotification(`Produkt "${prod.name}" hinzugefügt`);
  };

  // Remove Item
  const handleRemoveItem = (index: number) => {
    setFormItems(prev => prev.filter((_, i) => i !== index));
  };

  // Add Package
  const handleAddPackage = () => {
    setFormPackages(prev => [
      ...prev,
      {
        package_number: prev.length + 1,
        length_cm: 50,
        width_cm: 50,
        height_cm: 50,
        gross_weight_kg: 20
      }
    ]);
  };

  // Update Package
  const handleUpdatePackage = (index: number, field: string, value: any) => {
    setFormPackages(prev => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: Number(value) || 0 };
      return next;
    });
  };

  // Remove Package
  const handleRemovePackage = (index: number) => {
    setFormPackages(prev => prev.filter((_, i) => i !== index));
  };

  // Filtered shipments
  const filteredShipments = shipments.filter(s => {
    const matchesSearch = 
      s.reference_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.manufacturer?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.carrier_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.port_of_loading?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || s.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesTransport = transportFilter === 'all' || s.transport_mode.toLowerCase() === transportFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesTransport;
  });

  return (
    <div style={{ padding: '24px 32px' }}>
      {/* Toast Notification */}
      {notification && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 999999,
          padding: '12px 20px',
          borderRadius: '8px',
          background: notification.type === 'success' ? '#10b981' : '#ef4444',
          color: '#ffffff',
          fontWeight: 600,
          boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {notification.type === 'success' ? <Check size={18} /> : <AlertTriangle size={18} />}
          {notification.message}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)' }}>
            <Calculator className="text-accent" size={30} />
            Import-Kostenrechner
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Landed-Cost-Kalkulation & A/B-Vergleich: Verzollung NL (Verfahren 42 mit Fiskalvertreter) vs. DE (EUSt & Vorsteuer)
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button 
            className="btn btn-primary"
            onClick={handleOpenCreateModal}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Plus size={18} />
            Neue Importsendung kalkulieren
          </button>
        </div>
      </div>

      {/* Legal & Regulatory Notice Banner */}
      <div style={{
        background: 'rgba(245, 158, 11, 0.08)',
        border: '1px solid rgba(245, 158, 11, 0.25)',
        borderRadius: '10px',
        padding: '12px 18px',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px'
      }}>
        <Info size={20} style={{ color: '#f59e0b', flexShrink: 0 }} />
        <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          <strong style={{ color: '#f59e0b' }}>Gesetzlicher Hinweis:</strong> Kalkulationshilfe, ersetzt keine Steuerberatung. Zollverfahren 42 (steuerfreie Einfuhr mit anschließender innergemeinschaftlicher Lieferung) setzt eine unmittelbare Weiterbeförderung in einen anderen EU-Mitgliedstaat sowie gültige USt-IdNr./EORI-Nummern von Versender und Empfänger voraus.
        </div>
      </div>

      {/* Metrics Row */}
      {stats && (
        <div className="grid-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
          <div className="glass-panel" style={{ padding: '18px' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Offene Importsendungen
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '6px', color: 'var(--accent-primary)' }}>
              {stats.open_shipments_count} <span style={{ fontSize: '14px', fontWeight: 400, color: 'var(--text-secondary)' }}>/ {stats.total_shipments} gesamt</span>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '18px' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Summe Landed Cost (Laufender Monat)
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '6px', color: '#10b981' }}>
              € {stats.monthly_summary?.slice(-1)[0]?.total_cost?.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0,00'}
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '18px' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Ø Aufschlag je Lieferant
            </div>
            <div style={{ fontSize: '14px', fontWeight: 600, marginTop: '6px', color: 'var(--text-primary)' }}>
              {stats.avg_markup_by_supplier?.[0] ? (
                <>
                  <span style={{ color: 'var(--accent-primary)' }}>+{stats.avg_markup_by_supplier[0].avg_markup_percent}%</span> ({stats.avg_markup_by_supplier[0].supplier})
                </>
              ) : 'Keine Daten'}
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '18px' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Ø Aufschlag je Spediteur
            </div>
            <div style={{ fontSize: '14px', fontWeight: 600, marginTop: '6px', color: 'var(--text-primary)' }}>
              {stats.avg_markup_by_carrier?.[0] ? (
                <>
                  <span style={{ color: '#8b5cf6' }}>+{stats.avg_markup_by_carrier[0].avg_markup_percent}%</span> ({stats.avg_markup_by_carrier[0].carrier})
                </>
              ) : 'Keine Daten'}
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="glass-panel" style={{ padding: '14px 18px', marginBottom: '20px', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '220px' }}>
          <Search size={18} style={{ color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Suche nach Rechnungsnr, Lieferant, Spedition..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ height: '36px', width: '100%' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Status:</span>
          <select 
            className="form-control"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            style={{ height: '36px', fontSize: '13px' }}
          >
            <option value="all">Alle Status</option>
            <option value="Anfrage">Anfrage</option>
            <option value="Angebot">Angebot</option>
            <option value="bestellt">Bestellt</option>
            <option value="unterwegs">Unterwegs</option>
            <option value="verzollt">Verzollt</option>
            <option value="geliefert">Geliefert</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Transport:</span>
          <select 
            className="form-control"
            value={transportFilter}
            onChange={e => setTransportFilter(e.target.value)}
            style={{ height: '36px', fontSize: '13px' }}
          >
            <option value="all">Alle Verkehrsträger</option>
            <option value="Bahn">Bahn</option>
            <option value="See">See</option>
            <option value="Luft">Luft</option>
          </select>
        </div>
      </div>

      {/* Shipments Table */}
      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600 }}>Gespeicherte Importsendungen ({filteredShipments.length})</h2>
        </div>

        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Lade Sendungsdaten...
          </div>
        ) : filteredShipments.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Keine Importsendungen gefunden. Legen Sie über „Neue Importsendung kalkulieren“ eine an!
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px 16px' }}>Referenz / Datum</th>
                  <th style={{ padding: '12px 16px' }}>Lieferant & Spedition</th>
                  <th style={{ padding: '12px 16px' }}>Route & Incoterm</th>
                  <th style={{ padding: '12px 16px' }}>Warenwert</th>
                  <th style={{ padding: '12px 16px' }}>Variante A (NL Verf. 42)</th>
                  <th style={{ padding: '12px 16px' }}>Variante B (DE Direkt)</th>
                  <th style={{ padding: '12px 16px' }}>Empfehlung</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {filteredShipments.map(s => {
                  const calc = s.calculation;
                  const isA = calc?.cheaper_variant === 'A';
                  const isB = calc?.cheaper_variant === 'B';

                  return (
                    <tr 
                      key={s.id}
                      style={{ borderBottom: '1px solid var(--border-color)', cursor: 'pointer', transition: 'background 0.15s' }}
                      onClick={() => handleOpenEditModal(s)}
                      className="table-row-hover"
                    >
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {s.reference_number}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {new Date(s.shipment_date).toLocaleDateString('de-DE')} • 
                          <span style={{ 
                            marginLeft: '6px',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            fontSize: '10px',
                            fontWeight: 600,
                            background: s.status === 'geliefert' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                            color: s.status === 'geliefert' ? '#10b981' : '#3b82f6'
                          }}>
                            {s.status}
                          </span>
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 500 }}>{s.manufacturer?.name || '—'}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Spediteur: {s.carrier_name || '—'}</div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {s.transport_mode === 'Bahn' && <Train size={14} className="text-accent" />}
                          {s.transport_mode === 'See' && <Ship size={14} className="text-accent" />}
                          {s.transport_mode === 'Luft' && <Plane size={14} className="text-accent" />}
                          <span style={{ fontWeight: 600 }}>{s.incoterm}</span>
                          <span style={{ color: 'var(--text-secondary)' }}>• {s.port_of_loading || 'China'} &rarr; Hilden</span>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          Laufzeit: {s.transit_days} Tage • {s.packages?.length || 0} Packstücke
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{s.goods_value?.toLocaleString('de-DE')} {s.currency}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          ≈ € {calc?.goods_value_eur?.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: isA ? 700 : 500, color: isA ? '#10b981' : 'inherit' }}>
                          € {calc?.variant_a?.total_real_cost?.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          +{calc?.variant_a?.markup_percent}% Aufschlag
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: isB ? 700 : 500, color: isB ? '#10b981' : 'inherit' }}>
                          € {calc?.variant_b?.total_real_cost?.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          +{calc?.variant_b?.markup_percent}% Aufschlag
                        </div>
                      </td>

                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: isA ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                          color: isA ? '#10b981' : '#3b82f6',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          <CheckCircle size={12} />
                          {isA ? 'Variante A (NL)' : isB ? 'Variante B (DE)' : 'Gleich'}
                        </span>
                        {calc?.savings_amount > 0 && (
                          <div style={{ fontSize: '11px', color: '#10b981', marginTop: '2px', fontWeight: 600 }}>
                            Spart {calc.savings_amount.toFixed(2)} € ({calc.savings_percent}%)
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
                          <a 
                            href={`/api/import-shipments/${s.id}/pdf`}
                            download
                            className="btn btn-secondary"
                            title="PDF-Bericht exportieren"
                            style={{ padding: '6px 10px' }}
                          >
                            <Download size={14} />
                          </a>

                          <a 
                            href={`/api/import-shipments/${s.id}/csv`}
                            download
                            className="btn btn-secondary"
                            title="CSV-Export"
                            style={{ padding: '6px 10px' }}
                          >
                            <FileSpreadsheet size={14} />
                          </a>

                          <button 
                            className="btn btn-secondary"
                            onClick={(e) => handleDuplicate(s.id, e)}
                            title="Sendung duplizieren"
                            style={{ padding: '6px 10px' }}
                          >
                            <Copy size={14} />
                          </button>

                          <button 
                            className="btn btn-secondary"
                            onClick={(e) => handleDelete(s.id, e)}
                            title="Sendung löschen"
                            style={{ padding: '6px 10px', color: '#ef4444' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* =========================================================================
          MODAL: Import Calculator & Comparison View (Dashboard Design System)
          ========================================================================= */}
      {isModalOpen && createPortal(
        <div className="import-calc-modal-backdrop">
          <div className="import-calc-modal-dialog">
            {/* Modal Header */}
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'rgba(255, 255, 255, 0.02)'
            }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Calculator size={22} className="text-accent" />
                  {editingShipment ? `Importsendung: ${referenceNumber}` : 'Neue Importsendung kalkulieren'}
                </h2>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Landed-Cost-Rechner für China-Importe • DOC LASER GmbH (Hilden)
                </span>
              </div>

              {/* Tabs */}
              <div style={{ display: 'flex', gap: '6px', background: 'rgba(255,255,255,0.05)', padding: '4px', borderRadius: '8px' }}>
                <button 
                  className={`btn ${activeTab === 'editor' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveTab('editor')}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                >
                  <Tag size={14} /> Stammdaten & Kosten
                </button>
                <button 
                  className={`btn ${activeTab === 'packages' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveTab('packages')}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                >
                  <Package size={14} /> Packstücke ({formPackages.length})
                </button>
                <button 
                  className={`btn ${activeTab === 'items' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveTab('items')}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                >
                  <Layers size={14} /> Positionen ({formItems.length})
                </button>
                <button 
                  className={`btn ${activeTab === 'comparison' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setActiveTab('comparison')}
                  style={{ padding: '6px 14px', fontSize: '12px', fontWeight: 700, background: activeTab === 'comparison' ? '#10b981' : undefined }}
                >
                  <BarChart2 size={14} /> A/B Vergleich
                </button>
              </div>

              <button 
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={22} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              {/* TAB 1: STAMMDATEN & KOSTENPARAMETER */}
              {activeTab === 'editor' && (
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px', color: 'var(--accent-primary)' }}>
                    1. Basisdaten & Verknüpfungen (Lieferant, Spedition, Kunde)
                  </h3>
                  <div className="grid-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '22px' }}>
                    <div className="form-group">
                      <label>Rechnungs- / Referenz-Nr. *</label>
                      <input 
                        type="text" 
                        className="form-control"
                        value={referenceNumber}
                        onChange={e => setReferenceNumber(e.target.value)}
                        placeholder="z.B. SHR-202605"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Sendungsdatum</label>
                      <input 
                        type="date" 
                        className="form-control"
                        value={shipmentDate}
                        onChange={e => setShipmentDate(e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label>Status</label>
                      <select 
                        className="form-control"
                        value={status}
                        onChange={e => setStatus(e.target.value)}
                      >
                        <option value="Anfrage">Anfrage</option>
                        <option value="Angebot">Angebot</option>
                        <option value="bestellt">Bestellt</option>
                        <option value="unterwegs">Unterwegs</option>
                        <option value="verzollt">Verzollt</option>
                        <option value="geliefert">Geliefert</option>
                      </select>
                    </div>

                    {/* LIEFERANT / HERSTELLER DROPDOWN */}
                    <div className="form-group">
                      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Lieferant / Hersteller *</span>
                        <span style={{ fontSize: '11px', color: 'var(--accent-primary)' }}>
                          {manufacturers.length} aus Logistik
                        </span>
                      </label>
                      <select 
                        className="form-control"
                        value={manufacturerId}
                        onChange={e => {
                          setManufacturerId(e.target.value);
                          setQuickProductId('');
                        }}
                      >
                        <option value="">— Bitte Lieferant wählen ({manufacturers.length} vorhanden) —</option>
                        {manufacturers.map(m => (
                          <option key={m.id} value={m.id}>
                            {m.name} {m.contact_person ? `(Kontakt: ${m.contact_person.trim()})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* SPEDITEUR DROPDOWN */}
                    <div className="form-group">
                      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Spediteur / Frachtführer</span>
                        <span style={{ fontSize: '11px', color: 'var(--accent-primary)' }}>
                          {availableCarriers.length} aus Logistik/ERP
                        </span>
                      </label>
                      {!isCustomCarrier ? (
                        <select 
                          className="form-control"
                          value={carrierName}
                          onChange={e => {
                            if (e.target.value === '__custom__') {
                              setIsCustomCarrier(true);
                              setCarrierName('');
                            } else {
                              setCarrierName(e.target.value);
                            }
                          }}
                        >
                          <option value="">— Spediteur wählen ({availableCarriers.length} verfügbar) —</option>
                          {availableCarriers.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                          <option value="__custom__">+ Neuer Spediteur (Freitext)...</option>
                        </select>
                      ) : (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input 
                            type="text" 
                            className="form-control"
                            value={carrierName}
                            onChange={e => setCarrierName(e.target.value)}
                            placeholder="Spediteur eingeben..."
                            autoFocus
                          />
                          <button 
                            type="button" 
                            className="btn btn-secondary" 
                            onClick={() => setIsCustomCarrier(false)}
                            style={{ padding: '6px 10px', fontSize: '11px' }}
                            title="Zurück zur Liste"
                          >
                            Liste
                          </button>
                        </div>
                      )}
                    </div>

                    {/* KUNDE DROPDOWN */}
                    <div className="form-group">
                      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Optional: Kunde</span>
                        <span style={{ fontSize: '11px', color: 'var(--accent-primary)' }}>
                          {customers.length} aus Kundenstamm
                        </span>
                      </label>
                      <select 
                        className="form-control"
                        value={customerId}
                        onChange={e => setCustomerId(e.target.value)}
                      >
                        <option value="">— Kein Kunde zugeordnet ({customers.length} verfügbar) —</option>
                        {customers.map(c => {
                          const contactName = (c.contact_person || [c.first_name, c.last_name].filter(Boolean).join(' ')).trim();
                          const companyOrContact = c.company_name ? `${c.company_name}${contactName ? ` (${contactName})` : ''}` : contactName || 'Kunde';
                          const cityPart = c.city ? ` [${c.city}]` : '';
                          const numPart = c.customer_number ? `${c.customer_number} - ` : '';
                          const typeBadge = c.type === 'active' ? '✓' : '(Lead)';
                          const label = `${typeBadge} ${numPart}${companyOrContact}${cityPart}`;
                          return (
                            <option key={c.id} value={c.id}>{label}</option>
                          );
                        })}
                      </select>
                    </div>

                    {/* VERKAUFSAUFTRAG / RECHNUNG DROPDOWN */}
                    <div className="form-group">
                      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Optional: Verkaufsauftrag</span>
                        <span style={{ fontSize: '11px', color: 'var(--accent-primary)' }}>
                          {salesOrders.length} Aufträge
                        </span>
                      </label>
                      <select 
                        className="form-control"
                        value={salesOrderId}
                        onChange={e => setSalesOrderId(e.target.value)}
                      >
                        <option value="">— Kein Auftrag verknüpft ({salesOrders.length} vorhanden) —</option>
                        {salesOrders.map(o => (
                          <option key={o.id} value={o.id}>
                            {o.invoice_number || `Auftrag #${o.id.slice(0, 8).toUpperCase()}`} ({new Date(o.order_date).toLocaleDateString('de-DE')}) — {o.customer?.company_name || o.customer?.contact_person || 'Kunde'} {o.totalAmount ? `(€ ${o.totalAmount.toFixed(2)})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Abgangsort / Verladehafen</label>
                      <input 
                        type="text" 
                        className="form-control"
                        value={portOfLoading}
                        onChange={e => setPortOfLoading(e.target.value)}
                        placeholder="z.B. Ningbo, Shanghai"
                      />
                    </div>

                    <div className="form-group">
                      <label>Transportart</label>
                      <select 
                        className="form-control"
                        value={transportMode}
                        onChange={e => setTransportMode(e.target.value)}
                      >
                        <option value="Bahn">Bahn (Trans-Eurasia / Seidenstraße)</option>
                        <option value="See">Seefracht (LCL / FCL)</option>
                        <option value="Luft">Luftfracht</option>
                      </select>
                    </div>
                  </div>

                  {/* 2. ERP-PRODUKTE & POSITIONEN DIREKTAUSWAHL */}
                  <div style={{
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(0, 184, 236, 0.25)',
                    borderRadius: '12px',
                    padding: '16px 20px',
                    marginBottom: '22px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <div>
                        <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent-primary)', margin: 0 }}>
                          2. ERP-Produkte zur Sendung hinzufügen ({products.length} Artikel im Stamm)
                        </h4>
                        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                          Wählen Sie Produkte aus dem ERP-Katalog aus, um Positionen für Zollwert & Landed Cost anzulegen.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setActiveTab('items')}
                        style={{ fontSize: '11px', padding: '5px 10px' }}
                      >
                        <Layers size={13} style={{ marginRight: '4px' }} /> Alle {formItems.length} Positionen im Detail
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 80px 120px auto', gap: '10px', alignItems: 'flex-end' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          Produkt auswählen {manufacturerId ? '(Lieferanten-Produkte oben)' : ''}
                        </label>
                        <select
                          className="form-control"
                          value={quickProductId}
                          onChange={e => handleQuickProductSelect(e.target.value)}
                        >
                          <option value="">— Bitte Produkt wählen ({products.length} verfügbar) —</option>
                          {manufacturerId && products.filter(p => p.manufacturer_id === manufacturerId || p.manufacturer?.id === manufacturerId).length > 0 && (
                            <optgroup label="★ Produkte des gewählten Lieferanten">
                              {products.filter(p => p.manufacturer_id === manufacturerId || p.manufacturer?.id === manufacturerId).map(p => (
                                <option key={p.id} value={p.id}>
                                  ★ [Art.-Nr. {p.sku}] {p.name} {p.cost > 0 ? `(EK: €${p.cost.toFixed(2)})` : ''}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Alle weiteren ERP-Produkte">
                            {products
                              .filter(p => !manufacturerId || (p.manufacturer_id !== manufacturerId && p.manufacturer?.id !== manufacturerId))
                              .map(p => (
                                <option key={p.id} value={p.id}>
                                  [Art.-Nr. {p.sku}] {p.name} {p.cost > 0 ? `(EK: €${p.cost.toFixed(2)})` : ''}
                                </option>
                              ))}
                          </optgroup>
                        </select>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Menge</label>
                        <input
                          type="number"
                          min="1"
                          className="form-control"
                          value={quickQty}
                          onChange={e => setQuickQty(Math.max(1, parseInt(e.target.value) || 1))}
                        />
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Preis ({currency})</label>
                        <input
                          type="number"
                          step="0.01"
                          className="form-control"
                          value={quickPrice}
                          onChange={e => setQuickPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                          placeholder="z.B. 1200"
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleAddQuickProduct}
                        disabled={!quickProductId}
                        style={{ height: '36px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                      >
                        <Plus size={14} /> Position hinzufügen
                      </button>
                    </div>

                    {/* Quick Positions Summary */}
                    {formItems.length > 0 && (
                      <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            Erfasste Positionen ({formItems.length}):
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--accent-primary)', fontWeight: 700 }}>
                            Warenwert Positionen: {formItems.reduce((sum, it) => sum + (it.quantity * it.unit_price), 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {formItems.map((it, idx) => (
                            <div
                              key={idx}
                              style={{
                                background: 'rgba(15, 23, 42, 0.6)',
                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                borderRadius: '8px',
                                padding: '6px 10px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontSize: '12px'
                              }}
                            >
                              <span style={{ fontWeight: 600 }}>{it.quantity}x</span>
                              <span style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {it.item_name}
                              </span>
                              <span style={{ color: 'var(--accent-primary)' }}>
                                ({it.unit_price} {currency})
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(idx)}
                                style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 2px' }}
                                title="Position entfernen"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px', color: 'var(--accent-primary)' }}>
                    2. Kauf- & Währungsparameter
                  </h3>
                  <div className="grid-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '22px' }}>
                    <div className="form-group">
                      <label>Gesamter Warenwert</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input 
                          type="number" 
                          step="0.01"
                          className="form-control"
                          value={goodsValue}
                          onChange={e => setGoodsValue(Number(e.target.value))}
                        />
                        <select 
                          className="form-control"
                          value={currency}
                          onChange={e => setCurrency(e.target.value)}
                          style={{ width: '80px' }}
                        >
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                        </select>
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Wechselkurs (1 EUR = X {currency})</label>
                      <input 
                        type="number" 
                        step="0.0001"
                        className="form-control"
                        value={exchangeRate}
                        onChange={e => setExchangeRate(Number(e.target.value))}
                        disabled={currency === 'EUR'}
                      />
                    </div>

                    <div className="form-group">
                      <label>Incoterm</label>
                      <select 
                        className="form-control"
                        value={incoterm}
                        onChange={e => setIncoterm(e.target.value)}
                      >
                        <option value="FOB">FOB (Frei an Bord Hafen China)</option>
                        <option value="EXW">EXW (Ab Werk China)</option>
                        <option value="CIF">CIF (Kosten, Versicherung, Fracht EU-Hafen)</option>
                        <option value="DAP">DAP (Geliefert benannter Ort)</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Laufzeit (Tage)</label>
                      <input 
                        type="number" 
                        className="form-control"
                        value={transitDays}
                        onChange={e => setTransitDays(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px', color: 'var(--accent-primary)' }}>
                    3. Fracht & Versicherung
                  </h3>
                  <div className="grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '22px' }}>
                    <div className="form-group">
                      <label>Kosten Vorlauf China bei EXW (€)</label>
                      <input 
                        type="number" 
                        step="0.01"
                        className="form-control"
                        value={preCarriageCost}
                        onChange={e => setPreCarriageCost(Number(e.target.value))}
                        disabled={incoterm !== 'EXW'}
                      />
                    </div>

                    <div className="form-group">
                      <label>Hauptlauf Fracht (€)</label>
                      <input 
                        type="number" 
                        step="0.01"
                        className="form-control"
                        value={mainCarriageCost}
                        onChange={e => setMainCarriageCost(Number(e.target.value))}
                        placeholder="z.B. 450"
                      />
                    </div>

                    <div className="form-group">
                      <label>Transportversicherung (% auf Warenwert/Fracht)</label>
                      <input 
                        type="number" 
                        step="0.05"
                        className="form-control"
                        value={insuranceRatePercent}
                        onChange={e => setInsuranceRatePercent(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px', color: 'var(--accent-primary)' }}>
                    4. Parameter der beiden Verzollungsvarianten
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '22px' }}>
                    {/* Box Variant A */}
                    <div className="inner-card" style={{ padding: '16px', background: 'rgba(0, 184, 236, 0.05)', border: '1px solid rgba(0, 184, 236, 0.25)' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent-primary)', marginBottom: '12px' }}>
                        Variante A: Verzollung NL (Verfahren 42 mit Fiskalvertretung)
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div>
                          <label>Zollabfertigung NL (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={customsClearanceFeeNl}
                            onChange={e => setCustomsClearanceFeeNl(Number(e.target.value))}
                          />
                        </div>
                        <div>
                          <label>Fiskalvertreter-Gebühr NL (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={fiscalRepFeeNl}
                            onChange={e => setFiscalRepFeeNl(Number(e.target.value))}
                          />
                        </div>
                        <div>
                          <label>Nachlauf Lkw Rotterdam/NL nach Hilden (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={onCarriageNlHilden}
                            onChange={e => setOnCarriageNlHilden(Number(e.target.value))}
                          />
                        </div>
                        <div>
                          <label>Sonstige Kosten NL (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={otherCostsNl}
                            onChange={e => setOtherCostsNl(Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Box Variant B */}
                    <div className="inner-card" style={{ padding: '16px', background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#10b981', marginBottom: '12px' }}>
                        Variante B: Verzollung Deutschland (mit EUSt)
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div>
                          <label>Zollabfertigung DE (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={customsClearanceFeeDe}
                            onChange={e => setCustomsClearanceFeeDe(Number(e.target.value))}
                          />
                        </div>
                        <div>
                          <label>Nachlauf Inlandsbeförderung bis Hilden (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={onCarriageDeHilden}
                            onChange={e => setOnCarriageDeHilden(Number(e.target.value))}
                          />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div>
                            <label>Zinssatz % p.a.</label>
                            <input 
                              type="number" step="0.1" className="form-control"
                              value={interestRatePa}
                              onChange={e => setInterestRatePa(Number(e.target.value))}
                            />
                          </div>
                          <div>
                            <label>Tage bis Vorsteuer</label>
                            <input 
                              type="number" className="form-control"
                              value={vatRefundDays}
                              onChange={e => setVatRefundDays(Number(e.target.value))}
                            />
                          </div>
                        </div>
                        <div>
                          <label>Sonstige Kosten DE (€)</label>
                          <input 
                            type="number" step="0.01" className="form-control"
                            value={otherCostsDe}
                            onChange={e => setOtherCostsDe(Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Documents & Notes */}
                  <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '14px', color: 'var(--accent-primary)' }}>
                    5. Dokumente & Notizen
                  </h3>
                  <div className="grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '14px' }}>
                    <div className="inner-card" style={{ padding: '12px', textAlign: 'center' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Rechnung (PDF / Excel)</span>
                      {invoiceFile ? (
                        <div style={{ fontSize: '11px', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <Check size={14} /> Hochgeladen
                          <button type="button" onClick={() => setInvoiceFile('')} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 0, marginLeft: '4px' }} title="Entfernen">
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <DropZone
                          variant="compact"
                          accept=".pdf,.xlsx,.xls,.png,.jpg,.jpeg"
                          onFilesSelected={files => uploadImportFile(files[0], 'invoice')}
                          label="Hier ablegen / wählen"
                          style={{ minHeight: '32px', padding: '4px 8px', fontSize: '11px' }}
                        />
                      )}
                    </div>

                    <div className="inner-card" style={{ padding: '12px', textAlign: 'center' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Packliste (Packing List)</span>
                      {packingListFile ? (
                        <div style={{ fontSize: '11px', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <Check size={14} /> Hochgeladen
                          <button type="button" onClick={() => setPackingListFile('')} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 0, marginLeft: '4px' }} title="Entfernen">
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <DropZone
                          variant="compact"
                          accept=".pdf,.xlsx,.xls,.png,.jpg,.jpeg"
                          onFilesSelected={files => uploadImportFile(files[0], 'packing')}
                          label="Hier ablegen / wählen"
                          style={{ minHeight: '32px', padding: '4px 8px', fontSize: '11px' }}
                        />
                      )}
                    </div>

                    <div className="inner-card" style={{ padding: '12px', textAlign: 'center' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Spediteursangebot</span>
                      {carrierOfferFile ? (
                        <div style={{ fontSize: '11px', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <Check size={14} /> Hochgeladen
                          <button type="button" onClick={() => setCarrierOfferFile('')} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 0, marginLeft: '4px' }} title="Entfernen">
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <DropZone
                          variant="compact"
                          accept=".pdf,.xlsx,.xls,.png,.jpg,.jpeg"
                          onFilesSelected={files => uploadImportFile(files[0], 'carrier')}
                          label="Hier ablegen / wählen"
                          style={{ minHeight: '32px', padding: '4px 8px', fontSize: '11px' }}
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label>Notizen zur Sendung</label>
                    <textarea 
                      className="form-control" 
                      rows={2}
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="Bemerkungen, Besonderheiten, Liefertermin..."
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: PACKSTÜCKE */}
              {activeTab === 'packages' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        Packstücke & Frachtvolumen
                      </h3>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Automatische Ermittlung von Kubikmetern (m³) und abrechnungsrelevantem Frachtgewicht ({transportMode === 'Luft' ? 'Luftfracht 1:6000' : 'Bahn/See LCL W/M 1 m³ = 1000 kg'}).
                      </p>
                    </div>
                    <button className="btn btn-secondary" onClick={handleAddPackage} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                      <Plus size={14} /> Weiteres Packstück
                    </button>
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginBottom: '16px' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '10px' }}>Paket #</th>
                        <th style={{ padding: '10px' }}>Länge (cm)</th>
                        <th style={{ padding: '10px' }}>Breite (cm)</th>
                        <th style={{ padding: '10px' }}>Höhe (cm)</th>
                        <th style={{ padding: '10px' }}>Bruttogewicht (kg)</th>
                        <th style={{ padding: '10px' }}>Volumen (m³)</th>
                        <th style={{ padding: '10px' }}>Frachtpflichtig (kg)</th>
                        <th style={{ padding: '10px', textAlign: 'right' }}>Aktion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveCalculation.pkgsWithMetrics.map((p, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '10px', fontWeight: 600 }}>#{p.package_number}</td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" className="form-control" style={{ width: '90px' }}
                              value={p.length_cm}
                              onChange={e => handleUpdatePackage(idx, 'length_cm', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" className="form-control" style={{ width: '90px' }}
                              value={p.width_cm}
                              onChange={e => handleUpdatePackage(idx, 'width_cm', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" className="form-control" style={{ width: '90px' }}
                              value={p.height_cm}
                              onChange={e => handleUpdatePackage(idx, 'height_cm', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" step="0.1" className="form-control" style={{ width: '100px' }}
                              value={p.gross_weight_kg}
                              onChange={e => handleUpdatePackage(idx, 'gross_weight_kg', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px', color: 'var(--accent-primary)', fontWeight: 600 }}>
                            {p.volume_cbm} m³
                          </td>
                          <td style={{ padding: '10px', color: '#10b981', fontWeight: 600 }}>
                            {p.chargeable_weight_kg} kg
                          </td>
                          <td style={{ padding: '10px', textAlign: 'right' }}>
                            <button 
                              className="btn btn-secondary"
                              onClick={() => handleRemovePackage(idx)}
                              style={{ padding: '4px 8px', color: '#ef4444' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Summary Box */}
                  <div className="inner-card" style={{
                    padding: '14px 18px',
                    display: 'flex',
                    justifyContent: 'space-around',
                    textAlign: 'center'
                  }}>
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Packstücke gesamt</div>
                      <div style={{ fontSize: '18px', fontWeight: 700 }}>{liveCalculation.pkgsWithMetrics.length}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Gesamtvolumen</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--accent-primary)' }}>{liveCalculation.total_volume_cbm.toFixed(4)} m³</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Gesamtbruttogewicht</div>
                      <div style={{ fontSize: '18px', fontWeight: 700 }}>{liveCalculation.total_gross_kg.toFixed(2)} kg</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Abrechnungsgewicht ({transportMode})</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: '#10b981' }}>{liveCalculation.total_chargeable_kg.toFixed(2)} kg</div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: POSITIONEN */}
              {activeTab === 'items' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        Artikelpositionen & Zollzuordnung
                      </h3>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Verknüpfen Sie die Positionen mit ERP-Artikeln, um später die kalkulierten Einstandspreise mit einem Klick zu übernehmen.
                      </p>
                    </div>
                    <button className="btn btn-secondary" onClick={handleAddItem} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                      <Plus size={14} /> Position hinzufügen
                    </button>
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginBottom: '16px' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '10px' }}>ERP-Artikel (Stammdaten)</th>
                        <th style={{ padding: '10px' }}>Bezeichnung / Modell</th>
                        <th style={{ padding: '10px' }}>Menge</th>
                        <th style={{ padding: '10px' }}>Einzelpreis ({currency})</th>
                        <th style={{ padding: '10px' }}>Gesamtwert</th>
                        <th style={{ padding: '10px' }}>HS-Code / Zolltarif</th>
                        <th style={{ padding: '10px' }}>Zollsatz %</th>
                        <th style={{ padding: '10px', textAlign: 'right' }}>Aktion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formItems.map((it, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '10px' }}>
                            <select 
                              className="form-control"
                              value={it.product_id || ''}
                              onChange={e => handleUpdateItem(idx, 'product_id', e.target.value)}
                              style={{ width: '230px', fontSize: '12px' }}
                            >
                              <option value="">— Kein ERP-Link / Freier Artikel —</option>
                              {manufacturerId && products.filter(p => p.manufacturer_id === manufacturerId || p.manufacturer?.id === manufacturerId).length > 0 && (
                                <optgroup label="★ Produkte des gewählten Lieferanten">
                                  {products.filter(p => p.manufacturer_id === manufacturerId || p.manufacturer?.id === manufacturerId).map(p => (
                                    <option key={p.id} value={p.id}>
                                      ★ [Art.-Nr. {p.sku}] {p.name} {p.cost > 0 ? `(EK: €${p.cost.toFixed(2)})` : ''}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              <optgroup label={`Alle ERP-Produkte (${products.length} Artikel)`}>
                                {products.map(p => (
                                  <option key={p.id} value={p.id}>
                                    [Art.-Nr. {p.sku}] {p.name} {p.cost > 0 ? `(EK: €${p.cost.toFixed(2)})` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="text" className="form-control"
                              value={it.item_name}
                              onChange={e => handleUpdateItem(idx, 'item_name', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" className="form-control" style={{ width: '70px' }}
                              value={it.quantity}
                              onChange={e => handleUpdateItem(idx, 'quantity', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" step="0.01" className="form-control" style={{ width: '100px' }}
                              value={it.unit_price}
                              onChange={e => handleUpdateItem(idx, 'unit_price', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px', fontWeight: 600 }}>
                            {(it.quantity * it.unit_price).toFixed(2)} {currency}
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="text" className="form-control" style={{ width: '120px' }}
                              value={it.hs_code || ''}
                              onChange={e => handleUpdateItem(idx, 'hs_code', e.target.value)}
                              placeholder="8543709990"
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input 
                              type="number" step="0.1" className="form-control" style={{ width: '80px' }}
                              value={it.duty_rate_percent}
                              onChange={e => handleUpdateItem(idx, 'duty_rate_percent', e.target.value)}
                            />
                          </td>
                          <td style={{ padding: '10px', textAlign: 'right' }}>
                            <button 
                              className="btn btn-secondary"
                              onClick={() => handleRemoveItem(idx)}
                              style={{ padding: '4px 8px', color: '#ef4444' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 4: A/B VERGLEICH & EMPFEHLUNG */}
              {activeTab === 'comparison' && (
                <div>
                  {/* Big Recommendation Banner */}
                  <div style={{
                    padding: '16px 20px',
                    borderRadius: '12px',
                    background: liveCalculation.cheaper === 'A' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(59, 130, 246, 0.12)',
                    border: `1px solid ${liveCalculation.cheaper === 'A' ? '#10b981' : '#3b82f6'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '24px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        background: liveCalculation.cheaper === 'A' ? '#10b981' : '#3b82f6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: '20px'
                      }}>
                        {liveCalculation.cheaper}
                      </div>
                      <div>
                        <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                          Empfehlung: {liveCalculation.cheaper === 'A' ? 'Variante A (NL, Verfahren 42 mit Fiskalvertretung)' : 'Variante B (Verzollung Deutschland)'}
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Spart <strong style={{ color: '#10b981' }}>{liveCalculation.savings.toFixed(2)} €</strong> gegenüber der Alternativvariante.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button 
                        className="btn btn-primary"
                        onClick={() => setSelectedVariant(liveCalculation.cheaper === 'EQUAL' ? 'A' : liveCalculation.cheaper)}
                        style={{
                          background: selectedVariant === liveCalculation.cheaper ? '#10b981' : undefined,
                          borderColor: selectedVariant === liveCalculation.cheaper ? '#10b981' : undefined
                        }}
                      >
                        <Check size={16} />
                        Variante {liveCalculation.cheaper} als Standard wählen
                      </button>
                    </div>
                  </div>

                  {/* 2-Column Comparison Layout */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
                    {/* Column Variante A */}
                    <div style={{
                      borderRadius: '12px',
                      border: `2px solid ${selectedVariant === 'A' ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      background: 'rgba(255,255,255,0.02)',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        padding: '14px 18px',
                        background: 'rgba(0, 184, 236, 0.1)',
                        borderBottom: '1px solid var(--border-color)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--accent-primary)', margin: 0 }}>
                          Variante A: Verzollung NL (Verf. 42)
                        </h4>
                        <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(0, 184, 236, 0.2)', color: 'var(--accent-primary)', fontWeight: 600 }}>
                          Liquiditätsschonend
                        </span>
                      </div>

                      <div style={{ padding: '18px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Warenwert (EUR):</span>
                            <span style={{ fontWeight: 600 }}>{liveCalculation.goods_value_eur.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Hauptlauf & Vorlauf:</span>
                            <span>{(Number(mainCarriageCost) + Number(preCarriageCost)).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Versicherung ({insuranceRatePercent}%):</span>
                            <span>{liveCalculation.ins_cost.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--border-color)', paddingTop: '6px' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Zollwert EU:</span>
                            <span style={{ fontWeight: 600 }}>{liveCalculation.zollwert_eur.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Zoll EU:</span>
                            <span>{liveCalculation.total_duty_eur.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Zollabfertigung NL:</span>
                            <span>{Number(customsClearanceFeeNl).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Fiskalvertreter NL:</span>
                            <span>{Number(fiscalRepFeeNl).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Nachlauf Lkw nach Hilden:</span>
                            <span>{Number(onCarriageNlHilden).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Sonstige Gebühren NL:</span>
                            <span>{Number(otherCostsNl).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981', fontWeight: 600, background: 'rgba(16, 185, 129, 0.08)', padding: '6px 8px', borderRadius: '4px' }}>
                            <span>EUSt in NL (Verfahren 42):</span>
                            <span>0,00 € (steuerfrei innergem.)</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '11px', paddingLeft: '8px' }}>
                            <span>Liquiditätsbelastung EUSt:</span>
                            <span>0,00 € (Null Cashflow)</span>
                          </div>

                          {/* Total A */}
                          <div style={{
                            marginTop: '12px',
                            paddingTop: '12px',
                            borderTop: '2px solid var(--border-color)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            <div>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Echte Landed Cost</div>
                              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                                € {liveCalculation.variant_a.total.toFixed(2)}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Aufschlag auf Warenwert</div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                                +{liveCalculation.variant_a.markup.toFixed(1)} %
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Column Variante B */}
                    <div style={{
                      borderRadius: '12px',
                      border: `2px solid ${selectedVariant === 'B' ? '#10b981' : 'var(--border-color)'}`,
                      background: 'rgba(255,255,255,0.02)',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        padding: '14px 18px',
                        background: 'rgba(16, 185, 129, 0.1)',
                        borderBottom: '1px solid var(--border-color)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#10b981', margin: 0 }}>
                          Variante B: Verzollung Deutschland
                        </h4>
                        <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.2)', color: '#10b981', fontWeight: 600 }}>
                          Direktverzollung DE
                        </span>
                      </div>

                      <div style={{ padding: '18px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Warenwert (EUR):</span>
                            <span style={{ fontWeight: 600 }}>{liveCalculation.goods_value_eur.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Hauptlauf & Vorlauf:</span>
                            <span>{(Number(mainCarriageCost) + Number(preCarriageCost)).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Versicherung ({insuranceRatePercent}%):</span>
                            <span>{liveCalculation.ins_cost.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--border-color)', paddingTop: '6px' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Zollwert EU:</span>
                            <span style={{ fontWeight: 600 }}>{liveCalculation.zollwert_eur.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Zoll DE:</span>
                            <span>{liveCalculation.total_duty_eur.toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Zollabfertigung DE:</span>
                            <span>{Number(customsClearanceFeeDe).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Fiskalvertreter:</span>
                            <span style={{ color: 'var(--text-secondary)' }}>— (entfällt)</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Nachlauf bis Hilden:</span>
                            <span>{Number(onCarriageDeHilden).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Sonstige Gebühren DE:</span>
                            <span>{Number(otherCostsDe).toFixed(2)} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#f59e0b', fontWeight: 600, background: 'rgba(245, 158, 11, 0.08)', padding: '6px 8px', borderRadius: '4px' }}>
                            <span>EUSt 19% (durchlaufend):</span>
                            <span>{liveCalculation.variant_b.eust_amount.toFixed(2)} € (abziehbar)</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#f59e0b', fontSize: '12px', paddingLeft: '8px' }}>
                            <span>Liquiditätskosten ({vatRefundDays} Tage à {interestRatePa}% p.a.):</span>
                            <span>{liveCalculation.variant_b.liquidity_cost.toFixed(2)} €</span>
                          </div>

                          {/* Total B */}
                          <div style={{
                            marginTop: '12px',
                            paddingTop: '12px',
                            borderTop: '2px solid var(--border-color)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            <div>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Echte Landed Cost</div>
                              <div style={{ fontSize: '20px', fontWeight: 700, color: '#10b981' }}>
                                € {liveCalculation.variant_b.total.toFixed(2)}
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Aufschlag auf Warenwert</div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                                +{liveCalculation.variant_b.markup.toFixed(1)} %
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Visual Cost Comparison Bar */}
                  <div className="inner-card" style={{ padding: '16px', marginBottom: '24px' }}>
                    <h4 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>Visueller Kostenvergleich</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                          <span>Variante A (NL Verf. 42)</span>
                          <strong>{liveCalculation.variant_a.total.toFixed(2)} €</strong>
                        </div>
                        <div style={{ height: '14px', background: 'rgba(255,255,255,0.05)', borderRadius: '7px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${Math.min(100, (liveCalculation.variant_a.total / Math.max(liveCalculation.variant_a.total, liveCalculation.variant_b.total)) * 100)}%`,
                            background: 'linear-gradient(90deg, #00b8ec, #38bdf8)',
                            borderRadius: '7px'
                          }} />
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                          <span>Variante B (DE Direkt)</span>
                          <strong>{liveCalculation.variant_b.total.toFixed(2)} €</strong>
                        </div>
                        <div style={{ height: '14px', background: 'rgba(255,255,255,0.05)', borderRadius: '7px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${Math.min(100, (liveCalculation.variant_b.total / Math.max(liveCalculation.variant_a.total, liveCalculation.variant_b.total)) * 100)}%`,
                            background: 'linear-gradient(90deg, #10b981, #34d399)',
                            borderRadius: '7px'
                          }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Calculated Cost Per Item Table */}
                  <h4 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '10px' }}>
                    Kalkulierter Einstandspreis pro Gerät
                  </h4>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginBottom: '20px' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                        <th style={{ padding: '8px 12px' }}>Artikel / Modell</th>
                        <th style={{ padding: '8px 12px' }}>Menge</th>
                        <th style={{ padding: '8px 12px' }}>Warenwert (EUR)</th>
                        <th style={{ padding: '8px 12px' }}>Einstandspreis Var A</th>
                        <th style={{ padding: '8px 12px' }}>Einstandspreis Var B</th>
                        <th style={{ padding: '8px 12px' }}>Gewählte Variante ({selectedVariant})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveCalculation.itemsFinal.map((it, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '8px 12px', fontWeight: 600 }}>{it.item_name}</td>
                          <td style={{ padding: '8px 12px' }}>{it.quantity} Stk.</td>
                          <td style={{ padding: '8px 12px' }}>{it.total_price_eur.toFixed(2)} €</td>
                          <td style={{ padding: '8px 12px', color: 'var(--accent-primary)', fontWeight: 600 }}>
                            {it.landed_unit_a.toFixed(2)} € / Stk.
                          </td>
                          <td style={{ padding: '8px 12px', color: '#10b981', fontWeight: 600 }}>
                            {it.landed_unit_b.toFixed(2)} € / Stk.
                          </td>
                          <td style={{ padding: '8px 12px', fontWeight: 700 }}>
                            {selectedVariant === 'B' ? it.landed_unit_b.toFixed(2) : it.landed_unit_a.toFixed(2)} € / Stk.
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Apply Cost Button */}
                  {editingShipment && (
                    <div className="inner-card" style={{
                      padding: '16px',
                      background: 'rgba(0, 184, 236, 0.08)',
                      border: '1px solid rgba(0, 184, 236, 0.25)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <div>
                        <strong style={{ fontSize: '13px', display: 'block', color: 'var(--text-primary)' }}>
                          Einstandspreise direkt in ERP-Artikelstamm übernehmen
                        </strong>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          Aktualisiert das Feld „Einkaufspreis / Cost“ der verknüpften Artikel mit den berechneten Landed Costs aus Variante {selectedVariant}.
                        </span>
                      </div>
                      <button 
                        className="btn btn-primary"
                        onClick={() => handleApplyCostToProducts(editingShipment.id, selectedVariant)}
                        style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                      >
                        <UploadCloud size={16} />
                        Als Einstandspreis übernehmen
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '14px 24px',
              borderTop: '1px solid var(--border-color)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'rgba(255,255,255,0.02)'
            }}>
              <div>
                {editingShipment && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <a 
                      href={`/api/import-shipments/${editingShipment.id}/pdf`}
                      download
                      className="btn btn-secondary"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                    >
                      <Download size={14} /> PDF-Bericht
                    </a>
                    <a 
                      href={`/api/import-shipments/${editingShipment.id}/csv`}
                      download
                      className="btn btn-secondary"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                    >
                      <FileSpreadsheet size={14} /> CSV-Export
                    </a>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                >
                  Abbrechen
                </button>
                <button 
                  className="btn btn-primary"
                  onClick={handleSaveShipment}
                >
                  {editingShipment ? 'Änderungen speichern' : 'Sendung anlegen'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
