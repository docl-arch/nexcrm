import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { Plus, ShoppingCart, Truck, Clipboard, Tag, Trash2, CheckCircle, ArrowRight, Search, ArrowUp, ArrowDown } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Manufacturer {
  id: string;
  name: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  cost: number;
  manufacturer_id?: string | null;
  manufacturer?: Manufacturer | null;
}

interface ProcurementItem {
  id: string;
  order_id?: string | null;
  manufacturer_id: string;
  manufacturer: Manufacturer;
  product_id: string;
  product: Product;
  purchase_price: number;
  quantity: number;
  shipping_method: string;
  status: string;
  comment?: string;
  pi_file?: string;
  ci_file?: string;
  pl_file?: string;
  payment_file?: string;
  order_date: string;
  arrival_date?: string | null;
  payment_date?: string | null;
  invoice_number?: string | null;
  shipping_cost?: number;
  other_cost?: number;
  bank_fee?: number;
}

const Procurement = () => {
  const location = useLocation();
  const isLogisticsMode = location.pathname.includes('/logistics');

  const [activeTab, setActiveTab] = useState<'items' | 'suppliers'>('items');

  useEffect(() => {
    if (isLogisticsMode) {
      setActiveTab('items');
    }
  }, [location.pathname]);
  const [procurements, setProcurements] = useState<ProcurementItem[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isProcurementModalOpen, setIsProcurementModalOpen] = useState(false);
  const [editingProcurement, setEditingProcurement] = useState<ProcurementItem | null>(null);

  // Procurement Form State
  const [selectedManufacturerId, setSelectedManufacturerId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [quantity, setQuantity] = useState('');

  // Multi-product state for new orders
  const [procurementItems, setProcurementItems] = useState<Array<{ product_id: string, name: string, quantity: number, purchase_price: number }>>([]);
  const [availableShippingMethods, setAvailableShippingMethods] = useState<string[]>(['Standard Versand', 'Express Luftfracht', 'Seefracht (LCL)', 'FedEx / DHL Express']);
  const [shippingMethod, setShippingMethod] = useState('Standard Versand');
  const [procurementStatus, setProcurementStatus] = useState('Bestellt');
  const [comment, setComment] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [arrivalDate, setArrivalDate] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [shippingCost, setShippingCost] = useState('0');
  const [otherCost, setOtherCost] = useState('0');
  const [bankFee, setBankFee] = useState('0');

  // Upload States
  const [piFile, setPiFile] = useState<string | null>(null);
  const [ciFile, setCiFile] = useState<string | null>(null);
  const [plFile, setPlFile] = useState<string | null>(null);
  const [paymentFile, setPaymentFile] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');

  const [uploadingPi, setUploadingPi] = useState(false);
  const [uploadingCi, setUploadingCi] = useState(false);
  const [uploadingPl, setUploadingPl] = useState(false);
  const [uploadingPayment, setUploadingPayment] = useState(false);

  // Supplier Form State
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Manufacturer | null>(null);
  const [supplierName, setSupplierName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierAddress, setSupplierAddress] = useState('');

  // Filter products by selected supplier/manufacturer
  const filteredProducts = selectedManufacturerId
    ? products.filter(p => p.manufacturer_id === selectedManufacturerId || p.manufacturer?.id === selectedManufacturerId)
    : [];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [procRes, manRes, prodRes, setRes] = await Promise.all([
        axios.get('http://localhost:3001/api/procurements'),
        axios.get('http://localhost:3001/api/manufacturers'),
        axios.get('http://localhost:3001/api/products'),
        axios.get('http://localhost:3001/api/settings')
      ]);
      setProcurements(procRes.data);
      setManufacturers(manRes.data);
      setProducts(prodRes.data);
      
      if (typeof setRes.data.shipping_methods === 'string') {
        const methods = setRes.data.shipping_methods.split(',').filter((m: string) => m.trim() !== '');
        if (methods.length > 0) {
          setAvailableShippingMethods(methods);
        }
      }
    } catch (error) {
      console.error('Error fetching procurement data', error);
    } finally {
      setLoading(false);
    }
  };

  // Automatically pre-fill purchase price when product is selected in form
  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setPurchasePrice(prod.cost.toString());
    }
  };

  // Submit Procurement
  const handleAddProcurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedManufacturerId || !shippingMethod) {
      alert('Bitte füllen Sie alle erforderlichen Felder aus.');
      return;
    }

    if (procurementStatus === 'Abgeschlossen' && !(piFile && ciFile && plFile && paymentFile && arrivalDate)) {
      alert("Der Status 'Abgeschlossen' kann erst gesetzt werden, wenn alle Dokumente (PI, CI, PL, Beleg) hochgeladen sind und ein Ankunftsdatum eingetragen ist.");
      return;
    }

    // Validation for new (batch) versus edit (single)
    if (!editingProcurement && procurementItems.length === 0) {
      alert('Bitte fügen Sie mindestens ein Produkt zu Ihrer Bestellung hinzu.');
      return;
    }
    if (editingProcurement && (!selectedProductId || !purchasePrice || !quantity)) {
      alert('Bitte wählen Sie ein Produkt aus und geben Sie Menge/Preis an.');
      return;
    }

    const payload: any = {
      manufacturer_id: selectedManufacturerId,
      shipping_method: shippingMethod,
      status: procurementStatus,
      comment: comment,
      order_date: orderDate,
      arrival_date: arrivalDate || null,
      payment_date: paymentDate || null,
      invoice_number: invoiceNumber || null,
      shipping_cost: shippingCost ? parseFloat(shippingCost) : 0,
      other_cost: otherCost ? parseFloat(otherCost) : 0,
      bank_fee: bankFee ? parseFloat(bankFee) : 0,
      pi_file: piFile,
      ci_file: ciFile,
      pl_file: plFile,
      payment_file: paymentFile
    };

    if (editingProcurement) {
      payload.product_id = selectedProductId;
      payload.purchase_price = parseFloat(purchasePrice);
      payload.quantity = parseInt(quantity);
    } else {
      payload.items = procurementItems;
    }

    try {
      if (editingProcurement) {
        await axios.put(`http://localhost:3001/api/procurements/${editingProcurement.id}`, payload);
      } else {
        await axios.post('http://localhost:3001/api/procurements', payload);
      }
      setIsProcurementModalOpen(false);
      resetProcurementForm();
      fetchData();
    } catch (error: any) {
      console.error('Error saving procurement', error);
      alert(error.response?.data?.error || 'Fehler beim Speichern der Beschaffung.');
    }
  };

  const addItemToProcurement = () => {
    if (!selectedProductId || !quantity || !purchasePrice) {
      alert('Bitte wählen Sie ein Produkt aus und geben Sie Menge/Preis an.');
      return;
    }
    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;
    
    // Check if already added
    if (procurementItems.some(item => item.product_id === selectedProductId)) {
      alert('Dieses Produkt wurde bereits hinzugefügt.');
      return;
    }
    
    setProcurementItems([
      ...procurementItems,
      {
        product_id: selectedProductId,
        name: product.name,
        quantity: parseInt(quantity),
        purchase_price: parseFloat(purchasePrice)
      }
    ]);
    
    // Reset product fields
    setSelectedProductId('');
    setPurchasePrice('');
    setQuantity('1');
  };

  const removeItemFromProcurement = (index: number) => {
    setProcurementItems(procurementItems.filter((_, i) => i !== index));
  };

  const handleFileUpload = async (file: File, type: 'pi' | 'ci' | 'pl' | 'payment') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', 'procurement');

    if (type === 'pi') setUploadingPi(true);
    else if (type === 'ci') setUploadingCi(true);
    else if (type === 'pl') setUploadingPl(true);
    else if (type === 'payment') setUploadingPayment(true);

    try {
      const response = await axios.post('http://localhost:3001/api/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const filePath = response.data.file_path;
      if (type === 'pi') setPiFile(filePath);
      else if (type === 'ci') setCiFile(filePath);
      else if (type === 'pl') setPlFile(filePath);
      else if (type === 'payment') setPaymentFile(filePath);
    } catch (error) {
      console.error('Error uploading file', error);
      alert('Fehler beim Hochladen der Datei.');
    } finally {
      if (type === 'pi') setUploadingPi(false);
      else if (type === 'ci') setUploadingCi(false);
      else if (type === 'pl') setUploadingPl(false);
      else if (type === 'payment') setUploadingPayment(false);
    }
  };

  const handleEditProcurementClick = (item: ProcurementItem) => {
    setEditingProcurement(item);
    setSelectedManufacturerId(item.manufacturer_id);
    setSelectedProductId(item.product_id);
    setPurchasePrice(item.purchase_price.toString());
    setQuantity(item.quantity.toString());
    setShippingMethod(item.shipping_method);
    setProcurementStatus(item.status);
    setComment(item.comment || '');
    setInvoiceNumber(item.invoice_number || '');
    setShippingCost(item.shipping_cost?.toString() || '0');
    setOtherCost(item.other_cost?.toString() || '0');
    setBankFee(item.bank_fee?.toString() || '0');
    setOrderDate(new Date(item.order_date).toISOString().split('T')[0]);
    setArrivalDate(item.arrival_date ? new Date(item.arrival_date).toISOString().split('T')[0] : '');
    setPaymentDate(item.payment_date ? new Date(item.payment_date).toISOString().split('T')[0] : '');
    setPiFile(item.pi_file || null);
    setCiFile(item.ci_file || null);
    setPlFile(item.pl_file || null);
    setPaymentFile(item.payment_file || null);
    setIsProcurementModalOpen(true);
  };

  // Update Status
  const handleUpdateStatus = async (id: string, newStatus: string) => {
    const item = procurements.find(p => p.id === id);
    if (newStatus === 'Abgeschlossen' && item) {
      if (!(item.pi_file && item.ci_file && item.pl_file && item.payment_file && item.arrival_date)) {
        alert("Der Status 'Abgeschlossen' kann erst gesetzt werden, wenn alle Dokumente (PI, CI, PL, Beleg) hochgeladen sind und ein Ankunftsdatum eingetragen ist. Bitte bearbeiten Sie die Bestellung, um diese Daten zu hinterlegen.");
        fetchData();
        return;
      }
    }

    try {
      await axios.put(`http://localhost:3001/api/procurements/${id}/status`, {
        status: newStatus
      });
      fetchData();
    } catch (error: any) {
      console.error('Error updating procurement status', error);
      alert(error.response?.data?.error || 'Fehler beim Aktualisieren des Status.');
      fetchData();
    }
  };

  // Delete Procurement
  const handleDeleteProcurement = async (id: string) => {
    if (!confirm('Möchten Sie diesen Beschaffungseintrag wirklich löschen?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/procurements/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting procurement', error);
    }
  };

  // Submit Supplier
  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) return;

    const payload = {
      name: supplierName,
      contact_person: contactPerson,
      email: supplierEmail,
      phone: supplierPhone,
      address: supplierAddress
    };

    try {
      if (editingSupplier) {
        await axios.put(`http://localhost:3001/api/manufacturers/${editingSupplier.id}`, payload);
      } else {
        await axios.post('http://localhost:3001/api/manufacturers', payload);
      }
      setIsSupplierModalOpen(false);
      resetSupplierForm();
      fetchData();
    } catch (error) {
      console.error('Error saving supplier', error);
      alert('Fehler beim Speichern des Lieferanten.');
    }
  };

  const handleEditSupplierClick = (sup: Manufacturer) => {
    setEditingSupplier(sup);
    setSupplierName(sup.name);
    setContactPerson(sup.contact_person || '');
    setSupplierEmail(sup.email || '');
    setSupplierPhone(sup.phone || '');
    setSupplierAddress(sup.address || '');
    setIsSupplierModalOpen(true);
  };

  const handleDeleteSupplier = async (id: string) => {
    if (!confirm('Möchten Sie diesen Lieferanten wirklich löschen? Alle verknüpften Einkäufe werden gelöscht.')) return;
    try {
      await axios.delete(`http://localhost:3001/api/manufacturers/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting supplier', error);
    }
  };

  const resetSupplierForm = () => {
    setSupplierName('');
    setContactPerson('');
    setSupplierEmail('');
    setSupplierPhone('');
    setSupplierAddress('');
    setEditingSupplier(null);
  };

  const resetProcurementForm = () => {
    setSelectedManufacturerId('');
    setSelectedProductId('');
    setPurchasePrice('');
    setQuantity('');
    setShippingMethod(availableShippingMethods.length > 0 ? availableShippingMethods[0] : 'Standard Versand');
    setProcurementStatus('Bestellt');
    setComment('');
    setInvoiceNumber('');
    setShippingCost('0');
    setOtherCost('0');
    setBankFee('0');
    setOrderDate(new Date().toISOString().split('T')[0]);
    setArrivalDate('');
    setPaymentDate('');
    setPiFile(null);
    setCiFile(null);
    setPlFile(null);
    setPaymentFile(null);
    setEditingProcurement(null);
    setProcurementItems([]);
  };

  const filteredProcurements = procurements.filter(procurement => {
    if (isLogisticsMode) {
      const status = procurement.status;
      if (status !== 'Unterwegs' && status !== 'abholbereit') {
        return false;
      }
    }
    const query = searchQuery.toLowerCase();
    return (
      (procurement.product?.name && procurement.product.name.toLowerCase().includes(query)) ||
      (procurement.manufacturer?.name && procurement.manufacturer.name.toLowerCase().includes(query)) ||
      (procurement.status && procurement.status.toLowerCase().includes(query)) ||
      (procurement.product?.sku && procurement.product.sku.toLowerCase().includes(query))
    );
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredProcurements, 'order_date', 'desc');

  const renderSortIcon = (field: keyof ProcurementItem) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1>{isLogisticsMode ? 'Logistik & Wareneingang' : 'Beschaffung & Einkauf'}</h1>
        <div style={{ display: 'flex', gap: '12px' }}>
          {activeTab === 'items' ? (
            <button className="btn btn-primary" onClick={() => { resetProcurementForm(); setIsProcurementModalOpen(true); }}>
              <Plus size={16} /> Neue Bestellung
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => { resetSupplierForm(); setIsSupplierModalOpen(true); }}>
              <Plus size={16} /> Lieferant anlegen
            </button>
          )}
        </div>
      </div>
      <p className="page-subtitle">
        {isLogisticsMode 
          ? 'Verfolgen Sie Ihre Lieferungen, verwalten Sie Frachtdokumente und verbuchen Sie Wareneingänge.' 
          : 'Verwalten Sie Lieferanten, Einkaufskonditionen, Lieferungen und Lager-Stückzahlen.'}
      </p>

      {/* Tabs */}
      {!isLogisticsMode && (
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
          <button 
            onClick={() => setActiveTab('items')}
            style={{
              background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
              fontWeight: 600, color: activeTab === 'items' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              borderBottom: activeTab === 'items' ? '2px solid var(--accent-primary)' : 'none',
              fontSize: '15px'
            }}
          >
            Einkäufe &amp; Lieferungen
          </button>
          <button 
            onClick={() => setActiveTab('suppliers')}
            style={{
              background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
              fontWeight: 600, color: activeTab === 'suppliers' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              borderBottom: activeTab === 'suppliers' ? '2px solid var(--accent-primary)' : 'none',
              fontSize: '15px'
            }}
          >
            Lieferanten verwalten
          </button>
        </div>
      )}

      {activeTab === 'items' ? (
        <div className="glass-panel">
          <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
              <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input 
                type="text" 
                className="form-control" 
                placeholder="Bestellungen suchen (Produkt, Lieferant, Status)..." 
                style={{ paddingLeft: '44px' }} 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th onClick={() => handleSort('order_date')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Datum {renderSortIcon('order_date')}</div>
                  </th>
                  <th onClick={() => handleSort('product_id')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Produkt {renderSortIcon('product_id')}</div>
                  </th>
                  <th onClick={() => handleSort('manufacturer_id')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Lieferant {renderSortIcon('manufacturer_id')}</div>
                  </th>
                  <th onClick={() => handleSort('quantity')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Menge {renderSortIcon('quantity')}</div>
                  </th>
                  <th onClick={() => handleSort('purchase_price')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>EK (€) {renderSortIcon('purchase_price')}</div>
                  </th>
                  <th>Gesamt</th>
                  <th onClick={() => handleSort('shipping_method')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Versandart {renderSortIcon('shipping_method')}</div>
                  </th>
                  <th>Dokumente</th>
                  <th onClick={() => handleSort('status')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Status {renderSortIcon('status')}</div>
                  </th>
                  <th onClick={() => handleSort('invoice_number')} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Rechnungs-Nr. {renderSortIcon('invoice_number')}</div>
                  </th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={11} style={{ textAlign: 'center' }}>Lade Einkäufe...</td></tr>
                ) : sortedData.length === 0 ? (
                  <tr><td colSpan={11} style={{ textAlign: 'center' }}>Keine Einkäufe gefunden.</td></tr>
                ) : (
                  sortedData.map(item => (
                    <tr key={item.id}>
                      <td style={{ fontSize: '13px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--accent-primary)', marginBottom: '4px' }}>
                          {item.order_id || 'B-ID-Keine'}
                        </div>
                        <div>Bestellt: {new Date(item.order_date).toLocaleDateString('de-DE')}</div>
                        {item.payment_date && (
                          <div style={{ color: 'var(--accent-secondary)', marginTop: '4px', fontSize: '11px', fontWeight: 500 }}>
                            Bezahlt: {new Date(item.payment_date).toLocaleDateString('de-DE')}
                          </div>
                        )}
                        {item.arrival_date && (
                          <div style={{ color: 'var(--success)', marginTop: '4px', fontSize: '11px', fontWeight: 500 }}>
                            Erhalten: {new Date(item.arrival_date).toLocaleDateString('de-DE')}
                          </div>
                        )}
                      </td>
                      <td style={{ fontWeight: 500 }}>
                        <div>{item.product?.name || 'Unbekanntes Produkt'}</div>
                        {item.comment && (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px', fontStyle: 'italic' }}>
                            {item.comment}
                          </div>
                        )}
                      </td>
                      <td>{item.manufacturer?.name || 'Unbekannter Lieferant'}</td>
                      <td><strong>{item.quantity}</strong></td>
                      <td>€{(item.purchase_price || 0).toFixed(2)}</td>
                      <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                        €{((item.purchase_price || 0) * item.quantity + (item.shipping_cost || 0) + (item.other_cost || 0) + (item.bank_fee || 0)).toFixed(2)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                          <Truck size={14} color="var(--text-secondary)" /> {item.shipping_method}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <a 
                            href={item.pi_file ? `http://localhost:3001${item.pi_file}` : '#'} 
                            target={item.pi_file ? "_blank" : "_self"}
                            rel="noreferrer"
                            className="badge" 
                            style={{ 
                              background: item.pi_file ? 'rgba(59, 130, 246, 0.15)' : 'transparent', 
                              color: item.pi_file ? 'var(--accent-primary)' : 'var(--text-secondary)', 
                              border: item.pi_file ? 'none' : '1px dashed var(--border-color)',
                              fontSize: '11px', 
                              textDecoration: 'none',
                              opacity: item.pi_file ? 1 : 0.4
                            }}
                            title={item.pi_file ? "Proforma Invoice herunterladen" : "Keine PI hochgeladen"}
                          >
                            PI
                          </a>
                          
                          <a 
                            href={item.ci_file ? `http://localhost:3001${item.ci_file}` : '#'} 
                            target={item.ci_file ? "_blank" : "_self"}
                            rel="noreferrer"
                            className="badge" 
                            style={{ 
                              background: item.ci_file ? 'rgba(139, 92, 246, 0.15)' : 'transparent', 
                              color: item.ci_file ? 'var(--accent-secondary)' : 'var(--text-secondary)', 
                              border: item.ci_file ? 'none' : '1px dashed var(--border-color)',
                              fontSize: '11px', 
                              textDecoration: 'none',
                              opacity: item.ci_file ? 1 : 0.4
                            }}
                            title={item.ci_file ? "Commercial Invoice herunterladen" : "Keine CI hochgeladen"}
                          >
                            CI
                          </a>

                          <a 
                            href={item.pl_file ? `http://localhost:3001${item.pl_file}` : '#'} 
                            target={item.pl_file ? "_blank" : "_self"}
                            rel="noreferrer"
                            className="badge" 
                            style={{ 
                              background: item.pl_file ? 'rgba(245, 158, 11, 0.15)' : 'transparent', 
                              color: item.pl_file ? 'var(--warning)' : 'var(--text-secondary)', 
                              border: item.pl_file ? 'none' : '1px dashed var(--border-color)',
                              fontSize: '11px', 
                              textDecoration: 'none',
                              opacity: item.pl_file ? 1 : 0.4
                            }}
                            title={item.pl_file ? "Packing List herunterladen" : "Keine PL hochgeladen"}
                          >
                            PL
                          </a>

                          <a 
                            href={item.payment_file ? `http://localhost:3001${item.payment_file}` : '#'} 
                            target={item.payment_file ? "_blank" : "_self"}
                            rel="noreferrer"
                            className="badge" 
                            style={{ 
                              background: item.payment_file ? 'rgba(16, 185, 129, 0.15)' : 'transparent', 
                              color: item.payment_file ? 'var(--success)' : 'var(--text-secondary)', 
                              border: item.payment_file ? 'none' : '1px dashed var(--border-color)',
                              fontSize: '11px', 
                              textDecoration: 'none',
                              opacity: item.payment_file ? 1 : 0.4
                            }}
                            title={item.payment_file ? "Überweisungsbeleg herunterladen" : "Kein Beleg hochgeladen"}
                          >
                            Beleg
                          </a>
                        </div>
                      </td>
                      <td>
                        <select 
                          value={item.status} 
                          onChange={(e) => handleUpdateStatus(item.id, e.target.value)}
                          style={{ 
                            background: item.status === 'Geliefert' ? 'rgba(16, 185, 129, 0.15)' :
                                        item.status === 'Abgeschlossen' ? 'rgba(16, 185, 129, 0.2)' :
                                        item.status === 'abholbereit' ? 'rgba(16, 185, 129, 0.15)' :
                                        item.status === 'Unterwegs' ? 'rgba(245, 158, 11, 0.15)' :
                                        item.status === 'Produktion' ? 'rgba(139, 92, 246, 0.15)' :
                                        item.status === 'Angezahlt' ? 'rgba(59, 130, 246, 0.15)' :
                                        item.status === 'Klärung' ? 'rgba(239, 68, 68, 0.15)' :
                                        item.status === 'Angebot' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.5)',
                            border: '1px solid var(--border-color)', 
                            borderRadius: '20px', 
                            color: item.status === 'Geliefert' ? 'var(--success)' :
                                   item.status === 'Abgeschlossen' ? 'var(--success)' :
                                   item.status === 'abholbereit' ? 'var(--success)' :
                                   item.status === 'Unterwegs' ? 'var(--warning)' :
                                   item.status === 'Produktion' ? 'var(--accent-secondary)' :
                                   item.status === 'Angezahlt' ? 'var(--accent-primary)' :
                                   item.status === 'Klärung' ? 'var(--danger)' :
                                   item.status === 'Angebot' ? 'var(--text-primary)' : 'var(--text-secondary)',
                            padding: '4px 12px', 
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            outline: 'none'
                          }}
                        >
                          <option value="Angebot">Angebot</option>
                          <option value="Bestellt">Bestellt</option>
                          <option value="Angezahlt">Angezahlt</option>
                          <option value="Produktion">Produktion</option>
                          <option value="Unterwegs">Unterwegs</option>
                          <option value="abholbereit">Abholbereit</option>
                          <option value="Klärung">Klärung</option>
                          <option value="Geliefert">Geliefert</option>
                          <option value="Abgeschlossen">Abgeschlossen</option>
                        </select>
                      </td>
                      <td style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                        {item.invoice_number || '-'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button 
                            className="btn btn-secondary" 
                            onClick={() => handleEditProcurementClick(item)}
                            style={{ padding: '4px 8px', fontSize: '11px' }}
                          >
                            Bearbeiten
                          </button>
                          <button 
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                            onClick={() => handleDeleteProcurement(item.id)}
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
      ) : (
        <div className="glass-panel">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Lieferant / Firma</th>
                  <th>Ansprechpartner</th>
                  <th>E-Mail</th>
                  <th>Telefon</th>
                  <th>Adresse</th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center' }}>Lade Lieferanten...</td></tr>
                ) : manufacturers.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center' }}>Keine Lieferanten angelegt. Klicken Sie auf "Lieferant anlegen".</td></tr>
                ) : (
                  manufacturers.map(sup => (
                    <tr key={sup.id}>
                      <td style={{ fontWeight: 600 }}>{sup.name}</td>
                      <td>{sup.contact_person || '-'}</td>
                      <td>{sup.email || '-'}</td>
                      <td>{sup.phone || '-'}</td>
                      <td style={{ fontSize: '13px' }}>{sup.address || '-'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button 
                            className="btn btn-secondary" 
                            onClick={() => handleEditSupplierClick(sup)}
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                          >
                            Bearbeiten
                          </button>
                          <button 
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                            onClick={() => handleDeleteSupplier(sup.id)}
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
      )}

      {isProcurementModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <h2 style={{ marginBottom: '24px' }}>{editingProcurement ? 'Bestellung bearbeiten' : 'Neue Bestellung erfassen'}</h2>
            
            <form onSubmit={handleAddProcurement}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Einkaufsdatum</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={orderDate} 
                    onChange={e => setOrderDate(e.target.value)} 
                    required 
                  />
                </div>
                <div className="form-group">
                  <label>Zahlungsdatum</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={paymentDate} 
                    onChange={e => setPaymentDate(e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Ankunftsdatum</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={arrivalDate} 
                    onChange={e => setArrivalDate(e.target.value)} 
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Lieferant</label>
                <select 
                  className="form-control" 
                  value={selectedManufacturerId} 
                  onChange={e => {
                    setSelectedManufacturerId(e.target.value);
                    setSelectedProductId('');
                    setPurchasePrice('');
                    setProcurementItems([]);
                  }}
                  required
                >
                  <option value="">-- Lieferant wählen --</option>
                  {manufacturers.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              {editingProcurement ? (
                <>
                  <div className="form-group">
                    <label>Produkt</label>
                    <select 
                      className="form-control" 
                      value={selectedProductId} 
                      onChange={e => handleProductChange(e.target.value)}
                      required
                      disabled={!selectedManufacturerId}
                    >
                      <option value="">{selectedManufacturerId ? '-- Produkt wählen --' : '-- Bitte zuerst Lieferant wählen --'}</option>
                      {filteredProducts.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Einkaufspreis (EK €)</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        value={purchasePrice} 
                        onChange={e => setPurchasePrice(e.target.value)} 
                        required 
                      />
                    </div>
                    <div className="form-group">
                      <label>Menge (Stück)</label>
                      <input 
                        type="number" 
                        className="form-control" 
                        value={quantity} 
                        onChange={e => setQuantity(e.target.value)} 
                        required 
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ background: 'rgba(15, 23, 42, 0.25)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', marginBottom: '20px' }}>
                  <h4 style={{ fontSize: '14px', marginBottom: '12px', color: 'var(--accent-primary)' }}>Produkte zur Bestellung hinzufügen</h4>
                  
                  <div className="form-group">
                    <label>Produkt wählen</label>
                    <select 
                      className="form-control" 
                      value={selectedProductId} 
                      onChange={e => handleProductChange(e.target.value)}
                      disabled={!selectedManufacturerId}
                    >
                      <option value="">{selectedManufacturerId ? '-- Produkt wählen --' : '-- Bitte zuerst Lieferant wählen --'}</option>
                      {filteredProducts.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '16px', alignItems: 'end', marginBottom: '12px' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label>Einkaufspreis (EK €)</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        value={purchasePrice} 
                        onChange={e => setPurchasePrice(e.target.value)} 
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label>Menge (Stück)</label>
                      <input 
                        type="number" 
                        className="form-control" 
                        value={quantity} 
                        onChange={e => setQuantity(e.target.value)} 
                      />
                    </div>
                    <button 
                      type="button" 
                      className="btn btn-secondary" 
                      onClick={addItemToProcurement}
                      style={{ height: '45px' }}
                    >
                      Hinzufügen
                    </button>
                  </div>

                  {procurementItems.length > 0 && (
                    <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                      <label style={{ marginBottom: '8px', display: 'block', fontSize: '13px' }}>Hinzugefügte Produkte:</label>
                      <div className="table-container" style={{ background: 'rgba(9, 13, 26, 0.4)' }}>
                        <table style={{ fontSize: '12px' }}>
                          <thead>
                            <tr>
                              <th style={{ padding: '8px' }}>Produkt</th>
                              <th style={{ padding: '8px' }}>Menge</th>
                              <th style={{ padding: '8px' }}>Preis</th>
                              <th style={{ padding: '8px' }}>Gesamt</th>
                              <th style={{ padding: '8px' }}>Aktion</th>
                            </tr>
                          </thead>
                          <tbody>
                            {procurementItems.map((item, idx) => (
                              <tr key={idx}>
                                <td style={{ padding: '8px' }}>{item.name}</td>
                                <td style={{ padding: '8px' }}>{item.quantity}</td>
                                <td style={{ padding: '8px' }}>€{item.purchase_price.toFixed(2)}</td>
                                <td style={{ padding: '8px' }}>€{(item.quantity * item.purchase_price).toFixed(2)}</td>
                                <td style={{ padding: '8px' }}>
                                  <button 
                                    type="button" 
                                    style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}
                                    onClick={() => removeItemFromProcurement(idx)}
                                  >
                                    Entfernen
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Versandkosten (€)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="form-control" 
                    value={shippingCost} 
                    onChange={e => setShippingCost(e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Sonstige Kosten (€)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="form-control" 
                    value={otherCost} 
                    onChange={e => setOtherCost(e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Bank Transfer Kosten (€)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="form-control" 
                    value={bankFee} 
                    onChange={e => setBankFee(e.target.value)} 
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Versandmethode</label>
                <select 
                  className="form-control" 
                  value={shippingMethod} 
                  onChange={e => setShippingMethod(e.target.value)}
                  required
                >
                  {availableShippingMethods.map(method => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Bestell-Status</label>
                  <select 
                    className="form-control" 
                    value={procurementStatus} 
                    onChange={e => setProcurementStatus(e.target.value)}
                    required
                  >
                    <option value="Angebot">Angebot</option>
                    <option value="Bestellt">Bestellt</option>
                    <option value="Angezahlt">Angezahlt</option>
                    <option value="Produktion">Produktion</option>
                    <option value="Unterwegs">Unterwegs</option>
                    <option value="abholbereit">Abholbereit</option>
                    <option value="Klärung">Klärung</option>
                    <option value="Geliefert">Geliefert</option>
                    <option value="Abgeschlossen">Abgeschlossen</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Rechnungsnummer</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={invoiceNumber} 
                    onChange={e => setInvoiceNumber(e.target.value)} 
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Kommentar / Notiz</label>
                <textarea 
                  className="form-control" 
                  rows={2} 
                  value={comment} 
                  onChange={e => setComment(e.target.value)} 
                  placeholder="Zusätzliche Notizen, z.B. Bestellnummer, Lieferfrist..."
                  style={{ resize: 'none' }}
                />
              </div>

              <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
                <h4 style={{ marginBottom: '16px', color: 'var(--text-primary)', fontSize: '14px' }}>Dokumenten-Upload (PDF, Bilder)</h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  {/* PI Upload */}
                  <div className="form-group">
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      PI (Proforma Invoice)
                      {piFile && <span style={{ color: 'var(--success)', fontSize: '11px' }}>✓ Hochgeladen</span>}
                    </label>
                    <input 
                      type="file" 
                      className="form-control" 
                      onChange={e => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'pi')} 
                      disabled={uploadingPi}
                      style={{ padding: '6px', fontSize: '12px' }}
                    />
                    {uploadingPi && <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Lade hoch...</p>}
                    {piFile && <a href={`http://localhost:3001${piFile}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--accent-primary)', display: 'block', marginTop: '4px' }}>Datei ansehen</a>}
                  </div>

                  {/* CI Upload */}
                  <div className="form-group">
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      CI (Commercial Invoice)
                      {ciFile && <span style={{ color: 'var(--success)', fontSize: '11px' }}>✓ Hochgeladen</span>}
                    </label>
                    <input 
                      type="file" 
                      className="form-control" 
                      onChange={e => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'ci')} 
                      disabled={uploadingCi}
                      style={{ padding: '6px', fontSize: '12px' }}
                    />
                    {uploadingCi && <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Lade hoch...</p>}
                    {ciFile && <a href={`http://localhost:3001${ciFile}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--accent-primary)', display: 'block', marginTop: '4px' }}>Datei ansehen</a>}
                  </div>

                  {/* PL Upload */}
                  <div className="form-group">
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      PL (Packing List)
                      {plFile && <span style={{ color: 'var(--success)', fontSize: '11px' }}>✓ Hochgeladen</span>}
                    </label>
                    <input 
                      type="file" 
                      className="form-control" 
                      onChange={e => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'pl')} 
                      disabled={uploadingPl}
                      style={{ padding: '6px', fontSize: '12px' }}
                    />
                    {uploadingPl && <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Lade hoch...</p>}
                    {plFile && <a href={`http://localhost:3001${plFile}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--accent-primary)', display: 'block', marginTop: '4px' }}>Datei ansehen</a>}
                  </div>

                  {/* Payment Upload */}
                  <div className="form-group">
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      Überweisungsbeleg
                      {paymentFile && <span style={{ color: 'var(--success)', fontSize: '11px' }}>✓ Hochgeladen</span>}
                    </label>
                    <input 
                      type="file" 
                      className="form-control" 
                      onChange={e => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'payment')} 
                      disabled={uploadingPayment}
                      style={{ padding: '6px', fontSize: '12px' }}
                    />
                    {uploadingPayment && <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Lade hoch...</p>}
                    {paymentFile && <a href={`http://localhost:3001${paymentFile}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--accent-primary)', display: 'block', marginTop: '4px' }}>Datei ansehen</a>}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setIsProcurementModalOpen(false); resetProcurementForm(); }}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">{editingProcurement ? 'Speichern' : 'Bestellung anlegen'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {isSupplierModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <h2 style={{ marginBottom: '24px' }}>{editingSupplier ? 'Lieferant bearbeiten' : 'Lieferant anlegen'}</h2>
            
            <form onSubmit={handleAddSupplier}>
              <div className="form-group">
                <label>Lieferant / Firmenname*</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={supplierName} 
                  onChange={e => setSupplierName(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Ansprechpartner</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={contactPerson} 
                  onChange={e => setContactPerson(e.target.value)} 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>E-Mail</label>
                  <input 
                    type="email" 
                    className="form-control" 
                    value={supplierEmail} 
                    onChange={e => setSupplierEmail(e.target.value)} 
                  />
                </div>
                <div className="form-group">
                  <label>Telefonnummer</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={supplierPhone} 
                    onChange={e => setSupplierPhone(e.target.value)} 
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Adresse / Standort</label>
                <textarea 
                  className="form-control" 
                  rows={3} 
                  value={supplierAddress} 
                  onChange={e => setSupplierAddress(e.target.value)} 
                  style={{ resize: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setIsSupplierModalOpen(false); resetSupplierForm(); }}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">{editingSupplier ? 'Speichern' : 'Anlegen'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Procurement;
