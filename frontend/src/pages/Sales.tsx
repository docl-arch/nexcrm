import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import QRCode from 'qrcode';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Plus, Search, Tag, X, Trash2, ShoppingBag, Calendar, User, DollarSign, Printer, ArrowUp, ArrowDown, Edit, FileText, Truck, FileCode, Download, Calculator, CreditCard, Eye, Mail, CheckCircle, RotateCcw, FileX, Clock, AlertTriangle, PlusCircle } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';
import { DropZone } from '../components/DropZone';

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
  customer_number?: string;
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
  warranty_period?: string;
  discount_percent?: number;
}

interface SalesOrder {
  id: string;
  customer_id: string;
  customer: Customer;
  order_date: string;
  status: string;
  totalAmount: number;
  down_payment?: number;
  invoice_number?: string;
  invoice_date?: string;
  delivery_note_number?: string;
  delivery_note_date?: string;
  contract_number?: string;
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

  // Storno & Neuausstellung (GoBD)
  is_storno?: boolean;
  original_invoice_id?: string;
  originalOrder?: {
    id: string;
    invoice_number?: string;
    invoice_date?: string;
    order_date?: string;
    totalAmount?: number;
  };
  storno_invoice_id?: string;
  storno_number?: string;
  cancellation_reason?: string;
  cancellation_notes?: string;
  cancellation_date?: string;
  reissue_planned?: boolean;
  reissue_planned_date?: string;
  reissued_invoice_id?: string;
}

interface SelectedItemInput {
  product_id?: string;
  name_override?: string;
  quantity: number;
  unit_price: number;
  discount_percent?: number;
  serial_number?: string;
  warranty_period?: string;
}

const getCleanItemName = (item: any, fallbackProduct?: any) => {
  const prod = item.product || fallbackProduct;
  if (item.name_override) {
    const legacyContractMatch = item.name_override.match(/^(?:Kauf|Miete):\s*(?:Kaufvertrag|Ratenkaufvertrag|Mietvertrag|Leasing)?\s*-?\s*(VTR-[\w-]+)/i);
    if (legacyContractMatch) {
      const vtrNo = legacyContractMatch[1];
      const prodName = prod?.name || 'Produkt';
      return `${prodName} - ${vtrNo}`;
    }
    return item.name_override;
  }
  return prod?.name || 'Produkt';
};

const getItemDisplayName = getCleanItemName;

const getContractNumber = (order: any): string => {
  if (order?.contract_number) return order.contract_number;
  if (order?.intro_text) {
    const match = order.intro_text.match(/\b(VTR-[A-Z0-9-]+)\b/i);
    if (match) return match[1];
  }
  if (order?.items && Array.isArray(order.items)) {
    for (const it of order.items) {
      if (it.name_override) {
        const match = it.name_override.match(/\b(VTR-[A-Z0-9-]+)\b/i);
        if (match) return match[1];
      }
    }
  }
  return '';
};

const Sales = () => {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const filterParam = searchParams.get('filter');

  // Time Filter States (Tage, Wochen, Monate)
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'specific_day' | 'specific_month' | 'custom'>('all');
  const [filterDay, setFilterDay] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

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

  // Email Modal States for Invoices
  const [emailModalOrder, setEmailModalOrder] = useState<SalesOrder | null>(null);
  const [emailRecipient, setEmailRecipient] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Storno (Cancellation) Modal States
  const [isStornoModalOpen, setIsStornoModalOpen] = useState(false);
  const [stornoTargetOrder, setStornoTargetOrder] = useState<SalesOrder | null>(null);
  const [stornoReason, setStornoReason] = useState('Fehlerhafte Rechnungsadresse');
  const [stornoCustomReason, setStornoCustomReason] = useState('');
  const [stornoNotes, setStornoNotes] = useState('');
  const [stornoReissuePlanned, setStornoReissuePlanned] = useState(false);
  const [stornoReissueDate, setStornoReissueDate] = useState('');
  const [stornoSubmitting, setStornoSubmitting] = useState(false);

  // Re-issue Modal States
  const [isReissueModalOpen, setIsReissueModalOpen] = useState(false);
  const [reissueTargetOrder, setReissueTargetOrder] = useState<SalesOrder | null>(null);
  const [reissueDate, setReissueDate] = useState('');
  const [reissueDeliveryDate, setReissueDeliveryDate] = useState('');
  const [reissueItems, setReissueItems] = useState<SelectedItemInput[]>([]);
  const [reissueSubmitting, setReissueSubmitting] = useState(false);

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
  const [downPayment, setDownPayment] = useState<string>('0');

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
      const sortedProds = (productsRes.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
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
    if (filterParam === 'invoices') {
      setOrderStatus('invoice');
    }
    setIsModalOpen(true);
  };

  const uploadReceiptFile = async (file: File) => {
    if (!file) return;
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    uploadReceiptFile(e.target.files[0]);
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
    const isAngezahlt = order.payment_status === 'angezahlt' || order.payment_status === 'anzahlung' || 
      ((order.down_payment && Number(order.down_payment) > 0 && order.status !== 'paid'));
    setPaymentStatus(
      order.payment_status === 'beglichen' || order.status === 'paid' ? 'beglichen' :
      isAngezahlt ? 'angezahlt' : (order.payment_status || 'offen')
    );
    
    setIntroText(order.intro_text || 'Unsere Lieferungen/Leistungen stellen wir Ihnen wie folgt in Rechnung.');
    setPaymentTerms(order.payment_terms || 'Zahlbar sofort, rein netto');
    setFooterText(order.footer_text || 'Vielen Dank für die gute Zusammenarbeit.');
    setDeliveryDate(order.delivery_date ? new Date(order.delivery_date).toISOString().split('T')[0] : '');
    const initialOrderDate = order.order_date 
      ? new Date(order.order_date).toISOString().split('T')[0] 
      : (order.invoice_date ? new Date(order.invoice_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setOrderDate(initialOrderDate);
    setCustomerNameOverride(order.customer_name_override || '');
    setCustomerAddressOverride(order.customer_address_override || '');
    setIsGrossPrices(order.is_gross_prices || false);
    setLeitwegId((order as any).leitweg_id || '');
    setDownPayment(order.down_payment !== undefined && order.down_payment !== null ? String(order.down_payment) : '0');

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
      let finalStatus = orderStatus;
      if (paymentStatus === 'beglichen' && orderStatus === 'invoice') {
        finalStatus = 'paid';
      } else if ((paymentStatus === 'angezahlt' || paymentStatus === 'anzahlung' || paymentStatus === 'offen') && orderStatus === 'paid') {
        finalStatus = 'invoice';
      } else if (orderStatus === 'angezahlt') {
        finalStatus = 'invoice';
      }
      
      const payload = {
        customer_id: selectedCustomerId,
        status: finalStatus,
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
        invoice_date: orderDate || null,
        customer_name_override: customerNameOverride || null,
        customer_address_override: customerAddressOverride || null,
        is_gross_prices: isGrossPrices,
        leitweg_id: leitwegId || null,
        down_payment: (parseFloat(downPayment) || 0),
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
    setDownPayment('0');

    setEditingOrder(null);
  };

  const handleUpdatePaymentStatus = async (id: string, newPaymentStatus: string) => {
    try {
      const order = orders.find(o => o.id === id);
      const today = new Date().toISOString().split('T')[0];
      const payload: any = {
        payment_status: newPaymentStatus
      };
      if (newPaymentStatus === 'beglichen') {
        payload.status = 'paid';
        if (!order?.payment_date) payload.payment_date = today;
      } else if (newPaymentStatus === 'angezahlt') {
        if (order?.status === 'paid') payload.status = 'invoice';
        if (!order?.payment_date) payload.payment_date = today;
      } else if (newPaymentStatus === 'offen') {
        if (order?.status === 'paid') payload.status = 'invoice';
      }

      await axios.put(`/api/sales/${id}`, payload);
      fetchData();
    } catch (error) {
      console.error('Error updating payment status', error);
      alert('Fehler beim Aktualisieren des Zahlungsstatus.');
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      if (newStatus === 'storniert') {
        const targetOrder = orders.find(o => o.id === id);
        if (targetOrder) {
          if (targetOrder.is_storno) {
            alert('Eine Stornorechnung kann nicht erneut storniert werden.');
            return;
          }
          await handleOpenStornoModal(targetOrder);
          return;
        }
      }

      if (newStatus === 'angezahlt') {
        await axios.put(`/api/sales/${id}`, {
          status: 'invoice',
          payment_status: 'angezahlt',
          payment_date: new Date().toISOString().split('T')[0]
        });
      } else {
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

  const handleDeleteOrder = async (orderOrId: string | SalesOrder) => {
    const targetOrder = typeof orderOrId === 'string' ? orders.find(o => o.id === orderOrId) : orderOrId;
    if (targetOrder?.invoice_number || targetOrder?.is_storno) {
      alert('Ausgestellte Rechnungen und Stornobelege dürfen aus gesetzlichen Gründen (GoBD) nicht gelöscht werden. Bitte erstellen Sie eine Stornorechnung.');
      return;
    }
    if (!confirm('Möchten Sie diesen Verkaufseintrag wirklich löschen? Die Produktbestände werden wieder erhöht.')) {
      return;
    }
    const orderId = typeof orderOrId === 'string' ? orderOrId : orderOrId.id;
    try {
      await axios.delete(`/api/sales/${orderId}`);
      fetchData();
    } catch (error: any) {
      console.error('Error deleting order', error);
      alert(error?.response?.data?.error || 'Fehler beim Löschen des Auftrags.');
    }
  };

  // Storno (Cancellation) Handlers
  const handleOpenStornoModal = async (order: SalesOrder) => {
    let orderToStorno = order;
    if (!orderToStorno.invoice_number) {
      const wantGenerate = confirm('Dieser Auftrag hat noch keine offizielle Rechnungsnummer. Möchten Sie jetzt zuerst die Rechnungsnummer generieren, um die Stornorechnung ordnungsgemäß auszustellen?');
      if (!wantGenerate) return;
      try {
        const invRes = await axios.post(`/api/sales/${order.id}/invoice`);
        orderToStorno = { ...order, invoice_number: invRes.data.invoice_number };
        await fetchData();
      } catch (err: any) {
        alert(err?.response?.data?.error || 'Fehler beim Generieren der Rechnungsnummer.');
        return;
      }
    }
    if (orderToStorno.status === 'storniert' || orderToStorno.storno_invoice_id) {
      alert(`Diese Rechnung wurde bereits storniert (Stornonummer: ${orderToStorno.storno_number || 'vorhanden'}).`);
      return;
    }
    if (orderToStorno.is_storno) {
      alert('Eine Stornorechnung kann nicht erneut storniert werden.');
      return;
    }
    setStornoTargetOrder(orderToStorno);
    setStornoReason('Fehlerhafte Rechnungsadresse');
    setStornoCustomReason('');
    setStornoNotes('');
    setStornoReissuePlanned(false);
    setStornoReissueDate(new Date().toISOString().split('T')[0]);
    setIsStornoModalOpen(true);
  };

  const handleExecuteStorno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stornoTargetOrder) return;

    const finalReason = stornoReason === 'Sonstige Korrektur'
      ? (stornoCustomReason.trim() || 'Sonstige Korrektur')
      : stornoReason;

    setStornoSubmitting(true);
    try {
      const res = await axios.post(`/api/sales/${stornoTargetOrder.id}/storno`, {
        cancellation_reason: finalReason,
        cancellation_notes: stornoNotes.trim(),
        reissue_planned: stornoReissuePlanned,
        reissue_planned_date: stornoReissuePlanned && stornoReissueDate ? stornoReissueDate : null
      });

      setIsStornoModalOpen(false);
      setStornoTargetOrder(null);
      await fetchData();
      alert(`Stornorechnung ${res.data?.stornoOrder?.invoice_number || ''} erfolgreich erstellt!`);
    } catch (err: any) {
      console.error('Error creating storno invoice', err);
      alert(err?.response?.data?.error || 'Fehler beim Erstellen der Stornorechnung.');
    } finally {
      setStornoSubmitting(false);
    }
  };

  // Re-issue Handlers
  const handleOpenReissueModal = (order: SalesOrder) => {
    if (order.status !== 'storniert') {
      alert('Nur stornierte Rechnungen können neu ausgestellt werden.');
      return;
    }
    if (order.reissued_invoice_id) {
      alert('Zu dieser stornierten Rechnung wurde bereits eine Neuausstellung durchgeführt.');
      return;
    }

    setReissueTargetOrder(order);
    setReissueDate(new Date().toISOString().split('T')[0]);
    setReissueDeliveryDate(order.delivery_date ? order.delivery_date.slice(0, 10) : '');
    setReissueItems(
      (order.items || []).map(it => ({
        product_id: it.product_id || undefined,
        name_override: it.name_override || it.product?.name || '',
        quantity: it.quantity,
        unit_price: Math.abs(it.unit_price),
        discount_percent: it.discount_percent || 0,
        serial_number: it.serial_number || '',
        warranty_period: it.warranty_period || ''
      }))
    );
    setIsReissueModalOpen(true);
  };

  const handleExecuteReissue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reissueTargetOrder) return;

    setReissueSubmitting(true);
    try {
      await axios.post(`/api/sales/${reissueTargetOrder.id}/reissue`, {
        order_date: reissueDate,
        delivery_date: reissueDeliveryDate || null,
        items: reissueItems,
        customer_id: reissueTargetOrder.customer_id
      });

      setIsReissueModalOpen(false);
      setReissueTargetOrder(null);
      await fetchData();
      alert('Neuer Auftrag erfolgreich angelegt! Sie können ihn nun in der Liste einsehen und als Rechnung generieren.');
    } catch (err: any) {
      console.error('Error re-issuing invoice', err);
      alert(err?.response?.data?.error || 'Fehler bei der Neuausstellung.');
    } finally {
      setReissueSubmitting(false);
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

  const handlePrint = async (order: SalesOrder, forceType?: 'delivery' | 'invoice' | 'quote') => {
    let currentOrder = { ...order };
    const isDelivery = forceType === 'delivery' || (!forceType && (filterParam === 'delivery' || order.status === 'completed'));

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    // If delivery note requested and doesn't have delivery_note_number yet, generate it via backend
    if (isDelivery && !currentOrder.delivery_note_number) {
      try {
        const res = await axios.post(`/api/sales/${order.id}/delivery-note`);
        if (res.data && res.data.delivery_note_number) {
          currentOrder = { ...currentOrder, ...res.data };
          setOrders(prev => prev.map(o => o.id === currentOrder.id ? { ...o, ...currentOrder } : o));
        }
      } catch (err) {
        console.error("Failed to generate delivery note number", err);
      }
    }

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

    const orderTenant = (currentOrder as any).tenant_id || (localStorage.getItem('nexcrm_tenant') || 'doclaser');
    const isDocLaser = orderTenant.toLowerCase() === 'doclaser';
    const primaryColor = isDocLaser ? '#00BAED' : '#a855f7';

    const isStorno = Boolean(currentOrder.is_storno || forceType === 'storno');
    const isQuote = !isDelivery && !isStorno && (forceType === 'quote' || currentOrder.status === 'quote');
    const isDeliveryNote = isDelivery;
    const hasDownPayment = !isQuote && !isDeliveryNote && !isStorno && !!((currentOrder as any).down_payment && Number((currentOrder as any).down_payment) > 0);
    let docTitle = isStorno ? 'Stornorechnung' : isQuote ? 'Angebot' : isDeliveryNote ? 'Lieferschein' : (hasDownPayment ? 'Teilrechnung' : 'Rechnung');
    let docNumber = '';

    if (isStorno) {
      docNumber = currentOrder.invoice_number || currentOrder.storno_number || `SR-${currentOrder.id.slice(0, 8).toUpperCase()}`;
    } else if (isQuote) {
      docNumber = `AN-${currentOrder.id.slice(0, 8).toUpperCase()}`;
    } else if (isDeliveryNote) {
      docNumber = currentOrder.delivery_note_number || `LS-${currentOrder.id.slice(0, 8).toUpperCase()}`;
    } else {
      docNumber = currentOrder.invoice_number || `RE-${currentOrder.id.slice(0, 8).toUpperCase()}`;
    }

    const invoiceNum = currentOrder.invoice_number || '';
    const contractNum = getContractNumber(currentOrder);

    const origInvoiceNumber = currentOrder.originalOrder?.invoice_number || 
      (currentOrder.intro_text?.match(/RE-[A-Z0-9-]+/i) || [])[0] || '';

    const formatDateSafe = (dateVal: any): string => {
      if (!dateVal) return new Date().toLocaleDateString('de-DE');
      if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateVal)) {
        const parts = dateVal.slice(0, 10).split('-');
        return `${parts[2]}.${parts[1]}.${parts[0]}`;
      }
      const d = new Date(dateVal);
      return isNaN(d.getTime()) ? new Date().toLocaleDateString('de-DE') : d.toLocaleDateString('de-DE');
    };

    const origInvoiceDateStr = currentOrder.originalOrder?.invoice_date || currentOrder.originalOrder?.order_date
      ? formatDateSafe(currentOrder.originalOrder.invoice_date || currentOrder.originalOrder.order_date)
      : '';

    let docDateStr = formatDateSafe(new Date());
    if (isDeliveryNote) {
      if (currentOrder.delivery_note_date) {
        docDateStr = formatDateSafe(currentOrder.delivery_note_date);
      } else if (currentOrder.delivery_date) {
        docDateStr = formatDateSafe(currentOrder.delivery_date);
      } else if (currentOrder.order_date) {
        docDateStr = formatDateSafe(currentOrder.order_date);
      }
    } else if (isStorno) {
      docDateStr = formatDateSafe(currentOrder.cancellation_date || currentOrder.invoice_date || currentOrder.order_date || new Date());
    } else if (docTitle === 'Rechnung' || docTitle === 'Teilrechnung') {
      const invDate = currentOrder.order_date || currentOrder.invoice_date;
      if (invDate) {
        docDateStr = formatDateSafe(invDate);
      }
    } else if (currentOrder.order_date) {
      docDateStr = formatDateSafe(currentOrder.order_date);
    } else if (currentOrder.invoice_date) {
      docDateStr = formatDateSafe(currentOrder.invoice_date);
    }
    
    // Calculate totals based on is_gross_prices
    const isGross = (currentOrder as any).is_gross_prices;
    
    let totalNet = 0;
    let origTotalNet = 0;
    (currentOrder.items || []).forEach((item: any) => {
      const discount = item.discount_percent || 0;
      const rawPrice = item.unit_price || 0;
      const unitPrice = isStorno ? -Math.abs(rawPrice) : Math.round((rawPrice + Number.EPSILON) * 100) / 100;
      const discountedUnit = Math.round((unitPrice * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
      totalNet += discountedUnit * (item.quantity || 1);
      origTotalNet += unitPrice * (item.quantity || 1);
    });
    totalNet = Math.round((totalNet + Number.EPSILON) * 100) / 100;
    origTotalNet = Math.round((origTotalNet + Number.EPSILON) * 100) / 100;

    // If prices are gross, the calculated sum is gross. We need to extract net and vat.
    let net = 0;
    let origNet = 0;
    let vatAmount = 0;
    let total = 0;

    if (isGross) {
      total = totalNet; // totalNet is actually totalGross here
      net = Math.round(((total / 1.19) + Number.EPSILON) * 100) / 100;
      origNet = Math.round(((origTotalNet / 1.19) + Number.EPSILON) * 100) / 100;
      vatAmount = Math.round(((total - net) + Number.EPSILON) * 100) / 100;
    } else {
      net = totalNet;
      origNet = origTotalNet;
      vatAmount = Math.round(((net * 0.19) + Number.EPSILON) * 100) / 100;
      total = Math.round(((net + vatAmount) + Number.EPSILON) * 100) / 100;
    }

    const totalDiscAmtNet = Math.round((Math.max(0, origNet - net) + Number.EPSILON) * 100) / 100;
    const downPaymentVal = Math.round(((Number((currentOrder as any).down_payment) || 0) + Number.EPSILON) * 100) / 100;
    const finalInvoiceAmount = Math.max(0, Math.round(((total - downPaymentVal) + Number.EPSILON) * 100) / 100);

    const formatCurr = (num: number) => (Math.round(((Number(num) || 0) + Number.EPSILON) * 100) / 100).toLocaleString('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    let qrCodeHtml = '';
    if (!isStorno && (docTitle === 'Rechnung' || docTitle === 'Teilrechnung')) {
      const amountToPay = downPaymentVal > 0 ? finalInvoiceAmount : total;
      const amountStr = amountToPay.toFixed(2);
      const customerRef = `KN-${currentOrder.customer_id.slice(0, 8).toUpperCase()}`;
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
                Öffnen Sie Ihre Banking-App, scannen Sie diesen Code und der fällige Betrag (${formatCurr(amountToPay)} €) wird automatisch übernommen.
              </p>
            </div>
          </div>
        `;
      } catch (e) {
        console.error("QR Code generation failed", e);
      }
    }

    const itemsRows = (currentOrder.items || []).map((item: any, index: number) => {
      const prodName = getCleanItemName(item);
      const discount = item.discount_percent || 0;
      const rawPrice = item.unit_price || 0;
      const originalPrice = isStorno ? -Math.abs(rawPrice) : Math.round((rawPrice + Number.EPSILON) * 100) / 100;
      const discountedPrice = Math.round((originalPrice * (1 - discount / 100) + Number.EPSILON) * 100) / 100;
      const rowTotal = Math.round((discountedPrice * item.quantity + Number.EPSILON) * 100) / 100;
      const lineDiscAmt = Math.round(((originalPrice - discountedPrice) * item.quantity + Number.EPSILON) * 100) / 100;
      
      return `
      <tr>
        <td class="center">${index + 1}</td>
        <td>
          <strong>${prodName}</strong>
          ${item.product?.sku ? `<div style="font-size: 11px; margin-top: 2px;">Art-Nr: ${item.product.sku}</div>` : ''}
          ${item.warranty_period ? `<div style="font-size: 11px; margin-top: 4px;"><strong>${item.warranty_period.toLowerCase().includes('gewähr') ? 'Gewährleistung' : 'Garantie'}:</strong> ${item.warranty_period.replace(/^(gewährleistung|laufzeit der gewährleistung|garantie):?\s*/i, '')}</div>` : ''}
          ${item.product?.description ? `<div style="font-size: 11px; margin-top: 4px; white-space: pre-wrap;">${item.product.description}</div>` : ''}
          ${item.product?.scope_of_delivery ? `<div style="font-size: 11px; margin-top: 4px; white-space: pre-wrap;"><strong>Lieferumfang:</strong> ${item.product.scope_of_delivery}</div>` : ''}
          ${item.serial_number ? `<br/><span style="font-size: 12px; font-weight: normal;">Seriennummer: ${item.serial_number}</span>` : ''}
          ${docTitle !== 'Lieferschein' && discount > 0 ? `
            <div style="font-size: 11px; color: #dc2626; margin-top: 4px;">
              <strong>Rabatt:</strong> -${formatCurr(lineDiscAmt)} € (${discount.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} %) <span style="color: #64748b; font-weight: normal;">(Orig: ${formatCurr(originalPrice)} € / Stk.)</span>
            </div>
          ` : ''}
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
            margin-bottom: 20mm;
            border-bottom: 2px solid ${primaryColor};
            padding-bottom: 15px;
          }
          .logo-container img {
            max-height: 45px;
            max-width: 200px;
            object-fit: contain;
          }
          .doc-header-right {
            text-align: right;
          }
          .doc-title {
            font-size: 26px;
            font-weight: 800;
            margin: 0 0 10px 0;
            color: ${primaryColor};
            text-transform: uppercase;
            letter-spacing: 1px;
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
            background-color: #f8fafc;
            color: ${primaryColor};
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
                : `<div style="font-size: 24px; font-weight: 800; color: #00BAED; letter-spacing: 2px;">DOCLASER</div>`
              }
            </div>
            <div class="doc-header-right">
              <div class="doc-title">${docTitle}</div>
              <div class="meta-grid">
                <div class="label">${docTitle === 'Stornorechnung' ? 'Stornorechnungs-Nr.:' : docTitle === 'Angebot' ? 'Angebotsnr.:' : docTitle === 'Lieferschein' ? 'Lieferschein-Nr.:' : docTitle === 'Teilrechnung' ? 'Teilrechnungs-Nr.:' : 'Rechnungsnr.:'}</div>
                <div class="value">${docNumber}</div>
                ${isStorno && origInvoiceNumber ? `
                <div class="label">Bezug auf Rechnung:</div>
                <div class="value">${origInvoiceNumber}${origInvoiceDateStr ? ` vom ${origInvoiceDateStr}` : ''}</div>
                ` : ''}
                ${isStorno && (currentOrder as any).cancellation_reason ? `
                <div class="label">Stornierungsgrund:</div>
                <div class="value">${(currentOrder as any).cancellation_reason}</div>
                ` : ''}
                ${docTitle === 'Lieferschein' && invoiceNum ? `
                <div class="label">Zu Rechnungs-Nr.:</div>
                <div class="value">${invoiceNum}</div>
                ` : ''}
                ${docTitle === 'Lieferschein' && contractNum ? `
                <div class="label">Zu Vertrags-Nr.:</div>
                <div class="value">${contractNum}</div>
                ` : ''}
                <div class="label">Kundennr.:</div>
                <div class="value">${currentOrder.customer?.customer_number || currentOrder.customer_id.substring(0,5).toUpperCase()}</div>
                <div class="label">${docTitle === 'Stornorechnung' ? 'Stornodatum:' : docTitle === 'Lieferschein' ? 'Lieferscheindatum:' : docTitle === 'Teilrechnung' ? 'Teilrechnungsdatum:' : 'Datum:'}</div>
                <div class="value">${docDateStr}</div>
                ${(docTitle === 'Rechnung' || docTitle === 'Teilrechnung' || docTitle === 'Lieferschein') && (currentOrder as any).delivery_date ? `
                <div class="label">Lieferdatum:</div>
                <div class="value">${formatDateSafe((currentOrder as any).delivery_date)}</div>
                ` : ''}
                ${docTitle === 'Lieferschein' && (currentOrder as any).shipping_carrier ? `
                <div class="label">Spedition:</div>
                <div class="value">${(currentOrder as any).shipping_carrier}</div>
                ` : ''}
                ${docTitle === 'Lieferschein' && (currentOrder as any).tracking_number ? `
                <div class="label">Sendungs-Nr.:</div>
                <div class="value">${(currentOrder as any).tracking_number}</div>
                ` : ''}
              </div>
            </div>
          </div>
          
          <div class="address-area">
            <div class="recipient-block">
              <div class="sender-line">${companyName}, ${street}, ${city}</div>
              ${docTitle === 'Lieferschein' ? `<div style="font-weight: bold; font-size: 11px; text-transform: uppercase; color: #555; margin-bottom: 4px;">Lieferadresse:</div>` : ''}
              ${(currentOrder as any).customer_name_override ? `
                <div>${(currentOrder as any).customer_name_override}</div>
                ${(currentOrder as any).customer_address_override ? `<div style="white-space: pre-line;">${(currentOrder as any).customer_address_override}</div>` : ''}
              ` : `
                ${currentOrder.customer?.company_name ? `<div>${currentOrder.customer.company_name}</div>` : ''}
                <div>${currentOrder.customer?.first_name || ''} ${currentOrder.customer?.last_name || currentOrder.customer?.contact_person || ''}</div>
                ${currentOrder.customer?.street ? `<div>${currentOrder.customer.street}</div>` : ''}
                ${currentOrder.customer?.zip || currentOrder.customer?.city ? `<div>${currentOrder.customer.country_code ? `${currentOrder.customer.country_code}-` : ''}${currentOrder.customer.zip || ''} ${currentOrder.customer.city || ''}</div>` : ''}
                ${!currentOrder.customer?.street && currentOrder.customer?.address ? `<div style="white-space: pre-line;">${currentOrder.customer.address}</div>` : ''}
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
            ${docTitle === 'Lieferschein'
              ? 'Folgende Positionen wurden beauftragt und wie nachstehend geliefert:'
              : isStorno
              ? `Hiermit stornieren wir die nachfolgend aufgeführten Positionen der Rechnung ${origInvoiceNumber || ''}${origInvoiceDateStr ? ` vom ${origInvoiceDateStr}` : ''} vollumfänglich:`
              : ((currentOrder as any).intro_text ? (currentOrder as any).intro_text : 
                (docTitle === 'Rechnung' || docTitle === 'Teilrechnung')
                ? 'Unsere Lieferungen/Leistungen stellen wir Ihnen wie folgt in Rechnung.' 
                : 'Wir bieten Ihnen wie folgt an:')
            }
          </div>
          
          <table class="items-table">
            <thead>
              <tr>
                <th class="center" style="width: 5%;">Pos.</th>
                <th style="text-align: left; width: ${docTitle === 'Lieferschein' ? '75%' : '45%'};">Bezeichnung</th>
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
              ${totalDiscAmtNet > 0.009 ? `
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 6px 10px; text-align: left;">Zwischensumme (vor Rabatt)</td>
                <td class="right" style="border-top: none; border-bottom: none;">${formatCurr(origNet)}</td>
              </tr>
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 6px 10px; text-align: left; color: #dc2626;">Rabatt gesamt</td>
                <td class="right" style="border-top: none; border-bottom: none; color: #dc2626;">-${formatCurr(totalDiscAmtNet)}</td>
              </tr>
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 6px 10px; text-align: left; font-weight: 600;">Zwischensumme (netto nach Rabatt)</td>
                <td class="right" style="border-top: none; border-bottom: none; font-weight: 600;">${formatCurr(net)}</td>
              </tr>
              ` : `
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left;">Zwischensumme (netto)</td>
                <td class="right" style="border-top: none; border-bottom: none;">${formatCurr(net)}</td>
              </tr>
              `}
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left;">Umsatzsteuer 19 %</td>
                <td class="right" style="border-top: none; border-bottom: none;">${formatCurr(vatAmount)}</td>
              </tr>
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left; font-weight: 700; font-size: ${downPaymentVal > 0 ? '13px' : '14px'}; color: ${downPaymentVal > 0 ? '#000' : primaryColor};">Gesamtbetrag (brutto)</td>
                <td class="right" style="border-top: none; border-bottom: ${downPaymentVal > 0 ? 'none' : `2px solid ${primaryColor}`}; font-weight: 700; font-size: ${downPaymentVal > 0 ? '13px' : '14px'}; color: ${downPaymentVal > 0 ? '#000' : primaryColor};">${formatCurr(total)}</td>
              </tr>
              ${downPaymentVal > 0 ? `
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left; color: #16a34a; font-weight: 600;">Abzüglich geleistete Anzahlung</td>
                <td class="right" style="border-top: none; border-bottom: none; color: #16a34a; font-weight: 600;">-${formatCurr(downPaymentVal)}</td>
              </tr>
              <tr>
                <td colspan="5" style="border: none; border-right: 1px solid #000; padding: 8px 10px; text-align: left; font-size: 14px; font-weight: 700; color: ${primaryColor};">${(docTitle === 'Rechnung' || docTitle === 'Teilrechnung') ? 'Verbleibender Rechnungsbetrag' : 'Verbleibender Restbetrag'}</td>
                <td class="right" style="border-top: 1px solid #000; border-bottom: 2px solid ${primaryColor}; font-size: 14px; font-weight: 700; color: ${primaryColor};">${formatCurr(finalInvoiceAmount)}</td>
              </tr>
              ` : ''}
              ` : ''}
            </tbody>
          </table>
          
          <div class="footer-text">
            ${isStorno ? `
              <br/><br/>
              <strong>Rechtlicher Hinweis zur Stornorechnung / Rechnungskorrektur:</strong><br/>
              Dieser Beleg storniert die Rechnung ${origInvoiceNumber || ''} ${origInvoiceDateStr ? `vom ${origInvoiceDateStr} ` : ''}vollumfänglich und dient zur steuerlichen Korrektur gem. § 14 UStG.<br/>
              ${(currentOrder as any).cancellation_reason ? `Grund der Stornierung: ${(currentOrder as any).cancellation_reason}<br/>` : ''}
              ${(currentOrder as any).cancellation_notes ? `Interne Notiz: ${(currentOrder as any).cancellation_notes}<br/>` : ''}
            ` : docTitle !== 'Lieferschein' ? `
              ${(currentOrder.status === 'paid' || (currentOrder as any).payment_status === 'beglichen') && (currentOrder as any).payment_date ? `<br/><br/><strong>Betrag dankend erhalten am ${formatDateSafe((currentOrder as any).payment_date)}</strong><br/><br/>` : (((currentOrder as any).payment_status === 'anzahlung' || downPaymentVal > 0) && (currentOrder as any).payment_date) ? `<br/><br/><strong>Anzahlung in Höhe von €${formatCurr(downPaymentVal)} dankend erhalten am ${formatDateSafe((currentOrder as any).payment_date)}</strong><br/><br/>` : '<br/><br/>'}
              ${(currentOrder as any).payment_terms ? (currentOrder as any).payment_terms + '<br/>' : (docTitle === 'Rechnung' || docTitle === 'Teilrechnung') ? 'Zahlbar sofort, rein netto<br/>' : ''}
              ${(currentOrder as any).footer_text ? (currentOrder as any).footer_text : 'Vielen Dank für die gute Zusammenarbeit.'}
            ` : `
              <br/>
              ${(currentOrder as any).footer_text ? (currentOrder as any).footer_text : 'Vielen Dank für Ihren Auftrag.'}
            `}
          </div>
          
          ${docTitle === 'Lieferschein' ? `
          <div style="margin-top: 35px; page-break-inside: avoid; border: 1px solid #000; padding: 16px 20px;">
            <div style="font-weight: bold; font-size: 13px; margin-bottom: 12px; border-bottom: 2px solid ${primaryColor}; color: ${primaryColor}; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px;">
              Übergabe- und Empfangsbestätigung
            </div>
            
            <div style="display: flex; justify-content: space-between; gap: 40px; margin-top: 20px;">
              <!-- Fahrer / Spedition -->
              <div style="flex: 1;">
                <div style="font-weight: bold; font-size: 12px; margin-bottom: 25px;">
                  1. Übergabe durch (Fahrer / Transporteur):
                </div>
                <div style="display: flex; justify-content: space-between; gap: 15px; margin-bottom: 25px;">
                  <div style="flex: 1; border-top: 1px solid #000; padding-top: 4px;">
                    <span style="font-size: 10px; color: #333;">Datum, Uhrzeit</span>
                  </div>
                </div>
                <div style="border-top: 1px solid #000; padding-top: 4px; margin-top: 35px;">
                  <span style="font-size: 10px; color: #333;">Name des Fahrers (Druckschrift) &amp; Unterschrift</span>
                </div>
              </div>

              <!-- Kunde / Empfänger -->
              <div style="flex: 1;">
                <div style="font-weight: bold; font-size: 12px; margin-bottom: 25px;">
                  2. Empfang bestätigt (Kunde / Empfänger):
                </div>
                <div style="display: flex; justify-content: space-between; gap: 15px; margin-bottom: 25px;">
                  <div style="flex: 1; border-top: 1px solid #000; padding-top: 4px;">
                    <span style="font-size: 10px; color: #333;">Datum, Ort</span>
                  </div>
                </div>
                <div style="border-top: 1px solid #000; padding-top: 4px; margin-top: 35px;">
                  <span style="font-size: 10px; color: #333;">Unterschrift Empfänger / Firmenstempel</span>
                </div>
              </div>
            </div>

            <p style="font-size: 10px; color: #444; margin-top: 18px; margin-bottom: 0; font-style: italic;">
              Die gelieferte Ware wurde vollständig, unbeschädigt und in ordnungsgemäßem Zustand übergeben und entgegengenommen.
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

  const handleDownloadZUGFeRD = async (order: SalesOrder) => {
    try {
      const response = await axios.get(`/api/sales/${order.id}/zugferd`, {
        responseType: 'blob',
      });
      const hasDownPayment = !!((order as any).down_payment && Number((order as any).down_payment) > 0);
      const docName = hasDownPayment ? 'Teilrechnung' : 'Rechnung';
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${docName}_${(order as any).invoice_number || order.id}_ZUGFeRD.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error: any) {
      console.error("Failed to download ZUGFeRD PDF", error);
      alert('Fehler beim Herunterladen der ZUGFeRD-Rechnung.');
    }
  };

  const handleDownloadXml = async (order: SalesOrder) => {
    try {
      const response = await axios.get(`/api/sales/${order.id}/xrechnung?format=cii`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/xml' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `factur-x_${(order as any).invoice_number || order.id}.xml`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error: any) {
      console.error("Failed to download XML", error);
      alert('Fehler beim Herunterladen der Rechnungs-XML.');
    }
  };

  const handlePreviewPdf = (order: SalesOrder) => {
    window.open(`/api/sales/${order.id}/zugferd/preview`, '_blank');
  };

  const handleOpenEmailModal = (order: SalesOrder) => {
    setEmailModalOrder(order);
    const hasDownPayment = !!((order as any).down_payment && Number((order as any).down_payment) > 0);
    const docName = hasDownPayment ? 'Teilrechnung' : 'Rechnung';
    const invNo = (order as any).invoice_number || `RE-${order.id.slice(0, 8).toUpperCase()}`;
    setEmailRecipient(order.customer?.email || '');
    setEmailSubject(`${docName} ${invNo}`);
    setEmailMessage(`Sehr geehrte Damen und Herren,\n\nanbei erhalten Sie Ihre ${docName} ${invNo} als standardkonforme elektronische Rechnung im ZUGFeRD 2.5 (PDF/A-3 mit eingebetteter XML) Format.\n\nMit freundlichen Grüßen`);
  };

  const handleSendEmail = async () => {
    if (!emailModalOrder) return;
    if (!emailRecipient) {
      alert('Bitte geben Sie eine Empfänger-E-Mail-Adresse ein.');
      return;
    }
    setIsSendingEmail(true);
    try {
      const res = await axios.post(`/api/sales/${emailModalOrder.id}/send-email`, {
        recipientEmail: emailRecipient,
        subject: emailSubject,
        message: emailMessage
      });
      if (res.data.sent) {
        alert(`Rechnung wurde erfolgreich an ${emailRecipient} versendet.`);
      } else {
        alert(res.data.notice || 'E-Mail und ZUGFeRD-Anhang wurden erfolgreich vorbereitet.');
      }
      setEmailModalOrder(null);
    } catch (err: any) {
      console.error('Failed to send invoice email:', err);
      alert('Fehler beim Versenden der E-Mail: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleDownloadXRechnung = async (order: SalesOrder) => {
    return handleDownloadXml(order);
  };

  const handlePrintDeliveryNote = (order: SalesOrder) => {
    return handlePrint(order, 'delivery');
  };

  const calculateTotalOrderValue = () => {
    return orderItems.reduce((sum, item) => {
      const discount = item.discount_percent || 0;
      return sum + (item.unit_price * item.quantity * (1 - discount / 100));
    }, 0);
  };

  const calculateFinalInvoiceAmount = () => {
    const total = calculateTotalOrderValue();
    const dp = parseFloat(downPayment) || 0;
    return Math.max(0, total - dp);
  };

  const handleExportExcel = () => {
    const csvRows = [];
    // CSV Header (semicolon delimited for Excel in German locale)
    csvRows.push(['Rechnungs-Nr', 'Datum', 'Kunde', 'Status', 'Gesamtsumme (Brutto)', 'Anzahlung', 'Rechnungsbetrag (Brutto)', 'Gesamtsumme (Netto)', 'Zahlungsstatus']);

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

      const downPay = (order as any).down_payment || 0;
      const finalGross = Math.max(0, total - downPay);

      let invNo = (order as any).invoice_number || `#${order.id.slice(0, 8).toUpperCase()}`;
      if (filterParam === 'delivery' || order.status === 'completed') {
        invNo = (order as any).delivery_note_number || `LS-${order.id.slice(0, 8).toUpperCase()}`;
      }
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
        downPay.toFixed(2).replace('.', ','),
        finalGross.toFixed(2).replace('.', ','),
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

  const isDateInFilter = (dateVal: any): boolean => {
    if (timeFilter === 'all') return true;
    if (!dateVal) return false;
    
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return false;

    const now = new Date();
    const dYear = d.getFullYear();
    const dMonth = d.getMonth();
    const dDate = d.getDate();

    const nowYear = now.getFullYear();
    const nowMonth = now.getMonth();
    const nowDate = now.getDate();

    if (timeFilter === 'today') {
      return dYear === nowYear && dMonth === nowMonth && dDate === nowDate;
    }

    if (timeFilter === 'yesterday') {
      const yesterday = new Date(nowYear, nowMonth, nowDate - 1);
      return dYear === yesterday.getFullYear() && dMonth === yesterday.getMonth() && dDate === yesterday.getDate();
    }

    if (timeFilter === 'this_week') {
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(nowYear, nowMonth, nowDate + diffToMonday, 0, 0, 0, 0);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59, 999);
      return d >= monday && d <= sunday;
    }

    if (timeFilter === 'last_week') {
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const mondayLastWeek = new Date(nowYear, nowMonth, nowDate + diffToMonday - 7, 0, 0, 0, 0);
      const sundayLastWeek = new Date(mondayLastWeek.getFullYear(), mondayLastWeek.getMonth(), mondayLastWeek.getDate() + 6, 23, 59, 59, 999);
      return d >= mondayLastWeek && d <= sundayLastWeek;
    }

    if (timeFilter === 'this_month') {
      return dYear === nowYear && dMonth === nowMonth;
    }

    if (timeFilter === 'last_month') {
      const lastMonthDate = new Date(nowYear, nowMonth - 1, 1);
      return dYear === lastMonthDate.getFullYear() && dMonth === lastMonthDate.getMonth();
    }

    if (timeFilter === 'specific_day') {
      if (!filterDay) return true;
      const [fYear, fMonth, fDate] = filterDay.split('-').map(Number);
      return dYear === fYear && dMonth === (fMonth - 1) && dDate === fDate;
    }

    if (timeFilter === 'specific_month') {
      if (!filterMonth) return true;
      const [fYear, fMonth] = filterMonth.split('-').map(Number);
      return dYear === fYear && dMonth === (fMonth - 1);
    }

    if (timeFilter === 'custom') {
      const dTime = new Date(dYear, dMonth, dDate).getTime();
      let matchesFrom = true;
      let matchesTo = true;
      if (filterFrom) {
        const [fromYear, fromMonth, fromDate] = filterFrom.split('-').map(Number);
        const fromTime = new Date(fromYear, fromMonth - 1, fromDate).getTime();
        matchesFrom = dTime >= fromTime;
      }
      if (filterTo) {
        const [toYear, toMonth, toDate] = filterTo.split('-').map(Number);
        const toTime = new Date(toYear, toMonth - 1, toDate).getTime();
        matchesTo = dTime <= toTime;
      }
      return matchesFrom && matchesTo;
    }

    return true;
  };

  const getTimeFilterLabel = () => {
    switch (timeFilter) {
      case 'today': return 'Heute';
      case 'yesterday': return 'Gestern';
      case 'this_week': return 'Diese Woche';
      case 'last_week': return 'Letzte Woche';
      case 'this_month': return 'Dieser Monat';
      case 'last_month': return 'Letzter Monat';
      case 'specific_day': return filterDay ? new Date(filterDay).toLocaleDateString('de-DE') : 'Bestimmter Tag';
      case 'specific_month': {
        if (!filterMonth) return 'Bestimmter Monat';
        const [y, m] = filterMonth.split('-').map(Number);
        return new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      }
      case 'custom': return 'Eigener Zeitraum';
      default: return 'Alle';
    }
  };

  const filteredOrders = (sortedOrders || orders || []).filter(order => {
    if (!order) return false;
    
    // Menu filtering based on status
    if (filterParam === 'invoices') {
      if (!order.invoice_number && order.status !== 'invoice' && order.status !== 'paid' && !order.is_storno && order.status !== 'storniert') return false;
    } else if (filterParam === 'delivery') {
      if (!order.delivery_note_number && order.status !== 'completed') return false;
    } else {
      // default 'sales' view: hide delivery notes unless active sales
      if (order.status === 'completed' && !order.invoice_number) return false;

      // Rechnungen nur listen, wenn sie den Status "beglichen" haben
      const isInvoice = !!order.invoice_number || order.status === 'invoice';
      const isPaid = order.payment_status === 'beglichen' || order.status === 'paid';
      if (isInvoice && !isPaid) {
        return false;
      }
    }

    // Time filter (Tage, Wochen, Monate)
    const targetDate = filterParam === 'delivery' && (order as any).delivery_note_date
      ? (order as any).delivery_note_date
      : (order.order_date || (order as any).payment_date || (order as any).created_at);
    if (!isDateInFilter(targetDate)) {
      return false;
    }

    const custName = order.customer?.company_name || order.customer?.contact_person || '';
    const search = (searchQuery || '').toLowerCase();
    const contractNum = getContractNumber(order) || '';
    return custName.toLowerCase().includes(search) || 
           (order.id && order.id.toLowerCase().includes(search)) ||
           (order.invoice_number && order.invoice_number.toLowerCase().includes(search)) ||
           (order.storno_number && order.storno_number.toLowerCase().includes(search)) ||
           (order.cancellation_reason && order.cancellation_reason.toLowerCase().includes(search)) ||
           (contractNum && contractNum.toLowerCase().includes(search)) ||
           ((order as any).delivery_note_number && (order as any).delivery_note_number.toLowerCase().includes(search)) ||
           ((order as any).tracking_number && (order as any).tracking_number.toLowerCase().includes(search));
  });

  // Calculate Metrics: Nur bezahlte Rechnungen (status === 'paid' oder payment_status === 'beglichen') im gewählten Zeitraum
  const paidOrders = orders.filter(o => {
    const isPaid = o.status === 'paid' || (o as any).payment_status === 'beglichen';
    if (!isPaid) return false;
    const targetDate = o.order_date || (o as any).payment_date || (o as any).created_at;
    return isDateInFilter(targetDate);
  });

  let totalRevenueNet = 0;
  let totalRevenueGross = 0;

  paidOrders.forEach(o => {
    const isGross = (o as any).is_gross_prices;
    let net = 0;
    let gross = 0;
    if (o.items && o.items.length > 0) {
      let sumItems = 0;
      o.items.forEach((item: any) => {
        const discount = item.discount_percent || 0;
        sumItems += item.unit_price * item.quantity * (1 - discount / 100);
      });
      if (isGross) {
        gross = sumItems;
        net = sumItems / 1.19;
      } else {
        net = sumItems;
        gross = sumItems * 1.19;
      }
    } else {
      const baseAmt = o.totalAmount || 0;
      if (isGross) {
        gross = baseAmt;
        net = baseAmt / 1.19;
      } else {
        net = baseAmt;
        gross = baseAmt * 1.19;
      }
    }
    totalRevenueNet += net;
    totalRevenueGross += gross;
  });

  const pendingOrdersCount = orders.filter(o => {
    const isPending = o.status === 'pending' || o.status === 'quote' || (o.status === 'invoice' && (o as any).payment_status !== 'beglichen');
    if (!isPending) return false;
    const targetDate = o.order_date || (o as any).created_at;
    return isDateInFilter(targetDate);
  }).length;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            {filterParam === 'invoices' ? (
              <><FileText className="text-accent" size={28} /> Rechnungen</>
            ) : filterParam === 'delivery' ? (
              <><Truck className="text-accent" size={28} /> Lieferscheine</>
            ) : (
              <><ShoppingBag className="text-accent" size={28} /> Verkäufe & Aufträge</>
            )}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {filterParam === 'invoices'
              ? 'Verwalten und überwachen Sie alle gestellten Kundenrechnungen und Zahlungseingänge.'
              : filterParam === 'delivery'
                ? 'Verwalten Sie alle Lieferscheine, Sendungsverfolgungen und Speditionsdaten.'
                : 'Verwalten Sie alle Kundenbestellungen, Rechnungen und Verkaufsaufträge.'
            }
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
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Gesamteinnahmen (Netto) {timeFilter !== 'all' && <span style={{ color: 'var(--accent-primary)', textTransform: 'none', fontWeight: 600 }}>• {getTimeFilterLabel()}</span>}
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--accent-primary)' }}>
            {(Math.round(((totalRevenueNet || 0) + Number.EPSILON) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
          </div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Gesamteinnahmen (Brutto) {timeFilter !== 'all' && <span style={{ color: 'var(--success)', textTransform: 'none', fontWeight: 600 }}>• {getTimeFilterLabel()}</span>}
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--success)' }}>
            {(Math.round(((totalRevenueGross || 0) + Number.EPSILON) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
          </div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {filterParam === 'invoices' ? 'Offene Rechnungen' : 'Offene Aufträge'} {timeFilter !== 'all' && <span style={{ color: 'var(--warning)', textTransform: 'none', fontWeight: 600 }}>• {getTimeFilterLabel()}</span>}
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--warning)' }}>
            {pendingOrdersCount}
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="card" style={{ padding: '16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ position: 'relative', minWidth: '260px', flex: '1 1 260px', maxWidth: '340px' }}>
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

        {/* Zeitfilter für Verkäufe (Tage, Wochen, Monate) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Quick-Pill Buttons */}
          <div style={{ display: 'inline-flex', background: 'rgba(255, 255, 255, 0.04)', borderRadius: '8px', padding: '3px', border: '1px solid var(--border-color)', gap: '2px' }}>
            {[
              { id: 'all', label: 'Alle' },
              { id: 'today', label: 'Heute' },
              { id: 'this_week', label: 'Diese Woche' },
              { id: 'this_month', label: 'Dieser Monat' }
            ].map(pill => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTimeFilter(pill.id as any)}
                style={{
                  padding: '5px 10px',
                  fontSize: '12px',
                  fontWeight: timeFilter === pill.id ? 600 : 400,
                  borderRadius: '6px',
                  border: 'none',
                  background: timeFilter === pill.id ? 'var(--accent-primary)' : 'transparent',
                  color: timeFilter === pill.id ? '#ffffff' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Zeitraum Dropdown (Tage, Wochen, Monate, Freier Zeitraum) */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Calendar size={15} style={{ position: 'absolute', left: '10px', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
            <select
              className="form-control"
              value={timeFilter}
              onChange={e => setTimeFilter(e.target.value as any)}
              style={{ paddingLeft: '32px', fontSize: '13px', minWidth: '170px' }}
            >
              <option value="all">Alle Zeiträume</option>
              <optgroup label="Tage">
                <option value="today">Heute</option>
                <option value="yesterday">Gestern</option>
                <option value="specific_day">Bestimmter Tag...</option>
              </optgroup>
              <optgroup label="Wochen">
                <option value="this_week">Diese Woche</option>
                <option value="last_week">Letzte Woche</option>
              </optgroup>
              <optgroup label="Monate">
                <option value="this_month">Dieser Monat</option>
                <option value="last_month">Letzter Monat</option>
                <option value="specific_month">Bestimmter Monat...</option>
              </optgroup>
              <optgroup label="Freier Zeitraum">
                <option value="custom">Von - Bis...</option>
              </optgroup>
            </select>
          </div>

          {timeFilter === 'specific_day' && (
            <input
              type="date"
              className="form-control"
              value={filterDay}
              onChange={e => setFilterDay(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 10px', width: '140px' }}
            />
          )}

          {timeFilter === 'specific_month' && (
            <input
              type="month"
              className="form-control"
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 10px', width: '150px' }}
            />
          )}

          {timeFilter === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="date"
                className="form-control"
                placeholder="Von"
                value={filterFrom}
                onChange={e => setFilterFrom(e.target.value)}
                style={{ fontSize: '12px', padding: '6px 8px', width: '135px' }}
              />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>bis</span>
              <input
                type="date"
                className="form-control"
                placeholder="Bis"
                value={filterTo}
                onChange={e => setFilterTo(e.target.value)}
                style={{ fontSize: '12px', padding: '6px 8px', width: '135px' }}
              />
            </div>
          )}

          {timeFilter !== 'all' && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setTimeFilter('all');
                setFilterDay('');
                setFilterMonth('');
                setFilterFrom('');
                setFilterTo('');
              }}
              style={{ padding: '6px 10px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
              title="Zeitfilter zurücksetzen"
            >
              <X size={14} /> Zurücksetzen
            </button>
          )}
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
                        {filterParam === 'invoices' ? 'Rechnungsbetrag (Brutto)' : 'Gesamt (Brutto)'} {getSortIcon('totalAmount')}
                      </div>
                    </th>
                    <th style={{ padding: '14px 16px', textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('payment_status' as any)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                        Zahlungsstatus {getSortIcon('payment_status' as any)}
                      </div>
                    </th>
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
                  <td colSpan={filterParam === 'delivery' ? 7 : 8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Lade Aufträge...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={filterParam === 'delivery' ? 7 : 8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Keine Verkaufsaufträge gefunden.
                  </td>
                </tr>
              ) : (
                filteredOrders.map(order => (
                  <tr key={order.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <td style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                      {filterParam === 'delivery' ? (
                        <div>
                          <div>{(order as any).delivery_note_number || `LS-${order.id.slice(0, 8).toUpperCase()}`}</div>
                          {(order as any).invoice_number && (
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, marginTop: '2px' }}>
                              Rechnung: {(order as any).invoice_number}
                            </div>
                          )}
                          {getContractNumber(order) && (
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, marginTop: '1px' }}>
                              Vertrag: {getContractNumber(order)}
                            </div>
                          )}
                        </div>
                      ) : (
                        order.is_storno ? (
                          <div>
                            <div style={{ color: 'var(--danger)', fontWeight: 700 }}>{(order as any).invoice_number || (order as any).storno_number}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, marginTop: '1px' }}>
                              Storno zu: {order.originalOrder?.invoice_number || 'Rechnung'}
                            </div>
                            <div style={{ marginTop: '3px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                              <span 
                                style={{ 
                                  display: 'inline-flex', 
                                  alignItems: 'center', 
                                  gap: '3px', 
                                  fontSize: '10px', 
                                  background: 'rgba(239, 68, 68, 0.15)', 
                                  color: 'var(--danger)', 
                                  padding: '2px 6px', 
                                  borderRadius: '4px', 
                                  fontWeight: 600 
                                }}
                              >
                                <FileX size={10} /> Stornorechnung
                              </span>
                            </div>
                          </div>
                        ) : (order as any).invoice_number ? (
                          <div>
                            <div>{(order as any).invoice_number}</div>
                            {order.storno_number && (
                              <div style={{ fontSize: '11px', color: 'var(--danger)', fontWeight: 600, marginTop: '2px' }}>
                                Stornonr.: {order.storno_number}
                              </div>
                            )}
                            {order.reissue_planned && !order.reissued_invoice_id && (
                              <div style={{ fontSize: '10px', color: '#f59e0b', fontWeight: 600, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                <Clock size={10} /> Neuausstellung vorgemerkt
                              </div>
                            )}
                            {order.reissued_invoice_id && (
                              <div style={{ fontSize: '10px', color: 'var(--success)', fontWeight: 600, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                <CheckCircle size={10} /> Neu ausgestellt
                              </div>
                            )}
                            {getContractNumber(order) && (
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, marginTop: '1px' }}>
                                Vertrag: {getContractNumber(order)}
                              </div>
                            )}
                            <div style={{ marginTop: '3px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                              <span 
                                title="ZUGFeRD 2.5.2 / Factur-X 1.09.2 (Profil EN 16931) konform" 
                                style={{ 
                                  display: 'inline-flex', 
                                  alignItems: 'center', 
                                  gap: '3px', 
                                  fontSize: '10px', 
                                  background: 'rgba(16, 185, 129, 0.15)', 
                                  color: 'var(--success)', 
                                  padding: '2px 6px', 
                                  borderRadius: '4px', 
                                  fontWeight: 600 
                                }}
                              >
                                <CheckCircle size={10} /> ZUGFeRD 2.5
                              </span>
                              {((order as any).down_payment && Number((order as any).down_payment) > 0) ? (
                                <span 
                                  title={`Teilrechnung (Geleistete Anzahlung: ${Number((order as any).down_payment).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €)`}
                                  style={{ 
                                    display: 'inline-flex', 
                                    alignItems: 'center', 
                                    fontSize: '10px', 
                                    background: 'rgba(56, 189, 248, 0.15)', 
                                    color: '#38bdf8', 
                                    padding: '2px 6px', 
                                    borderRadius: '4px', 
                                    fontWeight: 600 
                                  }}
                                >
                                  Teilrechnung
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div>{`#${order.id.slice(0, 8).toUpperCase()}`}</div>
                            {getContractNumber(order) && (
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, marginTop: '1px' }}>
                                Vertrag: {getContractNumber(order)}
                              </div>
                            )}
                          </div>
                        )
                      )}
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
                      {filterParam === 'delivery' && (order as any).delivery_note_date
                        ? new Date((order as any).delivery_note_date).toLocaleDateString('de-DE')
                        : new Date(order.order_date).toLocaleDateString('de-DE')
                      }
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
                          {order.items?.map(it => `${getItemDisplayName(it, it.product)} (${it.quantity}x)`).join(', ')}
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 600 }}>
                          {(() => {
                            const dp = (order as any).down_payment || 0;
                            const isGross = (order as any).is_gross_prices;
                            let sumNet = 0;
                            if (order.items && order.items.length > 0) {
                              order.items.forEach((item: any) => {
                                const disc = item.discount_percent || 0;
                                sumNet += item.unit_price * item.quantity * (1 - disc / 100);
                              });
                            } else {
                              sumNet = order.totalAmount || 0;
                            }
                            const gross = isGross ? sumNet : (sumNet * 1.19);
                            const finalGross = Math.max(0, gross - dp);

                            return (
                              <div>
                                <div>€{finalGross.toFixed(2)}</div>
                                {dp > 0 && (
                                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, marginTop: '2px' }}>
                                    (Gesamt €{gross.toFixed(2)} | -€{dp.toFixed(2)} Anz.)
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        {filterParam !== 'delivery' && (
                          <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                            {(() => {
                              const isPaid = (order as any).payment_status === 'beglichen' || order.status === 'paid';
                              const isAngezahlt = (order as any).payment_status === 'angezahlt' || (order as any).payment_status === 'anzahlung' || (!isPaid && (order as any).down_payment && Number((order as any).down_payment) > 0);
                              const dpVal = Number((order as any).down_payment) || 0;
                              const pDate = (order as any).payment_date ? new Date((order as any).payment_date).toLocaleDateString('de-DE') : null;
                              const currentVal = isPaid ? 'beglichen' : isAngezahlt ? 'angezahlt' : 'offen';

                              return (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                  <select
                                    value={currentVal}
                                    onChange={(e) => handleUpdatePaymentStatus(order.id, e.target.value)}
                                    style={{
                                      background: isPaid ? 'rgba(16, 185, 129, 0.15)' :
                                                  isAngezahlt ? 'rgba(234, 179, 8, 0.2)' :
                                                  'rgba(239, 68, 68, 0.12)',
                                      color: isPaid ? 'var(--success)' :
                                             isAngezahlt ? '#eab308' :
                                             'var(--danger)',
                                      border: isPaid ? '1px solid rgba(16, 185, 129, 0.3)' :
                                              isAngezahlt ? '1px solid rgba(234, 179, 8, 0.45)' :
                                              '1px solid rgba(239, 68, 68, 0.25)',
                                      borderRadius: '20px',
                                      padding: '4px 10px',
                                      fontSize: '11px',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      outline: 'none',
                                      textAlign: 'center'
                                    }}
                                    title={dpVal > 0 ? `Angezahlt: €${dpVal.toFixed(2)}` : `Zahlungsstatus ändern`}
                                  >
                                    <option value="offen" style={{ background: '#1e293b', color: 'var(--danger)' }}>Offen</option>
                                    <option value="angezahlt" style={{ background: '#1e293b', color: '#eab308' }}>Angezahlt</option>
                                    <option value="beglichen" style={{ background: '#1e293b', color: 'var(--success)' }}>Beglichen</option>
                                  </select>
                                  {isAngezahlt && dpVal > 0 && (
                                    <div style={{ fontSize: '10px', color: '#eab308', marginTop: '2px', fontWeight: 600 }}>
                                      €{dpVal.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                  )}
                                  {pDate && (
                                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '1px' }}>
                                      am {pDate}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                        )}
                        <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                          {order.is_storno ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                              <span 
                                style={{ 
                                  display: 'inline-block',
                                  background: 'rgba(239, 68, 68, 0.15)', 
                                  border: '1px solid rgba(239, 68, 68, 0.35)', 
                                  borderRadius: '20px', 
                                  color: 'var(--danger)', 
                                  padding: '4px 12px', 
                                  fontSize: '12px', 
                                  fontWeight: 600 
                                }}
                              >
                                Stornorechnung
                              </span>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                              <select 
                                value={((order as any).payment_status === 'angezahlt' && order.status === 'invoice') ? 'angezahlt' : order.status}
                                onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                                disabled={order.status === 'storniert'}
                                style={{ 
                                  background: order.status === 'paid' ? 'rgba(16, 185, 129, 0.15)' :
                                              order.status === 'completed' ? 'rgba(16, 185, 129, 0.2)' :
                                              order.status === 'pending' ? 'rgba(245, 158, 11, 0.15)' :
                                              ((order as any).payment_status === 'angezahlt' && order.status === 'invoice') ? 'rgba(234, 179, 8, 0.2)' :
                                              order.status === 'invoice' ? 'rgba(56, 189, 248, 0.15)' :
                                              order.status === 'storniert' ? 'rgba(239, 68, 68, 0.15)' :
                                              order.status === 'quote' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.5)',
                                  border: ((order as any).payment_status === 'angezahlt' && order.status === 'invoice') ? '1px solid rgba(234, 179, 8, 0.45)' : '1px solid var(--border-color)', 
                                  borderRadius: '20px', 
                                  color: order.status === 'paid' ? 'var(--success)' :
                                         order.status === 'completed' ? 'var(--success)' :
                                         order.status === 'pending' ? 'var(--warning)' :
                                         ((order as any).payment_status === 'angezahlt' && order.status === 'invoice') ? '#eab308' :
                                         order.status === 'invoice' ? '#38bdf8' :
                                         order.status === 'storniert' ? 'var(--danger)' :
                                         order.status === 'quote' ? 'var(--text-primary)' : 'var(--text-secondary)',
                                  padding: '4px 12px', 
                                  fontSize: '12px', 
                                  fontWeight: 600, 
                                  cursor: order.status === 'storniert' ? 'default' : 'pointer', 
                                  outline: 'none'
                                }}
                              >
                                <option value="quote">Angebot</option>
                                <option value="pending">In Bearbeitung</option>
                                <option value="invoice">Rechnung</option>
                                <option value="angezahlt">Angezahlt</option>
                                <option value="paid">Bezahlt</option>
                                <option value="completed">Lieferschein</option>
                                <option value="storniert">Storniert</option>
                              </select>
                              {order.status === 'storniert' && order.reissue_planned && !order.reissued_invoice_id && (
                                <span 
                                  style={{ 
                                    display: 'inline-flex', 
                                    alignItems: 'center', 
                                    gap: '3px',
                                    marginTop: '4px', 
                                    fontSize: '10px', 
                                    background: 'rgba(245, 158, 11, 0.15)', 
                                    color: 'var(--warning)', 
                                    padding: '2px 8px', 
                                    borderRadius: '10px', 
                                    fontWeight: 600 
                                  }}
                                  title={order.reissue_planned_date ? `Geplant für ${new Date(order.reissue_planned_date).toLocaleDateString('de-DE')}` : 'Neuausstellung vorgemerkt'}
                                >
                                  <Clock size={10} /> Neuausstellung {order.reissue_planned_date ? new Date(order.reissue_planned_date).toLocaleDateString('de-DE') : 'vorgemerkt'}
                                </span>
                              )}
                              {order.reissued_invoice_id && (
                                <span 
                                  style={{ 
                                    display: 'inline-flex', 
                                    alignItems: 'center', 
                                    gap: '3px',
                                    marginTop: '4px', 
                                    fontSize: '10px', 
                                    background: 'rgba(16, 185, 129, 0.15)', 
                                    color: 'var(--success)', 
                                    padding: '2px 8px', 
                                    borderRadius: '10px', 
                                    fontWeight: 600 
                                  }}
                                >
                                  <CheckCircle size={10} /> Neu ausgestellt
                                </span>
                              )}
                            </div>
                          )}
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
                        {!(order as any).invoice_number && order.status !== 'completed' && !order.is_storno && (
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
                          onClick={() => {
                            if (filterParam === 'delivery') {
                              handlePrintDeliveryNote(order);
                            } else {
                              handlePrint(order);
                            }
                          }}
                          title={filterParam === 'delivery' ? "Lieferschein drucken" : order.is_storno ? "Stornorechnung drucken" : ((order as any).invoice_number ? (((order as any).down_payment && Number((order as any).down_payment) > 0) ? "Teilrechnung drucken" : "Rechnung drucken") : "Angebot/Auftrag drucken")}
                        >
                          <Printer size={16} />
                        </button>
                        {filterParam !== 'delivery' && ((order as any).invoice_number || order.status === 'invoice' || order.status === 'paid' || order.is_storno) && (
                          <>
                            <button 
                              className="btn-icon"
                              style={{ color: '#10b981', background: 'rgba(16, 185, 129, 0.12)' }}
                              onClick={() => handleDownloadZUGFeRD(order)}
                              title={order.is_storno ? "ZUGFeRD-Stornorechnung herunterladen" : ((order as any).down_payment && Number((order as any).down_payment) > 0) ? "ZUGFeRD-Teilrechnung herunterladen" : "ZUGFeRD-Rechnung herunterladen"}
                            >
                              <Download size={16} />
                            </button>
                            <button 
                              className="btn-icon"
                              style={{ color: '#38bdf8', background: 'rgba(56, 189, 248, 0.12)' }}
                              onClick={() => handlePreviewPdf(order)}
                              title={order.is_storno ? "Stornorechnung als PDF anzeigen" : ((order as any).down_payment && Number((order as any).down_payment) > 0) ? "Teilrechnung als PDF anzeigen" : "Rechnung als PDF anzeigen"}
                            >
                              <Eye size={16} />
                            </button>
                            <button 
                              className="btn-icon"
                              style={{ color: '#F7931A', background: 'rgba(247, 147, 26, 0.1)' }}
                              onClick={() => handleDownloadXml(order)}
                              title="XML herunterladen"
                            >
                              <FileCode size={16} />
                            </button>
                            <button 
                              className="btn-icon"
                              style={{ color: '#a855f7', background: 'rgba(168, 85, 247, 0.12)' }}
                              onClick={() => handleOpenEmailModal(order)}
                              title={order.is_storno ? "Stornorechnung per E-Mail versenden" : ((order as any).down_payment && Number((order as any).down_payment) > 0) ? "Teilrechnung per E-Mail versenden" : "Rechnung per E-Mail versenden"}
                            >
                              <Mail size={16} />
                            </button>
                          </>
                        )}
                        {/* Storno erstellen: für ausgestellte Rechnungen oder Rechnungs-/Bezahlt-Status */}
                        {(((order as any).invoice_number) || order.status === 'invoice' || order.status === 'paid' || (filterParam === 'invoices' && !order.is_storno)) && order.status !== 'storniert' && !order.is_storno && (
                          <button 
                            className="btn"
                            style={{ 
                              color: '#ef4444', 
                              background: 'rgba(239, 68, 68, 0.15)', 
                              border: '1px solid rgba(239, 68, 68, 0.35)', 
                              borderRadius: '6px', 
                              padding: '4px 8px', 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              gap: '4px', 
                              fontSize: '11px', 
                              fontWeight: 600,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                            onClick={() => handleOpenStornoModal(order)}
                            title="Stornorechnung erstellen"
                          >
                            <RotateCcw size={13} />
                            <span>Storno</span>
                          </button>
                        )}
                        {/* Neuausstellung durchführen: für stornierte Rechnungen mit Vormerkung */}
                        {order.status === 'storniert' && order.reissue_planned && !order.reissued_invoice_id && !order.is_storno && (
                          <button 
                            className="btn"
                            style={{ 
                              color: '#38bdf8', 
                              background: 'rgba(56, 189, 248, 0.15)', 
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                            onClick={() => handleOpenReissueModal(order)}
                            title="Rechnung jetzt neu ausstellen"
                          >
                            <PlusCircle size={13} />
                            <span>Neu ausstellen</span>
                          </button>
                        )}
                        {filterParam !== 'delivery' && !order.is_storno && (
                          <button 
                            style={{ background: 'none', border: 'none', color: '#10b981', cursor: 'pointer', opacity: 0.8 }}
                            onClick={() => handlePrintDeliveryNote(order)}
                            title="Lieferschein drucken"
                          >
                            <Truck size={16} />
                          </button>
                        )}
                        {/* Delete button nur für reine Entwürfe/Aufträge (GoBD-Schutz: Rechnungen dürfen nicht gelöscht werden) */}
                        {!order.invoice_number && order.status !== 'paid' && order.status !== 'invoice' && filterParam !== 'invoices' && !order.is_storno && (
                          <button 
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.8 }}
                            onClick={() => handleDeleteOrder(order)}
                            title="Auftrag löschen"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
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
            <h2 style={{ marginBottom: '20px' }}>
              {editingOrder ? `Verkaufseintrag bearbeiten (#${editingOrder.id.slice(0, 8).toUpperCase()})` : 'Neuen Kundenauftrag anlegen'}
            </h2>

            {editingOrder && ((editingOrder as any).invoice_number || editingOrder.status === 'invoice' || editingOrder.status === 'paid') && (
              <div style={{
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                      <CheckCircle size={16} /> E-Rechnung: ZUGFeRD 2.5.2 / Profil EN 16931
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                      Rechnungs-Nr.: <strong>{(editingOrder as any).invoice_number || `RE-${editingOrder.id.slice(0, 8).toUpperCase()}`}</strong> • Standardkonform PDF/A-3b & CII XML
                    </div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={() => handleDownloadZUGFeRD(editingOrder)}
                    style={{ fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'var(--success)', color: '#fff', border: 'none', padding: '8px 10px' }}
                  >
                    <Download size={13} /> ZUGFeRD-Rechnung herunterladen
                  </button>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={() => handlePreviewPdf(editingOrder)}
                    style={{ fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.4)', padding: '8px 10px' }}
                  >
                    <Eye size={13} /> Rechnung als PDF anzeigen
                  </button>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={() => handleDownloadXml(editingOrder)}
                    style={{ fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'rgba(247, 147, 26, 0.15)', color: '#F7931A', border: '1px solid rgba(247, 147, 26, 0.3)', padding: '8px 10px' }}
                  >
                    <FileCode size={13} /> XML herunterladen
                  </button>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={() => handleOpenEmailModal(editingOrder)}
                    style={{ fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', border: '1px solid rgba(168, 85, 247, 0.3)', padding: '8px 10px' }}
                  >
                    <Mail size={13} /> Rechnung per E-Mail versenden
                  </button>
                  {editingOrder.status !== 'storniert' && !editingOrder.is_storno && (
                    <button 
                      type="button" 
                      className="btn" 
                      onClick={() => {
                        const ord = editingOrder;
                        setIsModalOpen(false);
                        handleOpenStornoModal(ord);
                      }}
                      style={{ fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.4)', padding: '8px 10px', cursor: 'pointer' }}
                    >
                      <RotateCcw size={13} /> Stornorechnung erstellen
                    </button>
                  )}
                </div>
              </div>
            )}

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
                      if (val === 'angezahlt') {
                        setPaymentStatus('angezahlt');
                        if (!paymentDate) {
                          setPaymentDate(new Date().toISOString().split('T')[0]);
                        }
                      } else if (val === 'paid') {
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
                    <option value="angezahlt">Angezahlt</option>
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

              {(orderStatus === 'invoice' || orderStatus === 'paid' || orderStatus === 'angezahlt') && (
                <div style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '12px', padding: '16px', marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                      <DollarSign size={16} color="var(--success)" /> Zahlungseingang & Teilzahlungen
                    </h4>
                    {(paymentStatus === 'angezahlt' || paymentStatus === 'anzahlung') && (
                      <span className="badge" style={{ background: 'rgba(234, 179, 8, 0.2)', color: '#eab308', border: '1px solid rgba(234, 179, 8, 0.45)', fontSize: '11px', padding: '2px 8px', fontWeight: 600 }}>
                        Angezahlt
                      </span>
                    )}
                    {paymentStatus === 'beglichen' && (
                      <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '11px', padding: '2px 8px', fontWeight: 600 }}>
                        Beglichen
                      </span>
                    )}
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Zahlungsstatus</label>
                      <select 
                        className="form-control" 
                        value={paymentStatus === 'anzahlung' ? 'angezahlt' : paymentStatus} 
                        onChange={e => {
                          const val = e.target.value;
                          setPaymentStatus(val);
                          if ((val === 'beglichen' || val === 'angezahlt') && !paymentDate) {
                            setPaymentDate(new Date().toISOString().split('T')[0]);
                          }
                          if (val === 'beglichen') {
                            setOrderStatus('paid');
                          } else if (val === 'angezahlt' || val === 'offen') {
                            if (orderStatus === 'paid') setOrderStatus('invoice');
                          }
                        }}
                      >
                        <option value="offen">Offen</option>
                        <option value="angezahlt">Angezahlt</option>
                        <option value="beglichen">Beglichen</option>
                      </select>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Zahlungsdatum</label>
                      <input 
                        type="date" 
                        className="form-control" 
                        value={paymentDate} 
                        onChange={e => setPaymentDate(e.target.value)} 
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Teilzahlung / Anzahlung (€)</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        min="0"
                        className="form-control" 
                        placeholder="0.00" 
                        value={downPayment} 
                        onChange={e => {
                          const val = e.target.value;
                          setDownPayment(val);
                          const num = parseFloat(val) || 0;
                          if (num > 0 && paymentStatus === 'offen') {
                            setPaymentStatus('angezahlt');
                            if (!paymentDate) {
                              setPaymentDate(new Date().toISOString().split('T')[0]);
                            }
                          } else if (num === 0 && (paymentStatus === 'angezahlt' || paymentStatus === 'anzahlung')) {
                            setPaymentStatus('offen');
                          }
                        }} 
                        style={{ fontSize: '14px', fontWeight: 600, textAlign: 'right' }}
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ display: 'block', marginBottom: '6px' }}>Zahlungsbeleg (PDF/Bild)</label>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <div style={{ flex: 1 }}>
                        <DropZone
                          variant="compact"
                          accept="application/pdf,image/*"
                          disabled={isUploading}
                          isUploading={isUploading}
                          uploadingText="Lädt hoch..."
                          onFilesSelected={files => uploadReceiptFile(files[0])}
                          label="Beleg hier ablegen oder klicken"
                        />
                      </div>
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
                        <option key={p.id} value={p.id}>{p.name} (Artikel-Nr.: {p.sku})</option>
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
                        const itemName = getCleanItemName(item, prod);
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

              {/* Down Payment Field (only shown for non-invoices, invoices have it in Zahlungseingang) */}
              {orderStatus !== 'invoice' && orderStatus !== 'paid' && (
                <div style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', alignItems: 'center' }}>
                    <div>
                      <label style={{ fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)', marginBottom: '4px' }}>
                        <CreditCard size={16} color="var(--accent-primary)" /> Geleistete Anzahlung (€)
                      </label>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        Wird automatisch vom Rechnungsbetrag abgezogen
                      </span>
                    </div>
                    <div>
                      <input 
                        type="number" 
                        step="0.01" 
                        min="0"
                        className="form-control" 
                        placeholder="0.00" 
                        value={downPayment} 
                        onChange={e => setDownPayment(e.target.value)} 
                        style={{ fontSize: '14px', fontWeight: 600, textAlign: 'right' }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Total Summary */}
              <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', padding: '16px', borderRadius: '12px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: (parseFloat(downPayment) || 0) > 0 ? '8px' : 0 }}>
                  <span style={{ color: (parseFloat(downPayment) || 0) > 0 ? 'var(--text-secondary)' : 'var(--text-primary)', fontWeight: (parseFloat(downPayment) || 0) > 0 ? 400 : 600 }}>
                    Gesamtsumme ({isGrossPrices ? 'Brutto' : 'Netto'}):
                  </span>
                  <span style={{ fontSize: (parseFloat(downPayment) || 0) > 0 ? '15px' : '20px', fontWeight: (parseFloat(downPayment) || 0) > 0 ? 600 : 700, color: (parseFloat(downPayment) || 0) > 0 ? 'var(--text-primary)' : 'var(--accent-primary)' }}>
                    €{calculateTotalOrderValue().toFixed(2)}
                  </span>
                </div>
                {(parseFloat(downPayment) || 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', color: 'var(--success)' }}>
                    <span style={{ fontSize: '13px' }}>Abzüglich Anzahlung:</span>
                    <span style={{ fontSize: '15px', fontWeight: 600 }}>-€{(parseFloat(downPayment) || 0).toFixed(2)}</span>
                  </div>
                )}
                {(parseFloat(downPayment) || 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                    <span style={{ fontWeight: 700, fontSize: '15px' }}>Fälliger Rechnungsbetrag ({isGrossPrices ? 'Brutto' : 'Netto'}):</span>
                    <span style={{ fontSize: '22px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                      €{calculateFinalInvoiceAmount().toFixed(2)}
                    </span>
                  </div>
                )}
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

      {emailModalOrder && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          padding: '20px', zIndex: 100001
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '520px', position: 'relative' }}>
            <button 
              onClick={() => setEmailModalOrder(null)}
              style={{ position: 'absolute', right: '16px', top: '16px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h3 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px' }}>
              <Mail size={18} style={{ color: 'var(--accent-primary)' }} /> Rechnung per E-Mail versenden
            </h3>

            <div style={{ marginBottom: '16px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '6px', padding: '10px 12px', fontSize: '12px' }}>
              <strong>Standard-Anhang:</strong> Rechnung_{(emailModalOrder as any).invoice_number || emailModalOrder.id}_ZUGFeRD.pdf (ZUGFeRD 2.5 / Factur-X Profil EN 16931)
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600 }}>Empfänger-E-Mail</label>
              <input 
                type="email" 
                className="form-control" 
                value={emailRecipient} 
                onChange={e => setEmailRecipient(e.target.value)} 
                placeholder="kunde@beispiel.de"
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600 }}>Betreff</label>
              <input 
                type="text" 
                className="form-control" 
                value={emailSubject} 
                onChange={e => setEmailSubject(e.target.value)} 
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600 }}>Nachricht</label>
              <textarea 
                className="form-control" 
                rows={5} 
                value={emailMessage} 
                onChange={e => setEmailMessage(e.target.value)} 
                style={{ resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setEmailModalOrder(null)}
                disabled={isSendingEmail}
              >
                Abbrechen
              </button>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={handleSendEmail}
                disabled={isSendingEmail}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                {isSendingEmail ? 'Wird versendet...' : <><Mail size={14} /> E-Mail jetzt versenden</>}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Storno-Modal: Rechtssichere Stornorechnung erstellen */}
      {isStornoModalOpen && stornoTargetOrder && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          padding: '20px', zIndex: 100002
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '560px', position: 'relative' }}>
            <button 
              onClick={() => setIsStornoModalOpen(false)}
              style={{ position: 'absolute', right: '16px', top: '16px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>

            <h3 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', color: 'var(--danger)' }}>
              <RotateCcw size={20} /> Stornorechnung erstellen
            </h3>

            {/* Übersicht zur Originalrechnung */}
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: '8px',
              padding: '14px 16px',
              marginBottom: '18px',
              fontSize: '12px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Originalrechnung:</span>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                    {stornoTargetOrder.invoice_number}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Kunde:</span>
                  <div style={{ fontWeight: 600 }}>
                    {stornoTargetOrder.customer?.company_name || stornoTargetOrder.customer?.contact_person}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Rechnungsbetrag:</span>
                  <div style={{ fontWeight: 600 }}>
                    €{stornoTargetOrder.totalAmount?.toFixed(2)}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Rechnungsdatum:</span>
                  <div>
                    {stornoTargetOrder.invoice_date 
                      ? new Date(stornoTargetOrder.invoice_date).toLocaleDateString('de-DE')
                      : new Date(stornoTargetOrder.order_date).toLocaleDateString('de-DE')
                    }
                  </div>
                </div>
              </div>
              <div style={{ borderTop: '1px solid rgba(239, 68, 68, 0.2)', paddingTop: '8px', color: 'var(--text-secondary)', display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                <AlertTriangle size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                <span>
                  Die Originalrechnung bleibt unveränderbar archiviert. Es wird eine neue, fortlaufende Stornorechnung mit negativem Rechnungsbetrag generiert.
                </span>
              </div>
            </div>

            <form onSubmit={handleExecuteStorno}>
              {/* Grund der Stornierung */}
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Grund der Stornierung <span style={{ color: 'var(--danger)' }}>*</span>
                </label>
                <select
                  className="form-control"
                  value={stornoReason}
                  onChange={e => setStornoReason(e.target.value)}
                  required
                >
                  <option value="Fehlerhafte Rechnungsadresse">Fehlerhafte Rechnungsadresse / Firmendaten</option>
                  <option value="Preis- / Rabattkorrektur">Preis- oder Rabattkorrektur</option>
                  <option value="Falsche Artikel / Mengen">Falsche Artikel / abweichende Mengen</option>
                  <option value="Kundenreklamation / Rückabwicklung">Kundenreklamation / Vertragsrücktritt</option>
                  <option value="Doppelte Rechnungsstellung">Doppelte Rechnungsstellung</option>
                  <option value="Sonstige Korrektur">Sonstige Korrektur (bitte angeben)</option>
                </select>
              </div>

              {stornoReason === 'Sonstige Korrektur' && (
                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Individuelle Begründung</label>
                  <input
                    type="text"
                    className="form-control"
                    value={stornoCustomReason}
                    onChange={e => setStornoCustomReason(e.target.value)}
                    placeholder="Grund präzise beschreiben..."
                    required
                  />
                </div>
              )}

              {/* Interne Notiz */}
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>Interne Notiz (optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={stornoNotes}
                  onChange={e => setStornoNotes(e.target.value)}
                  placeholder="Interne Anmerkungen zur Nachvollziehbarkeit..."
                  style={{ resize: 'vertical' }}
                />
              </div>

              {/* Vormerkung Neuausstellung */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '12px 14px',
                marginBottom: '20px'
              }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0, fontWeight: 600, fontSize: '13px' }}>
                  <input
                    type="checkbox"
                    checked={stornoReissuePlanned}
                    onChange={e => setStornoReissuePlanned(e.target.checked)}
                    style={{ width: '16px', height: '16px' }}
                  />
                  <span>Spätere Neuausstellung vormerken</span>
                </label>
                {stornoReissuePlanned && (
                  <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                    <label style={{ fontSize: '12px', fontWeight: 500, display: 'block', marginBottom: '4px' }}>
                      Geplantes Neuausstellungsdatum:
                    </label>
                    <input
                      type="date"
                      className="form-control"
                      value={stornoReissueDate}
                      onChange={e => setStornoReissueDate(e.target.value)}
                      style={{ maxWidth: '200px' }}
                    />
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Die Originalrechnung wird zur späteren Neuausstellung vorgemerkt. Vor der Erstellung können Daten wie Anschrift oder Leistungsdatum geprüft werden.
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsStornoModalOpen(false)}
                  disabled={stornoSubmitting}
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="btn"
                  disabled={stornoSubmitting}
                  style={{ background: 'var(--danger)', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {stornoSubmitting ? 'Erstelle Stornorechnung...' : <><FileX size={15} /> Stornorechnung verbindlich erstellen</>}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Neuausstellungs-Modal: Rechnung nach Stornierung neu ausstellen */}
      {isReissueModalOpen && reissueTargetOrder && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          padding: '20px', zIndex: 100003
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
            <button 
              onClick={() => setIsReissueModalOpen(false)}
              style={{ position: 'absolute', right: '16px', top: '16px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>

            <h3 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', color: 'var(--accent-primary)' }}>
              <PlusCircle size={20} /> Rechnung neu ausstellen
            </h3>

            <div style={{
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '8px',
              padding: '12px 14px',
              marginBottom: '18px',
              fontSize: '12px'
            }}>
              <div>
                <strong>Bezug zur stornierten Rechnung:</strong> {reissueTargetOrder.invoice_number}
                {reissueTargetOrder.storno_number ? ` (Stornobeleg: ${reissueTargetOrder.storno_number})` : ''}
              </div>
              {reissueTargetOrder.cancellation_reason && (
                <div style={{ marginTop: '3px', color: 'var(--text-secondary)' }}>
                  Stornierungsgrund: {reissueTargetOrder.cancellation_reason}
                </div>
              )}
              <div style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
                Es wird ein eigenständiger neuer Verkaufseintrag mit neuen Rechnungs- und Leistungsdaten erstellt.
              </div>
            </div>

            <form onSubmit={handleExecuteReissue}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Neues Rechnungsdatum</label>
                  <input
                    type="date"
                    className="form-control"
                    value={reissueDate}
                    onChange={e => setReissueDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>Tatsächliches Leistungs-/Lieferdatum</label>
                  <input
                    type="date"
                    className="form-control"
                    value={reissueDeliveryDate}
                    onChange={e => setReissueDeliveryDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Positionen prüfen */}
              <div style={{ marginBottom: '18px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>
                  Rechnungspositionen zur Übernahme:
                </div>
                <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255, 255, 255, 0.04)', borderBottom: '1px solid var(--border-color)' }}>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Bezeichnung</th>
                        <th style={{ padding: '8px 10px', textAlign: 'center', width: '80px' }}>Menge</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right', width: '100px' }}>Einzelpreis €</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right', width: '70px' }}>Rabatt %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reissueItems.map((item, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                          <td style={{ padding: '8px 10px' }}>
                            <input
                              type="text"
                              className="form-control"
                              value={item.name_override || ''}
                              onChange={e => {
                                const val = e.target.value;
                                setReissueItems(prev => prev.map((it, i) => i === idx ? { ...it, name_override: val } : it));
                              }}
                              style={{ fontSize: '12px', padding: '4px 6px' }}
                            />
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <input
                              type="number"
                              min="1"
                              className="form-control"
                              value={item.quantity}
                              onChange={e => {
                                const val = parseInt(e.target.value) || 1;
                                setReissueItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: val } : it));
                              }}
                              style={{ fontSize: '12px', padding: '4px 6px', textAlign: 'center' }}
                            />
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <input
                              type="number"
                              step="0.01"
                              className="form-control"
                              value={item.unit_price}
                              onChange={e => {
                                const val = parseFloat(e.target.value) || 0;
                                setReissueItems(prev => prev.map((it, i) => i === idx ? { ...it, unit_price: val } : it));
                              }}
                              style={{ fontSize: '12px', padding: '4px 6px', textAlign: 'right' }}
                            />
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              className="form-control"
                              value={item.discount_percent || 0}
                              onChange={e => {
                                const val = parseFloat(e.target.value) || 0;
                                setReissueItems(prev => prev.map((it, i) => i === idx ? { ...it, discount_percent: val } : it));
                              }}
                              style={{ fontSize: '12px', padding: '4px 6px', textAlign: 'right' }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsReissueModalOpen(false)}
                  disabled={reissueSubmitting}
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={reissueSubmitting}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {reissueSubmitting ? 'Wird erstellt...' : <><PlusCircle size={15} /> Neuen Auftrag anlegen</>}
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
