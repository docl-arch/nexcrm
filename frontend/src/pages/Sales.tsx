import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import QRCode from 'qrcode';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Plus, Search, Tag, X, Trash2, ShoppingBag, Calendar, User, DollarSign, Printer, ArrowUp, ArrowDown, Edit, FileText, Truck, FileCode, Download, Calculator } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Product {
  id: string;
  name: string;
  price: number;
  sku: string;
  image_url?: string;
}

interface Customer {
  id: string;
  company_name?: string;
  contact_person: string;
  first_name?: string;
  last_name?: string;
  salutation?: string;
  street?: string;
  zip?: string;
  city?: string;
  address?: string;
  phone?: string;
  email?: string;
  country_code?: string;
  type: string;
}

interface SalesOrderItem {
  id: string;
  product_id: string;
  product: Product;
  quantity: number;
  unit_price: number;
  name_override?: string;
  serial_number?: string;
}

interface SalesOrder {
  id: string;
  customer_id: string;
  customer: Customer;
  order_date: string;
  status: string;
  totalAmount: number;
  invoice_number?: string;
  intro_text?: string;
  payment_terms?: string;
  footer_text?: string;
  delivery_date?: string;
  customer_name_override?: string;
  customer_address_override?: string;
  is_gross_prices?: boolean;
  payment_date?: string;
  payment_receipt_url?: string;
  payment_status?: string;
  items: SalesOrderItem[];
}

interface SelectedItemInput {
  product_id?: string;
  name_override?: string;
  quantity: number;
  unit_price: number;
  discount_percent?: number;
  serial_number?: string;
}

const Sales = () => {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const filterParam = searchParams.get('filter');

  // Modal State for Create & Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [orderStatus, setOrderStatus] = useState('pending');
  const [shippingCarrier, setShippingCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [orderItems, setOrderItems] = useState<SelectedItemInput[]>([]);

  // Payment Tracking States
  const [paymentDate, setPaymentDate] = useState('');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('offen');
  const [isUploading, setIsUploading] = useState(false);

  // New Invoice Mask States
  const [introText, setIntroText] = useState('Unsere Lieferungen/Leistungen stellen wir Ihnen wie folgt in Rechnung.');
  const [paymentTerms, setPaymentTerms] = useState('Zahlbar sofort, rein netto');
  const [footerText, setFooterText] = useState('Vielen Dank für die gute Zusammenarbeit.');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [customerNameOverride, setCustomerNameOverride] = useState('');
  const [customerAddressOverride, setCustomerAddressOverride] = useState('');
  const [isGrossPrices, setIsGrossPrices] = useState(false);
  const [leitwegId, setLeitwegId] = useState('');

  // Input states for adding products inside modal
  const [modalProductId, setModalProductId] = useState('');
  const [modalNameOverride, setModalNameOverride] = useState('');
  const [modalSerialNumber, setModalSerialNumber] = useState('');
  const [modalWarrantyPeriod, setModalWarrantyPeriod] = useState('');
  const [modalQuantity, setModalQuantity] = useState('1');
  const [modalPrice, setModalPrice] = useState('');
  const [modalDiscount, setModalDiscount] = useState('0');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [ordersRes, customersRes, productsRes] = await Promise.all([
        axios.get('/api/sales'),
        axios.get('/api/customers'),
        axios.get('/api/products')
      ]);
      setOrders(ordersRes.data);
      // Only active customers for sales orders
      setCustomers(customersRes.data.filter((c: Customer) => c.type === 'active'));
      setProducts(productsRes.data);
    } catch (error) {
      console.error('Error fetching sales data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProductChange = (prodId: string) => {
    setModalProductId(prodId);
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setModalPrice(prod.price.toString());
    } else {
      setModalPrice('');
    }
  };

  const addItemToOrder = () => {
    if ((!modalProductId && !modalNameOverride) || !modalQuantity || !modalPrice) {
      alert('Bitte geben Sie einen Artikelnamen (oder wählen Sie ein Produkt), Menge und Preis an.');
      return;
    }
    // Check if product already in items
    if (modalProductId && orderItems.some(item => item.product_id === modalProductId)) {
      alert('Dieses Produkt wurde bereits hinzugefügt. Bearbeiten Sie die Menge oder entfernen Sie es.');
      return;
    }

    setOrderItems([
      ...orderItems,
      {
        product_id: modalProductId || undefined,
        name_override: modalNameOverride || undefined,
        serial_number: modalSerialNumber || undefined,
        warranty_period: modalWarrantyPeriod || undefined,
        quantity: parseInt(modalQuantity),
        unit_price: parseFloat(modalPrice),
        discount_percent: parseFloat(modalDiscount) || 0
      }
    ]);
    // Reset inputs
    setModalProductId('');
    setModalNameOverride('');
    setModalSerialNumber('');
    setModalWarrantyPeriod('');
    setModalQuantity('1');
    setModalPrice('');
    setModalDiscount('0');
  };

  const removeItemFromOrder = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', 'payment_receipt');
    if (editingOrder) formData.append('entity_id', editingOrder.id);
    
    setIsUploading(true);
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = { 'Content-Type': 'multipart/form-data' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await axios.post('/api/uploads', formData, { headers });
      setPaymentReceiptUrl(res.data.file_path);
    } catch (error) {
      console.error('Error uploading receipt', error);
      alert('Fehler beim Hochladen des Belegs.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenEditModal = (order: SalesOrder) => {
    setEditingOrder(order);
    setSelectedCustomerId(order.customer_id);
    setOrderStatus(order.status);
    setShippingCarrier((order as any).shipping_carrier || '');
    setTrackingNumber((order as any).tracking_number || '');
    setOrderItems(
      order.items.map((it: any) => ({
        product_id: it.product_id || undefined,
        name_override: it.name_override || undefined,
        serial_number: it.serial_number || undefined,
        warranty_period: it.warranty_period || undefined,
        quantity: it.quantity,
        unit_price: it.unit_price,
        discount_percent: it.discount_percent || 0
      }))
    );
    setPaymentDate(order.payment_date ? new Date(order.payment_date).toISOString().split('T')[0] : '');
    setPaymentReceiptUrl(order.payment_receipt_url || '');
    setPaymentStatus(order.payment_status || 'offen');
    
    setIntroText(order.intro_text || 'Unsere Lieferungen/Leistungen stellen wir Ihnen wie folgt in Rechnung.');
    setPaymentTerms(order.payment_terms || 'Zahlbar sofort, rein netto');
    setFooterText(order.footer_text || 'Vielen Dank für die gute Zusammenarbeit.');
    setDeliveryDate(order.delivery_date ? new Date(order.delivery_date).toISOString().split('T')[0] : '');
    setOrderDate(order.order_date ? new Date(order.order_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setCustomerNameOverride(order.customer_name_override || '');
    setCustomerAddressOverride(order.customer_address_override || '');
    setIsGrossPrices(order.is_gross_prices || false);
    setLeitwegId((order as any).leitweg_id || '');

    setModalProductId('');
    setModalNameOverride('');
    setModalSerialNumber('');
    setModalWarrantyPeriod('');
    setModalQuantity('1');
    setModalPrice('');
    setModalDiscount('0');
    setIsModalOpen(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || orderItems.length === 0) {
      alert('Bitte wählen Sie einen Kunden und fügen Sie mindestens ein Produkt hinzu.');
      return;
    }

    try {
      let savedOrderId = editingOrder?.id;
      
      const payload = {
        customer_id: selectedCustomerId,
        status: orderStatus,
        shipping_carrier: shippingCarrier || null,
        tracking_number: trackingNumber || null,
        payment_date: paymentDate || null,
        payment_receipt_url: paymentReceiptUrl || null,
        payment_status: paymentStatus,
        intro_text: introText,
        payment_terms: paymentTerms,
        footer_text: footerText,
        delivery_date: deliveryDate || null,
        order_date: orderDate || null,
        customer_name_override: customerNameOverride || null,
        customer_address_override: customerAddressOverride || null,
        is_gross_prices: isGrossPrices,
        leitweg_id: leitwegId || null,
        items: orderItems
      };

      if (editingOrder) {
        await axios.put(`/api/sales/${editingOrder.id}`, payload);
      } else {
        const res = await axios.post('/api/sales', payload);
        savedOrderId = res.data.id;
      }
      
      if (orderStatus === 'invoice' && savedOrderId) {
        try {
          await axios.post(`/api/sales/${savedOrderId}/invoice`);
        } catch (err) {
          // Ignore if already generated
        }
      }

      setIsModalOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error saving sales order', error);
      alert('Fehler beim Speichern des Verkaufsauftrags.');
    }
  };

  const resetForm = () => {
    setSelectedCustomerId('');
    setOrderStatus('pending');
    setShippingCarrier('');
    setTrackingNumber('');
    setOrderItems([]);
    setModalProductId('');
    setModalNameOverride('');
    setModalSerialNumber('');
    setModalWarrantyPeriod('');
    setModalQuantity('1');
    setModalPrice('');
    setModalDiscount('0');
    setPaymentDate('');
    setPaymentReceiptUrl('');
    setPaymentStatus('offen');
    
    setIntroText('Unsere Lieferungen/Leistungen stellen wir Ihnen wie folgt in Rechnung.');
    setPaymentTerms('Zahlbar sofort, rein netto');
    setFooterText('Vielen Dank für die gute Zusammenarbeit.');
    setDeliveryDate('');
    setOrderDate(new Date().toISOString().split('T')[0]);
    setCustomerNameOverride('');
    setCustomerAddressOverride('');
    setIsGrossPrices(false);
    setLeitwegId('');

    setEditingOrder(null);
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await axios.put(`/api/sales/${id}`, {
        status: newStatus
      });
      
      if (newStatus === 'invoice') {
        try {
          await axios.post(`/api/sales/${id}/invoice`);
        } catch (err) {
          // Ignore if already generated
        }
      }
      
      fetchData();
    } catch (error) {
      console.error('Error updating order status', error);
      alert('Fehler beim Aktualisieren des Status.');
    }
  };

  const handleUpdateDelivery = async (id: string, field: string, value: string) => {
    try {
      await axios.put(`/api/sales/${id}`, {
        [field]: value
      });
    } catch (error) {
      console.error('Error updating delivery field', error);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm('Möchten Sie diesen Verkaufseintrag wirklich löschen? Die Produktbestände werden wieder erhöht.')) {
      return;
    }
    try {
      await axios.delete(`/api/sales/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting order', error);
      alert('Fehler beim Löschen des Auftrags.');
    }
  };

  const handleCreateInvoice = async (order: SalesOrder) => {
    if ((order as any).invoice_number) {
      alert('Diese Bestellung hat bereits eine Rechnung.');
      return;
    }
    if (!confirm('Möchten Sie jetzt eine Rechnungsnummer generieren?')) return;

    try {
      await axios.post(`/api/sales/${order.id}/invoice`);
      fetchData();
    } catch (error) {
      console.error('Error creating invoice', error);
      alert('Fehler beim Erstellen der Rechnung.');
    }
  };

  const handlePrint = async (order: SalesOrder) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    // Fetch letterhead data from backend API
    let settings: Record<string, string> = {};
    try {
      const { data } = await axios.get('/api/settings');
      settings = data;
    } catch (error) {
      console.error("Failed to fetch settings", error);
    }

    const companyName = settings.briefkopf_company || 'Doc Laser GmbH';
    const street = settings.briefkopf_street || 'Musterstraße 123';
    const city = settings.briefkopf_city || '10115 Berlin';
    const email = settings.briefkopf_email || 'info@nexcrm.de';
    const website = settings.briefkopf_website || 'www.nexcrm.de';
    const director = settings.briefkopf_director || 'Geschäftsführung';
    const register = settings.briefkopf_register || 'HRB 12345 B, Amtsgericht Berlin';
    const vatid = settings.briefkopf_vatid || 'DE123456789';
    const bank = settings.briefkopf_bank || 'Sparkasse Berlin';
    const iban = settings.briefkopf_iban || 'DE31 3004 0000 0106 7180 00';
    const bic = settings.briefkopf_bic || 'COBADEFFXXX';
    const logoUrl = settings.briefkopf_logo || '';

    const isQuote = order.status === 'quote';
    let docTitle = isQuote ? 'Angebot' : 'Rechnung';
    let docNumber = `${isQuote ? 'AN' : 'RE'}-${order.id.slice(0, 8).toUpperCase()}`;
    
    if ((order as any).invoice_number) {
      docNumber = (order as any).invoice_number;
    } else if (order.status === 'completed') {
      docTitle = 'Lieferschein';
      docNumber = `LS-${order.id.slice(0, 8).toUpperCase()}`;
    }
    
    // Calculate totals based on is_gross_prices
    const isGross = (order as any).is_gross_prices;
    
    let totalNet = 0;
    order.items.forEach((item: any) => {
      const discount = item.discount_percent || 0;
      totalNet += (item.unit_price * item.quantity * (1 - discount / 100));
    });

    // If prices are gross, the calculated sum is gross. We need to extract net and vat.
    let net = 0;
    let vatAmount = 0;
    let total = 0;

    if (isGross) {
      total = totalNet; // totalNet is actually totalGross here
      net = total / 1.19;
      vatAmount = total - net;
    } else {
      net = totalNet;
      vatAmount = net * 0.19;
      total = net + vatAmount;
    }

    let qrCodeHtml = '';
    if (docTitle === 'Rechnung') {
      const amountStr = total.toFixed(2);
      const customerRef = `KN-${order.customer_id.slice(0, 8).toUpperCase()}`;
      const purpose = `${docNumber} ${customerRef}`;
      const epcString = `BCD\n002\n1\nSCT\n${bic}\n${companyName}\n${iban}\nEUR${amountStr}\n\n\n${purpose}\n`;
      try {
        const qrDataUrl = await QRCode.toDataURL(epcString, { margin: 1, width: 150 });
        qrCodeHtml = `
          <div style="margin-top: 60px; page-break-inside: avoid; display: flex; align-items: center; gap: 20px; border: 1px solid #000; padding: 20px; max-width: 500px;">
            <img src="${qrDataUrl}" alt="GiroCode" style="width: 120px; height: 120px;" />
            <div>
              <strong style="color: #000; font-size: 14px; display: block; margin-bottom: 6px;">Bequem per GiroCode bezahlen</strong>
              <p style="margin: 0; font-size: 12px; color: #000; line-height: 1.5;">
                Öffnen Sie Ihre Banking-App, scannen Sie diesen Code und alle Zahlungsdaten werden automatisch und fehlerfrei übernommen.
              </p>
            </div>
          </div>
        `;
      } catch (e) {
        console.error("QR Code generation failed", e);
      }
    }

    const formatCurr = (num: number) => num.toLocaleString('de-DE', {minimumFractionDigits: 2});

    const itemsRows = order.items.map((item: any, index: number) => {
      const prodName = item.name_override || item.product?.name || 'Produkt';
      const discount = item.discount_percent || 0;
      const originalPrice = item.unit_price;
      const discountedPrice = originalPrice * (1 - discount / 100);
      const rowTotal = discountedPrice * item.quantity;
      
      return `
      <tr>
        <td class="center">${index + 1}</td>
        <td>
          <strong>${prodName}</strong>
          ${item.product?.sku ? `<div style="font-size: 11px; margin-top: 2px;">Art-Nr: ${item.product.sku}</div>` : ''}
          ${item.warranty_period ? `<div style="font-size: 11px; margin-top: 4px;"><strong>Garantie:</strong> ${item.warranty_period}</div>` : ''}
          ${item.product?.description ? `<div style="font-size: 11px; margin-top: 4px; white-space: pre-wrap;">${item.product.description}</div>` : ''}
          ${item.product?.scope_of_delivery ? `<div style="font-size: 11px; margin-top: 4px; white-space: pre-wrap;"><strong>Lieferumfang:</strong> ${item.product.scope_of_delivery}</div>` : ''}
          ${item.serial_number ? `<br/><span style="font-size: 12px; font-weight: normal;">Seriennummer: ${item.serial_number}</span>` : ''}
          ${discount > 0 ? `<br/><span style="font-size: 11px; font-style: italic;">Inkl. ${discount}% Rabatt (Orig: ${formatCurr(originalPrice)} €)</span>` : ''}
        </td>
        <td class="right">${item.quantity}</td>
        <td class="center">Stück</td>
        ${docTitle !== 'Lieferschein' ? `
        <td class="right">${formatCurr(discountedPrice)}</td>
        <td class="right">${formatCurr(rowTotal)}</td>
        ` : ''}
      </tr>
    `}).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${docTitle} ${docNumber}</title>
        <meta charset="utf-8" />
        <style>
          @page {
            size: A4;
            margin: 20mm 0;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            margin: 0;
            padding: 0;
            line-height: 1.4;
            background-color: #fff;
            font-size: 13px;
          }
          .page {
            width: 210mm;
            padding: 0 20mm;
            box-sizing: border-box;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 25mm;
          }
          .logo-container img {
            max-height: 30px;
            max-width: 200px;
            object-fit: contain;
          }
          .doc-header-right {
            text-align: right;
          }
          .doc-title {
            font-size: 24px;
            font-weight: normal;
            margin: 0 0 15px 0;
          }
          .meta-grid {
            display: grid;
            grid-template-columns: auto auto;
            gap: 4px 15px;
            font-size: 13px;
            text-align: right;
          }
          .meta-grid .label {
            text-align: right;
          }
          .meta-grid .value {
            text-align: right;
          }
          
          .address-area {
            display: flex;
            justify-content: space-between;
            margin-bottom: 20mm;
            padding-top: 10mm;
          }
          .recipient-block {
            width: 90mm;
            font-size: 13px;
          }
          .sender-line {
            font-size: 10px;
            text-decoration: underline;
            margin-bottom: 12px;
          }
          .sender-block {
            width: 60mm;
            font-size: 13px;
            text-align: right;
          }
          
          .intro-text {
            margin-bottom: 15mm;
            font-size: 13px;
          }
          
          .items-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10mm;
            font-size: 13px;
          }
          .items-table th, .items-table td {
            border: 1px solid #000;
            padding: 8px 10px;
          }
          .items-table th {
            font-weight: bold;
            background-color: #fff;
          }
          .items-table .center { text-align: center; }
          .items-table .right { text-align: right; }
          
          .footer-text {
            font-size: 13px;
            margin-bottom: 5px;
            page-break-inside: avoid;
          }
          
          .page-footer {
            margin-top: 40px;
            padding-top: 10px;
            border-top: 1px solid #ccc;
            display: flex;
            justify-content: space-between;
            font-size: 9px;
            color: #444;
            page-break-inside: avoid;
          }
          .page-footer > div {
            flex: 1;
            padding-right: 10px;
          }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="header">
            <div class="logo-container">
              ${logoUrl 
                ? `<img src="${logoUrl}" alt="Logo" />` 
                : `<div style="font-size: 24px; font-weight: 800; color: #00b4d8; letter-spacing: 2px;">DOCLASER</div>`
              }
            </div>
            <div class="doc-header-right">
              <div class="doc-title">${docTitle}</div>
              <div class="meta-grid">
                <div class="label">${docTitle === 'Angebot' ? 'Angebotsnr.:' : docTitle === 'Lieferschein' ? 'Lieferschein-Nr.:' : 'Rechnungsnr.:'}</div>
                <div class="value">${docNumber}</div>
                <div class="label">Kundennr.:</div>
                <div class="value">${order.customer?.customer_number || order.customer_id.substring(0,5).toUpperCase()}</div>
                <div class="label">Datum:</div>
                <div class="value">${order.order_date ? new Date(order.order_date).toLocaleDateString('de-DE') : new Date().toLocaleDateString('de-DE')}</div>
                ${docTitle === 'Rechnung' && (order as any).delivery_date ? `
                <div class="label">Lieferdatum:</div>
                <div class="value">${new Date((order as any).delivery_date).toLocaleDateString('de-DE')}</div>
                ` : ''}
              </div>
            </div>
          </div>
          
          <div class="address-area">
            <div class="recipient-block">
              <div class="sender-line">${companyName}, ${street}, ${city}</div>
              ${(order as any).customer_name_override ? `
                <div>${(order as any).customer_name_override}</div>
                ${(order as any).customer_address_override ? `<div style="white-space: pre-line;">${(order as any).customer_address_override}</div>` : ''}
              ` : `
                ${order.customer?.company_name ? `<div>${order.customer.company_name}</div>` : ''}
                <div>${order.customer?.first_name || ''} ${order.customer?.last_name || order.customer?.contact_person || ''}</div>
                ${order.customer?.street ? `<div>${order.customer.street}</div>` : ''}
                ${order.customer?.zip || order.customer?.city ? `<div>${order.customer.country_code ? `${order.customer.country_code}-` : ''}${order.customer.zip || ''} ${order.customer.city || ''}</div>` : ''}
                ${!order.customer?.street && order.customer?.address ? `<div style="white-space: pre-line;">${order.customer.address}</div>` : ''}
              `}
            </div>
            <div class="sender-block">
              <div>${companyName}</div>
              <div>${street}</div>
              <div>${city}</div>
              <div>Tel.: ${settings.briefkopf_phone || '015566812810'}</div>
              <div>${email}</div>
              <div>${website.replace(/^https?:\/\//, '')}</div>
            </div>
          </div>
          
          <div class="intro-text">
            ${(order as any).intro_text ? (order as any).intro_text : 
              docTitle === 'Rechnung' 
              ? 'Unsere Lieferungen/Leistungen stellen wir Ihnen wie folgt in Rechnung.' 
              : docTitle === 'Angebot' 
                ? 'Wir bieten Ihnen wie folgt an:' 
                : 'Folgende Positionen wurden beauftragt/geliefert:'}
          </div>
          
          <table class="items-table">
            <thead>
              <tr>
                <th class="center" style="width: 5%;">Pos.</th>
                <th style="text-align: left; width: 45%;">Bezeichnung</th>
                <th class="right" style="width: 10%;">Menge</th>
                <th class="center" style="width: 10%;">Einheit</th>
                ${docTitle !== 'Lieferschein' ? `
                <th class="right" style="width: 15%;">Einzel €</th>
                <th class="right" style="width: 15%;">Gesamt €</th>
                ` : ''}
              </tr>
            </thead>
            <tbody>
              ${itemsRows}
              ${docTitle !== 'Lieferschein' ? `
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left;">Zwischensumme (netto)</td>
                <td class="right" style="border-top: none; border-bottom: none;">${formatCurr(net)}</td>
              </tr>
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left;">Umsatzsteuer 19 %</td>
                <td class="right" style="border-top: none; border-bottom: none;">${formatCurr(vatAmount)}</td>
              </tr>
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left;"><strong>Gesamtbetrag</strong></td>
                <td class="right" style="border-top: none; border-bottom: 1px solid #000;"><strong>${formatCurr(total)}</strong></td>
              </tr>
              ` : ''}
            </tbody>
          </table>
          
          <div class="footer-text">
            ${order.status === 'paid' && (order as any).payment_date ? `<br/><br/><strong>Betrag dankend erhalten am ${new Date((order as any).payment_date).toLocaleDateString('de-DE')}</strong><br/><br/>` : '<br/><br/>'}
            ${(order as any).payment_terms ? (order as any).payment_terms + '<br/>' : docTitle === 'Rechnung' ? 'Zahlbar sofort, rein netto<br/>' : ''}
            ${(order as any).footer_text ? (order as any).footer_text : 'Vielen Dank für die gute Zusammenarbeit.'}
          </div>
          
          ${docTitle === 'Lieferschein' ? `
          <div style="margin-top: 35px; page-break-inside: avoid;">
            <div style="font-weight: bold; font-size: 13px; margin-bottom: 20px; border-bottom: 1px solid #000; padding-bottom: 4px;">Empfangsbestätigung / Annahmebestätigung</div>
            <div style="display: flex; justify-content: space-between; gap: 30px; margin-top: 35px;">
              <div style="flex: 1; border-top: 1px solid #000; padding-top: 5px;">
                <span style="font-size: 11px; color: #333;">Datum, Ort</span>
              </div>
              <div style="flex: 1.5; border-top: 1px solid #000; padding-top: 5px;">
                <span style="font-size: 11px; color: #333;">Unterschrift Empfänger / Firmenstempel</span>
              </div>
            </div>
            <p style="font-size: 10px; color: #555; margin-top: 8px; font-style: italic;">
              Die Ware wurde in einwandfreiem Zustand und Vollständigkeit übernommen.
            </p>
          </div>
          ` : ''}

          ${qrCodeHtml}
          
          <div class="page-footer">
            <div>
              <strong>${companyName}</strong><br/>
              ${street}<br/>
              ${city}
            </div>
            <div>
              <strong>Kontakt</strong><br/>
              Tel.: ${settings.briefkopf_phone || '015566812810'}<br/>
              ${email}<br/>
              ${website.replace(/^https?:\/\//, '')}
            </div>
            <div>
              <strong>Bankverbindung</strong><br/>
              ${bank}<br/>
              IBAN: ${iban}<br/>
              BIC: ${bic}
            </div>
            <div>
              <strong>Rechtliches</strong><br/>
              Geschäftsführer: ${director}<br/>
              ${register}<br/>
              USt-IdNr.: ${vatid}
            </div>
          </div>
        </div>
        
        <script>
          window.onload = function() {
            window.print();
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleDownloadXRechnung = async (order: SalesOrder) => {
    try {
      const response = await axios.get(`/api/sales/${order.id}/xrechnung`, {
        responseType: 'blob', // required to handle binary/file data correctly
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `xrechnung_${order.invoice_number || order.id}.xml`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error: any) {
      console.error("Failed to download XRechnung", error);
      let errorMsg = "Fehler beim Herunterladen der XRechnung.";
      if (error.response?.data instanceof Blob) {
        try {
          const text = await error.response.data.text();
          const json = JSON.parse(text);
          if (json.error) errorMsg = json.error;
        } catch (e) {
          // ignore
        }
      } else if (error.response?.data?.error) {
        errorMsg = error.response.data.error;
      }
      alert(errorMsg);
    }
  };

  const handlePrintDeliveryNote = async (order: SalesOrder) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    let settings: Record<string, string> = {};
    try {
      const { data } = await axios.get('/api/settings');
      settings = data;
    } catch (error) {
      console.error("Failed to fetch settings", error);
    }

    const companyName = settings.briefkopf_company || 'Doc Laser GmbH';
    const street = settings.briefkopf_street || 'Musterstraße 123';
    const city = settings.briefkopf_city || '10115 Berlin';
    const email = settings.briefkopf_email || 'info@nexcrm.de';
    const website = settings.briefkopf_website || 'www.nexcrm.de';
    const director = settings.briefkopf_director || 'Geschäftsführung';
    const register = settings.briefkopf_register || 'HRB 12345 B, Amtsgericht Berlin';
    const vatid = settings.briefkopf_vatid || 'DE123456789';
    const bank = settings.briefkopf_bank || 'Sparkasse Berlin';
    const iban = settings.briefkopf_iban || 'DE31 3004 0000 0106 7180 00';
    const bic = settings.briefkopf_bic || 'COBADEFFXXX';
    const logoUrl = settings.briefkopf_logo || '';

    const docTitle = 'Lieferschein';
    const docNumber = (order as any).invoice_number || `LS-${order.id.slice(0, 8).toUpperCase()}`;

    const itemsRows = order.items?.map(item => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px;">
          <strong style="color: #0f172a;">${item.name_override || item.product?.name || 'Produkt'}</strong>
          ${item.product?.sku ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">Art-Nr: ${item.product.sku}</div>` : ''}
          ${item.warranty_period ? `<div style="font-size: 11px; color: #64748b; margin-top: 4px;"><strong>Garantie:</strong> ${item.warranty_period}</div>` : ''}
          ${item.product?.description ? `<div style="font-size: 11px; color: #64748b; margin-top: 4px; white-space: pre-wrap;">${item.product.description}</div>` : ''}
          ${item.product?.scope_of_delivery ? `<div style="font-size: 11px; color: #64748b; margin-top: 4px; white-space: pre-wrap;"><strong>Lieferumfang:</strong> ${item.product.scope_of_delivery}</div>` : ''}
          ${item.serial_number ? `<br/><span style="font-size: 11px; color: #64748b;">Seriennummer: ${item.serial_number}</span>` : ''}
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 13px; font-weight: 600;">${item.quantity}</td>
      </tr>
    `).join('') || '';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Lieferschein ${docNumber}</title>
        <style>
          body { font-family: 'Inter', -apple-system, sans-serif; color: #334155; margin: 0; padding: 40px; }
          .header { display: flex; justify-content: space-between; margin-bottom: 60px; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
          .company-info { text-align: right; font-size: 12px; color: #64748b; line-height: 1.5; }
          .details-grid { display: flex; justify-content: space-between; margin-bottom: 50px; }
          .doc-meta { background: #f8fafc; padding: 20px; border-radius: 8px; min-width: 200px; }
          .doc-title { font-size: 24px; font-weight: 700; color: #0f172a; margin-bottom: 15px; text-transform: uppercase; letter-spacing: 1px; }
          .meta-table { width: 100%; font-size: 13px; }
          .meta-table td { padding: 4px 0; }
          .meta-table .label { color: #64748b; }
          .meta-table .value { font-weight: 600; text-align: right; color: #0f172a; }
          .items-table { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
          .items-table th { background: #f1f5f9; padding: 12px 10px; text-align: left; font-size: 12px; font-weight: 600; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #cbd5e1; }
          .items-table .center { text-align: center; }
          .signature-block { margin-top: 60px; font-size: 14px; color: #0f172a; }
          .signature-row { display: flex; justify-content: space-between; margin-bottom: 30px; }
          .signature-field { flex: 1; display: flex; align-items: flex-end; }
          .signature-label { margin-right: 15px; white-space: nowrap; }
          .signature-line { flex: 1; border-bottom: 1px solid #0f172a; margin-right: 30px; }
          .signature-line:last-child { margin-right: 0; }
          .footer { margin-top: 60px; border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8; line-height: 1.6; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            ${logoUrl ? `<img src="${logoUrl}" style="max-height: 54px; max-width: 180px; object-fit: contain;" alt="Logo" />` : `<div style="font-size: 24px; font-weight: 800;">${companyName}</div>`}
          </div>
          <div class="company-info">
            <strong>${companyName}</strong><br/>
            ${street}<br/>
            ${city}<br/>
            ${email} | ${website}
          </div>
        </div>

        <div class="details-grid">
          <div class="bill-to">
            <h3>Lieferadresse</h3>
            ${order.customer?.company_name ? `<div style="font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 2px;">${order.customer.company_name}</div>` : ''}
            <div style="font-size: 14px; font-weight: ${order.customer?.company_name ? 500 : 700}; color: #0f172a;">
              ${order.customer?.first_name || ''} ${order.customer?.last_name || order.customer?.contact_person || ''}
            </div>
            <div style="margin-top: 6px; font-size: 13px; color: #334155; line-height: 1.5;">
              ${order.customer?.street ? `<div>${order.customer.street}</div>` : ''}
              ${order.customer?.zip || order.customer?.city ? `<div style="font-weight: 600; color: #0f172a;">${order.customer.country_code ? `${order.customer.country_code}-` : ''}${order.customer.zip || ''} ${order.customer.city || ''}</div>` : ''}
              ${!order.customer?.street && order.customer?.address ? `<div style="white-space: pre-line;">${order.customer.address}</div>` : ''}
            </div>
          </div>
          <div class="doc-meta">
            <div class="doc-title">${docTitle}</div>
            <table class="meta-table">
              <tr>
                <td class="label">Dokumenten-Nr.:</td>
                <td class="value">${docNumber}</td>
              </tr>
              <tr>
                <td class="label">Datum:</td>
                <td class="value">${new Date().toLocaleDateString('de-DE')}</td>
              </tr>
              ${(order as any).shipping_carrier ? `
              <tr>
                <td class="label">Spedition:</td>
                <td class="value">${(order as any).shipping_carrier}</td>
              </tr>
              ` : ''}
              ${(order as any).tracking_number ? `
              <tr>
                <td class="label">Sendungs-Nr.:</td>
                <td class="value">${(order as any).tracking_number}</td>
              </tr>
              ` : ''}
            </table>
          </div>
        </div>

        <table class="items-table">
          <thead>
            <tr>
              <th>Produktbezeichnung</th>
              <th class="center">Menge</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <div class="signature-block">
          <div class="signature-row">
            <div class="signature-field">
              <span class="signature-label">Ware ausgeliefert am:</span>
              <div class="signature-line"></div>
            </div>
            <div class="signature-field">
              <span class="signature-label">Unterschrift:</span>
              <div class="signature-line"></div>
            </div>
          </div>
          <div class="signature-row">
            <div class="signature-field">
              <span class="signature-label">Ware erhalten am:</span>
              <div class="signature-line"></div>
            </div>
            <div class="signature-field">
              <span class="signature-label">Unterschrift:</span>
              <div class="signature-line"></div>
            </div>
          </div>
        </div>

        <div class="footer">
          <strong>${companyName}</strong> · ${street} · ${city}<br/>
          Geschäftsführung: ${director} · Registergericht: ${register} · USt-IdNr.: ${vatid}
        </div>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `;
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const calculateTotalOrderValue = () => {
    return orderItems.reduce((sum, item) => {
      const discount = item.discount_percent || 0;
      return sum + (item.unit_price * item.quantity * (1 - discount / 100));
    }, 0);
  };

  const handleExportExcel = () => {
    const csvRows = [];
    // CSV Header (semicolon delimited for Excel in German locale)
    csvRows.push(['Rechnungs-Nr', 'Datum', 'Kunde', 'Status', 'Gesamtsumme (Brutto)', 'Gesamtsumme (Netto)', 'Zahlungsstatus']);

    filteredOrders.forEach(order => {
      const isGross = (order as any).is_gross_prices;
      
      let totalNet = 0;
      order.items.forEach((item: any) => {
        const discount = item.discount_percent || 0;
        totalNet += (item.unit_price * item.quantity * (1 - discount / 100));
      });

      let net = 0;
      let total = 0;
      if (isGross) {
        total = totalNet; 
        net = total / 1.19;
      } else {
        net = totalNet;
        total = net * 1.19;
      }

      const invNo = (order as any).invoice_number || `LS-${order.id.slice(0, 8).toUpperCase()}`;
      const date = new Date(order.order_date).toLocaleDateString('de-DE');
      const custName = order.customer?.company_name || order.customer?.contact_person || 'Unbekannt';
      
      const statusMap: any = {
        pending: 'Ausstehend',
        completed: 'Lieferschein',
        storniert: 'Storniert',
        quote: 'Angebot',
        invoice: 'Rechnung (Offen)',
        paid: 'Bezahlt'
      };

      csvRows.push([
        invNo,
        date,
        `"${custName.replace(/"/g, '""')}"`, // escape quotes for CSV
        statusMap[order.status] || order.status,
        total.toFixed(2).replace('.', ','),
        net.toFixed(2).replace('.', ','),
        order.payment_status === 'beglichen' ? 'Beglichen' : 'Offen'
      ]);
    });

    const csvString = csvRows.map(row => row.join(';')).join('\n');
    // Add BOM so Excel opens it automatically as UTF-8
    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Umsaetze_Export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper for sorting UI
  const { items: sortedOrders, requestSort, sortConfig } = useTableSort<SalesOrder>(orders);

  const getSortIcon = (name: keyof SalesOrder) => {
    if (sortConfig.key !== name) return null;
    return sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />;
  };

  const filteredOrders = (sortedOrders || orders || []).filter(order => {
    if (!order) return false;
    
    // Menu filtering based on status
    if (filterParam === 'invoices') {
      if (order.status !== 'invoice' && order.status !== 'paid') return false;
    } else if (filterParam === 'delivery') {
      if (order.status !== 'completed') return false;
    } else {
      // default 'sales' view: hide delivery notes
      if (order.status === 'completed') return false;
    }

    const custName = order.customer?.company_name || order.customer?.contact_person || '';
    const search = searchQuery || '';
    return custName.toLowerCase().includes(search.toLowerCase()) || 
           (order.id && order.id.toLowerCase().includes(search.toLowerCase()));
  });

  // Calculate Metrics
  const totalRevenue = orders.reduce((sum, o) => o.status !== 'storniert' ? sum + o.totalAmount : sum, 0);
  const pendingOrdersCount = orders.filter(o => o.status === 'pending' || o.status === 'quote').length;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            {filterParam === 'invoices' ? (
              <><FileText className="text-accent" size={28} /> Rechnungen</>
            ) : (
              <><ShoppingBag className="text-accent" size={28} /> Verkäufe & Aufträge</>
            )}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Verwalten Sie alle Kundenbestellungen, Rechnungen und Verkaufsaufträge.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button 
            className="btn btn-secondary" 
            onClick={() => navigate('/financing')} 
            style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', color: 'var(--accent-primary)' }}
          >
            <Calculator size={18} />
            Finanzierungsrechner
          </button>
          <button className="btn btn-secondary" onClick={handleExportExcel} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
            <Download size={18} />
            Excel Export (Umsätze)
          </button>
          <button className="btn btn-primary" onClick={handleOpenCreateModal} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={18} />
            Neuen Auftrag anlegen
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Gesamteinnahmen (Netto)</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--accent-primary)' }}>
            €{(totalRevenue / 1.19).toFixed(2)}
          </div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Gesamteinnahmen (Brutto)</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--success)' }}>
            €{totalRevenue.toFixed(2)}
          </div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Offene Aufträge</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--warning)' }}>
            {pendingOrdersCount}
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="card" style={{ padding: '16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: '320px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text" 
            className="form-control" 
            placeholder="Nach Kunde oder Auftrags-ID suchen..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '36px' }}
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(255, 255, 255, 0.02)', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('id')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {filterParam === 'invoices' ? 'Rechnungs-Nr.' : filterParam === 'delivery' ? 'Lieferschein-Nr.' : 'ID / Rechnungs-Nr.'} {getSortIcon('id')}
                  </div>
                </th>
                <th style={{ padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('customer.company_name' as any)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Kunde {getSortIcon('customer.company_name' as any)}
                  </div>
                </th>
                <th style={{ padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('order_date')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Datum {getSortIcon('order_date')}
                  </div>
                </th>
                {filterParam === 'delivery' ? (
                  <>
                    <th style={{ padding: '14px 16px', textAlign: 'left' }}>Spedition</th>
                    <th style={{ padding: '14px 16px', textAlign: 'left' }}>Sendungsnummer</th>
                    <th style={{ padding: '14px 16px', textAlign: 'center' }}>Sendungsstatus</th>
                  </>
                ) : (
                  <>
                    <th style={{ padding: '14px 16px', textAlign: 'left' }}>Produkte</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('totalAmount')}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end' }}>
                        Gesamt (Brutto) {getSortIcon('totalAmount')}
                      </div>
                    </th>
                    {filterParam === 'invoices' && (
                      <th style={{ padding: '14px 16px', textAlign: 'center' }}>Zahlungsstatus</th>
                    )}
                    <th style={{ padding: '14px 16px', textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('status')}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                        Status {getSortIcon('status')}
                      </div>
                    </th>
                  </>
                )}
                <th style={{ padding: '14px 16px', textAlign: 'center' }}>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Lade Aufträge...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Keine Verkaufsaufträge gefunden.
                  </td>
                </tr>
              ) : (
                filteredOrders.map(order => (
                  <tr key={order.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <td style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                      {filterParam === 'delivery' 
                        ? `LS-${order.id.slice(0, 8).toUpperCase()}` 
                        : (order as any).invoice_number ? (order as any).invoice_number : `#${order.id.slice(0, 8).toUpperCase()}`
                      }
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 500 }}>
                        {order.customer?.company_name || order.customer?.contact_person || 'Unbekannt'}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {order.customer?.contact_person}
                      </div>
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: '13px' }}>
                      {new Date(order.order_date).toLocaleDateString('de-DE')}
                    </td>
                    {filterParam === 'delivery' ? (
                      <>
                        <td style={{ padding: '14px 16px' }}>
                          <select 
                            value={(order as any).shipping_carrier || ''} 
                            onChange={(e) => handleUpdateDelivery(order.id, 'shipping_carrier', e.target.value)}
                            onBlur={() => fetchData()}
                            style={{ width: '100%', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border-color)', borderRadius: '4px', color: 'var(--text-primary)', padding: '6px 8px', fontSize: '12px' }}
                          >
                            <option value="">-- Spedition --</option>
                            {['DHL', 'Hermes', 'DPD', 'UPS', 'GLS', 'FedEx', 'TNT', 'Spedition Dachser', 'Spedition Schenker', 'Eigene Lieferung'].map(opt => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <input 
                            type="text" 
                            value={(order as any).tracking_number || ''} 
                            placeholder="Sendungsnummer"
                            onChange={(e) => handleUpdateDelivery(order.id, 'tracking_number', e.target.value)}
                            onBlur={() => fetchData()}
                            style={{ width: '100%', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border-color)', borderRadius: '4px', color: 'var(--text-primary)', padding: '6px 8px', fontSize: '12px' }}
                          />
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                          <select 
                            value={(order as any).delivery_status || 'Vorbereitet'}
                            onChange={(e) => { handleUpdateDelivery(order.id, 'delivery_status', e.target.value); fetchData(); }}
                            style={{ 
                              background: (order as any).delivery_status === 'zugestellt' ? 'rgba(16, 185, 129, 0.15)' :
                                          (order as any).delivery_status === 'Versand' ? 'rgba(56, 189, 248, 0.15)' :
                                          (order as any).delivery_status === 'Zahlung offen' ? 'rgba(245, 158, 11, 0.15)' :
                                          'rgba(255, 255, 255, 0.08)',
                              border: '1px solid var(--border-color)', 
                              borderRadius: '20px', 
                              color: (order as any).delivery_status === 'zugestellt' ? 'var(--success)' :
                                     (order as any).delivery_status === 'Versand' ? '#38bdf8' :
                                     (order as any).delivery_status === 'Zahlung offen' ? 'var(--warning)' :
                                     'var(--text-primary)',
                              padding: '4px 12px', 
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              outline: 'none'
                            }}
                          >
                            <option value="Vorbereitet">Vorbereitet</option>
                            <option value="Zahlung offen">Zahlung offen</option>
                            <option value="Versand">Versand</option>
                            <option value="zugestellt">Zugestellt</option>
                          </select>
                        </td>
                      </>
                    ) : (
                      <>
                        <td style={{ padding: '14px 16px', fontSize: '13px' }}>
                          {order.items?.map(it => `${it.product?.name || 'Produkt'} (${it.quantity}x)`).join(', ')}
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 600 }}>
                          €{order.totalAmount.toFixed(2)}
                        </td>
                        {filterParam === 'invoices' && (
                          <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                            <span 
                              className="badge" 
                              style={{ 
                                background: ((order as any).payment_status === 'beglichen' || order.status === 'paid') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                color: ((order as any).payment_status === 'beglichen' || order.status === 'paid') ? 'var(--success)' : 'var(--warning)',
                                fontSize: '11px',
                                padding: '4px 8px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              {((order as any).payment_status === 'beglichen' || order.status === 'paid') ? 'Abgeschlossen' : 'Offen'}
                            </span>
                          </td>
                        )}
                        <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                          <select 
                            value={order.status}
                            onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                            style={{ 
                              background: order.status === 'paid' ? 'rgba(16, 185, 129, 0.15)' :
                                          order.status === 'completed' ? 'rgba(16, 185, 129, 0.2)' :
                                          order.status === 'pending' ? 'rgba(245, 158, 11, 0.15)' :
                                          order.status === 'invoice' ? 'rgba(56, 189, 248, 0.15)' :
                                          order.status === 'storniert' ? 'rgba(239, 68, 68, 0.15)' :
                                          order.status === 'quote' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.5)',
                              border: '1px solid var(--border-color)', 
                              borderRadius: '20px', 
                              color: order.status === 'paid' ? 'var(--success)' :
                                     order.status === 'completed' ? 'var(--success)' :
                                     order.status === 'pending' ? 'var(--warning)' :
                                     order.status === 'invoice' ? '#38bdf8' :
                                     order.status === 'storniert' ? 'var(--danger)' :
                                     order.status === 'quote' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              padding: '4px 12px', 
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              outline: 'none'
                            }}
                          >
                            <option value="quote">Angebot</option>
                            <option value="pending">In Bearbeitung</option>
                            <option value="invoice">Rechnung</option>
                            <option value="paid">Bezahlt</option>
                            <option value="completed">Lieferschein</option>
                            <option value="storniert">Storniert</option>
                          </select>
                        </td>
                      </>
                    )}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center' }}>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', opacity: 0.8 }}
                          onClick={() => handleOpenEditModal(order)}
                          title="Auftrag bearbeiten"
                        >
                          <Edit size={16} />
                        </button>
                        {!(order as any).invoice_number && order.status !== 'completed' && (
                          <button 
                            style={{ background: 'none', border: 'none', color: 'var(--success)', cursor: 'pointer', opacity: 0.8 }}
                            onClick={() => handleCreateInvoice(order)}
                            title="Erstelle Rechnung"
                          >
                            <FileText size={16} />
                          </button>
                        )}
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', opacity: 0.8 }}
                          onClick={() => handlePrint(order)}
                          title={(order as any).invoice_number ? "Rechnung drucken" : "Angebot/Auftrag drucken"}
                        >
                          <Printer size={16} />
                        </button>
                        {(order.status === 'invoice' || order.status === 'paid') && (
                          <button 
                            className="btn-icon"
                            style={{ color: '#F7931A', background: 'rgba(247, 147, 26, 0.1)' }}
                            onClick={() => handleDownloadXRechnung(order)}
                            title="XRechnung (XML) herunterladen"
                          >
                            <FileCode size={16} />
                          </button>
                        )}
                        <button 
                          style={{ background: 'none', border: 'none', color: '#10b981', cursor: 'pointer', opacity: 0.8 }}
                          onClick={() => handlePrintDeliveryNote(order)}
                          title="Lieferschein drucken"
                        >
                          <Truck size={16} />
                        </button>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.8 }}
                          onClick={() => handleDeleteOrder(order.id)}
                          title="Auftrag stornieren/löschen"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '60px', paddingBottom: '60px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '600px', position: 'relative' }}>
            <button 
              onClick={() => setIsModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px' }}>
              {editingOrder ? `Verkaufseintrag bearbeiten (#${editingOrder.id.slice(0, 8).toUpperCase()})` : 'Neuen Kundenauftrag anlegen'}
            </h2>

            <form onSubmit={handleSaveOrder}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ margin: 0, fontSize: '16px' }}>Allgemeine Daten</h3>
                <div style={{ display: 'flex', background: 'rgba(255,255,255,0.1)', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                  <button 
                    type="button"
                    onClick={() => setIsGrossPrices(true)}
                    style={{ padding: '6px 12px', border: 'none', background: isGrossPrices ? 'var(--accent-primary)' : 'transparent', color: isGrossPrices ? '#fff' : 'var(--text-secondary)', cursor: 'pointer', fontSize: '12px', fontWeight: 500 }}
                  >
                    Brutto
                  </button>
                  <button 
                    type="button"
                    onClick={() => setIsGrossPrices(false)}
                    style={{ padding: '6px 12px', border: 'none', background: !isGrossPrices ? 'var(--accent-primary)' : 'transparent', color: !isGrossPrices ? '#fff' : 'var(--text-secondary)', cursor: 'pointer', fontSize: '12px', fontWeight: 500 }}
                  >
                    Netto
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Kunde (Aktiv)</label>
                  <select 
                    className="form-control" 
                    value={selectedCustomerId} 
                    onChange={e => setSelectedCustomerId(e.target.value)}
                    required
                  >
                    <option value="">-- Kunden wählen --</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.company_name ? `${c.company_name} (${c.contact_person})` : c.contact_person}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Status</label>
                  <select 
                    className="form-control" 
                    value={orderStatus} 
                    onChange={e => {
                      const val = e.target.value;
                      setOrderStatus(val);
                      if (val === 'paid') {
                        setPaymentStatus('beglichen');
                        if (!paymentDate) {
                          setPaymentDate(new Date().toISOString().split('T')[0]);
                        }
                      }
                    }}
                    required
                  >
                    <option value="quote">Angebot</option>
                    <option value="pending">In Bearbeitung</option>
                    <option value="invoice">Rechnung</option>
                    <option value="paid">Bezahlt</option>
                    <option value="completed">Lieferschein</option>
                    <option value="storniert">Storniert</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Rechnungs/Auftragsdatum</label>
                  <input type="date" className="form-control" value={orderDate} onChange={e => setOrderDate(e.target.value)} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Lieferdatum</label>
                  <input type="date" className="form-control" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} />
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px', marginBottom: '24px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '13px' }}>Abweichende Kundenadresse (Optional)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <input type="text" className="form-control" placeholder="Name / Firma (überschreibt Stammdaten)" value={customerNameOverride} onChange={e => setCustomerNameOverride(e.target.value)} />
                  <input type="text" className="form-control" placeholder="Straße, PLZ, Ort (überschreibt Stammdaten)" value={customerAddressOverride} onChange={e => setCustomerAddressOverride(e.target.value)} />
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px', marginBottom: '24px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '13px' }}>E-Rechnung Pflichtangaben (XRechnung)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                  <input type="text" className="form-control" placeholder="Leitweg-ID / Bestellreferenz des Bundes (überschreibt Stammdaten)" value={leitwegId} onChange={e => setLeitwegId(e.target.value)} />
                </div>
              </div>

              <div className="form-group">
                <label>Einleitungstext</label>
                <textarea className="form-control" rows={2} value={introText} onChange={e => setIntroText(e.target.value)} />
              </div>



              {orderStatus === 'completed' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Spedition</label>
                    <select 
                      className="form-control" 
                      value={shippingCarrier} 
                      onChange={e => setShippingCarrier(e.target.value)}
                    >
                      <option value="">-- Spedition wählen --</option>
                      {['DHL', 'Hermes', 'DPD', 'UPS', 'GLS', 'FedEx', 'TNT', 'Spedition Dachser', 'Spedition Schenker', 'Eigene Lieferung'].map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Sendungsnummer</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="z.B. JJD14999..."
                      value={trackingNumber} 
                      onChange={e => setTrackingNumber(e.target.value)} 
                    />
                  </div>
                </div>
              )}

              {(orderStatus === 'invoice' || orderStatus === 'paid') && (
                <div style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '12px', padding: '16px', marginBottom: '24px' }}>
                  <h4 style={{ margin: '0 0 16px 0', color: 'var(--text-primary)', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <DollarSign size={16} color="var(--success)" /> Zahlungseingang
                  </h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Zahlungsstatus</label>
                      <select 
                        className="form-control" 
                        value={paymentStatus} 
                        onChange={e => setPaymentStatus(e.target.value)}
                      >
                        <option value="offen">Offen</option>
                        <option value="beglichen">Beglichen</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Zahlungsdatum</label>
                      <input 
                        type="date" 
                        className="form-control" 
                        value={paymentDate} 
                        onChange={e => setPaymentDate(e.target.value)} 
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Zahlungsbeleg (PDF/Bild)</label>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <input 
                        type="file" 
                        className="form-control" 
                        onChange={handleFileUpload}
                        disabled={isUploading}
                        style={{ flex: 1, padding: '8px' }}
                      />
                      {isUploading && <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Lädt...</span>}
                      {paymentReceiptUrl && !isUploading && (
                        <a 
                          href={paymentReceiptUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          style={{
                            padding: '8px 12px', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent-primary)',
                            borderRadius: '8px', textDecoration: 'none', fontSize: '13px', fontWeight: 500,
                            display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap'
                          }}
                        >
                          <FileText size={14} /> Beleg ansehen
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Products Subform */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', marginBottom: '24px' }}>
                <h4 style={{ marginBottom: '12px', color: 'var(--text-primary)', fontSize: '14px' }}>Positionen</h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Produkt (Optional)</label>
                    <select 
                      className="form-control" 
                      value={modalProductId} 
                      onChange={e => handleProductChange(e.target.value)}
                    >
                      <option value="">-- Frei wählbar / Kein Produkt --</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku})</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Bezeichnung des Artikels (Freitext)</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={modalNameOverride} 
                      onChange={e => setModalNameOverride(e.target.value)} 
                      placeholder="z.B. Beratungsleistung"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Seriennummer (Optional)</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={modalSerialNumber} 
                      onChange={e => setModalSerialNumber(e.target.value)} 
                      placeholder="z.B. SN-12345"
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Laufzeit der Garantie (Optional)</label>
                    <select 
                      className="form-control" 
                      value={modalWarrantyPeriod} 
                      onChange={e => setModalWarrantyPeriod(e.target.value)}
                    >
                      <option value="">-- Ohne / Nicht spezifiziert --</option>
                      <option value="12 Monate">12 Monate</option>
                      <option value="24 Monate">24 Monate</option>
                      <option value="36 Monate">36 Monate</option>
                      <option value="60 Monate">60 Monate</option>
                      <option value="10 Jahre">10 Jahre</option>
                      <option value="Lebenslang">Lebenslang</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Menge</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      value={modalQuantity} 
                      onChange={e => setModalQuantity(e.target.value)} 
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Einzelpreis (€, {isGrossPrices ? 'Brutto' : 'Netto'})</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="form-control" 
                      value={modalPrice} 
                      onChange={e => setModalPrice(e.target.value)} 
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Rabatt (%)</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="form-control" 
                      value={modalDiscount} 
                      onChange={e => setModalDiscount(e.target.value)} 
                    />
                  </div>
                </div>

                <button type="button" className="btn btn-secondary" style={{ width: '100%', fontSize: '13px' }} onClick={addItemToOrder}>
                  + ARTIKEL HINZUFÜGEN
                </button>

                {/* Items List */}
                {orderItems.length > 0 && (
                  <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {orderItems.map((item, index) => {
                        const prod = products.find(p => p.id === item.product_id);
                        const itemName = item.name_override || prod?.name || 'Unbekanntes Produkt';
                        const itemDiscount = item.discount_percent || 0;
                        const itemTotal = item.unit_price * item.quantity * (1 - itemDiscount / 100);
                        return (
                          <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', padding: '6px 12px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '6px' }}>
                            <span>
                              <strong>{itemName}</strong><br/>
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                {item.quantity} x €{item.unit_price.toFixed(2)} {itemDiscount > 0 ? `(-${itemDiscount}%)` : ''}
                                {item.serial_number && <span style={{ color: 'var(--accent-primary)', marginLeft: '8px' }}>(SN: {item.serial_number})</span>}
                              </span>
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                              <strong style={{ fontSize: '14px' }}>€{itemTotal.toFixed(2)}</strong>
                              <button 
                                type="button" 
                                style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', display: 'flex', alignItems: 'center' }} 
                                onClick={() => removeItemFromOrder(index)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Zahlungsbedingung</label>
                <textarea className="form-control" rows={1} value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Nachbemerkung</label>
                <textarea className="form-control" rows={2} value={footerText} onChange={e => setFooterText(e.target.value)} />
              </div>

              {/* Total Summary */}
              <div style={{ background: 'rgba(255,255,255,0.05)', padding: '16px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <span style={{ fontWeight: 600 }}>Gesamtbetrag ({isGrossPrices ? 'Brutto' : 'Netto'}):</span>
                <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                  €{calculateTotalOrderValue().toFixed(2)}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">
                  {editingOrder ? 'Speichern' : 'Auftrag/Rechnung erstellen'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Sales;
