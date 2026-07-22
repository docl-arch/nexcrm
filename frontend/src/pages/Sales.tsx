import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, Tag, X, Trash2, ShoppingBag, Calendar, User, DollarSign, Printer, ArrowUp, ArrowDown } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Product {
  id: string;
  name: string;
  price: number;
  sku: string;
}

interface Customer {
  id: string;
  company_name: string;
  contact_person: string;
  type: string;
}

interface SalesOrderItem {
  id: string;
  product_id: string;
  product: Product;
  quantity: number;
  unit_price: number;
}

interface SalesOrder {
  id: string;
  customer_id: string;
  customer: Customer;
  order_date: string;
  status: string;
  totalAmount: number;
  items: SalesOrderItem[];
}

interface SelectedItemInput {
  product_id: string;
  quantity: number;
  unit_price: number;
}

const Sales = () => {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [orderStatus, setOrderStatus] = useState('pending');
  const [orderItems, setOrderItems] = useState<SelectedItemInput[]>([]);

  // Input states for adding products inside modal
  const [modalProductId, setModalProductId] = useState('');
  const [modalQuantity, setModalQuantity] = useState('1');
  const [modalPrice, setModalPrice] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [ordersRes, customersRes, productsRes] = await Promise.all([
        axios.get('http://localhost:3001/api/sales'),
        axios.get('http://localhost:3001/api/customers'),
        axios.get('http://localhost:3001/api/products')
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
    if (!modalProductId || !modalQuantity || !modalPrice) {
      alert('Bitte wählen Sie ein Produkt aus und geben Sie Menge/Preis an.');
      return;
    }
    // Check if product already in items
    if (orderItems.some(item => item.product_id === modalProductId)) {
      alert('Dieses Produkt wurde bereits hinzugefügt. Bearbeiten Sie die Menge oder entfernen Sie es.');
      return;
    }

    setOrderItems([
      ...orderItems,
      {
        product_id: modalProductId,
        quantity: parseInt(modalQuantity),
        unit_price: parseFloat(modalPrice)
      }
    ]);
    // Reset inputs
    setModalProductId('');
    setModalQuantity('1');
    setModalPrice('');
  };

  const removeItemFromOrder = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || orderItems.length === 0) {
      alert('Bitte wählen Sie einen Kunden und fügen Sie mindestens ein Produkt hinzu.');
      return;
    }

    try {
      await axios.post('http://localhost:3001/api/sales', {
        customer_id: selectedCustomerId,
        status: orderStatus,
        items: orderItems
      });
      setIsModalOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error creating sales order', error);
      alert('Fehler beim Erstellen der Bestellung.');
    }
  };

  const resetForm = () => {
    setSelectedCustomerId('');
    setOrderStatus('pending');
    setOrderItems([]);
    setModalProductId('');
    setModalQuantity('1');
    setModalPrice('');
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await axios.put(`http://localhost:3001/api/sales/${id}`, {
        status: newStatus
      });
      fetchData();
    } catch (error) {
      console.error('Error updating order status', error);
      alert('Fehler beim Aktualisieren des Status.');
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm('Möchten Sie diesen Verkaufseintrag wirklich löschen? Die Produktbestände werden wieder erhöht.')) {
      return;
    }
    try {
      await axios.delete(`http://localhost:3001/api/sales/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting order', error);
      alert('Fehler beim Löschen des Auftrags.');
    }
  };

  const handlePrint = async (order: SalesOrder) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    // Fetch letterhead data from backend API
    let settings: Record<string, string> = {};
    try {
      const { data } = await axios.get('http://localhost:3001/api/settings');
      settings = data;
    } catch (error) {
      console.error("Failed to fetch settings", error);
    }

    const companyName = settings.briefkopf_company || 'NexCRM GmbH';
    const street = settings.briefkopf_street || 'Technologiepark 12';
    const city = settings.briefkopf_city || '10115 Berlin';
    const email = settings.briefkopf_email || 'info@nexcrm.de';
    const website = settings.briefkopf_website || 'www.nexcrm.de';
    const director = settings.briefkopf_director || 'Dr. Max Mustermann';
    const register = settings.briefkopf_register || 'HRB 98765 B, Amtsgericht Berlin';
    const vatid = settings.briefkopf_vatid || 'DE 123 456 789';
    const bank = settings.briefkopf_bank || 'Sparkasse Berlin';
    const iban = settings.briefkopf_iban || 'DE76 1203 0000 1234 5678 90';
    const bic = settings.briefkopf_bic || 'WELADED1XXX';
    const logoUrl = settings.briefkopf_logo || '';

    const isQuote = order.status === 'quote';
    const docTitle = isQuote ? 'Angebot' : 'Rechnung';
    const docNumber = `${isQuote ? 'AN' : 'RE'}-${order.id.slice(0, 8).toUpperCase()}`;
    
    // Calculate totals based on gross amount in totalAmount
    const total = order.totalAmount;
    const net = total / 1.19;
    const vatAmount = total - net;

    const itemsRows = order.items.map(item => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px;">
          <div style="display: flex; align-items: center; gap: 12px; margin: -5px 0;">
            ${item.product?.image_url 
              ? `<img src="${item.product.image_url}" style="width: 60px; height: 60px; object-fit: contain;" alt="${item.product.name}" />`
              : ''
            }
            <span>${item.product?.name || 'Produkt'}</span>
          </div>
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 13px;">${item.product?.sku || 'N/A'}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 13px;">${item.quantity}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-size: 13px;">€${item.unit_price.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-size: 13px; font-weight: 600;">€${(item.unit_price * item.quantity).toFixed(2)}</td>
      </tr>
    `).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${docTitle} ${docNumber}</title>
        <meta charset="utf-8" />
        <style>
          body {
            font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 40px;
            line-height: 1.5;
            background-color: #fff;
          }
          .header {
            display: flex;
            justify-content: space-between;
            border-bottom: 2px solid #3b82f6;
            padding-bottom: 20px;
            margin-bottom: 40px;
          }
          .company-logo {
            font-size: 26px;
            font-weight: 800;
            color: #3b82f6;
            letter-spacing: -0.5px;
          }
          .company-info {
            text-align: right;
            font-size: 13px;
            color: #64748b;
            line-height: 1.6;
          }
          .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 40px;
            margin-bottom: 40px;
          }
          .bill-to h3 {
            margin-top: 0;
            color: #64748b;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            margin-bottom: 8px;
          }
          .doc-meta {
            text-align: right;
          }
          .doc-title {
            font-size: 32px;
            font-weight: 800;
            margin: 0 0 10px 0;
            color: #0f172a;
            letter-spacing: -0.5px;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
          }
          .meta-table td {
            padding: 4px 0;
            font-size: 14px;
          }
          .meta-table td.label {
            color: #64748b;
            text-align: right;
            padding-right: 15px;
          }
          .meta-table td.value {
            font-weight: 600;
            text-align: right;
          }
          .items-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 40px;
          }
          .items-table th {
            background-color: #f8fafc;
            color: #64748b;
            text-transform: uppercase;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.05em;
            padding: 12px 10px;
            border-bottom: 2px solid #e2e8f0;
            text-align: left;
          }
          .items-table th.right { text-align: right; }
          .items-table th.center { text-align: center; }
          .totals-table {
            width: 320px;
            margin-left: auto;
            border-collapse: collapse;
            margin-bottom: 60px;
          }
          .totals-table td {
            padding: 8px 0;
            font-size: 14px;
          }
          .totals-table td.label {
            color: #64748b;
          }
          .totals-table td.value {
            text-align: right;
            font-weight: 600;
          }
          .totals-table tr.total-row td {
            font-size: 18px;
            font-weight: 800;
            border-top: 2px solid #3b82f6;
            padding-top: 12px;
            color: #0f172a;
          }
          .footer {
            margin-top: 100px;
            border-top: 1px solid #e2e8f0;
            padding-top: 20px;
            text-align: center;
            font-size: 11px;
            color: #94a3b8;
            line-height: 1.6;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            ${logoUrl 
              ? `<img src="${logoUrl}" style="max-height: 50px; max-width: 180px; object-fit: contain;" alt="Logo" />` 
              : `<div class="company-logo">${companyName}</div>`
            }
            <div style="font-size: 13px; color: #64748b; margin-top: 4px;">Ihr zuverlässiger ERP-Partner</div>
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
            <h3>Empfänger</h3>
            <div style="font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 6px;">
              ${order.customer?.company_name || 'N/A'}
            </div>
            <div style="font-size: 14px; color: #334155; line-height: 1.6;">
              z. Hd. ${order.customer?.contact_person || ''}<br/>
              Kunden-ID: ${order.customer?.id.slice(0, 8).toUpperCase() || 'N/A'}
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
                <td class="value">${new Date(order.order_date).toLocaleDateString('de-DE')}</td>
              </tr>
              <tr>
                <td class="label">Status:</td>
                <td class="value">${order.status === 'paid' ? 'Bezahlt' : order.status === 'completed' ? 'Abgeschlossen' : 'Offen'}</td>
              </tr>
            </table>
          </div>
        </div>

        <table class="items-table">
          <thead>
            <tr>
              <th>Produktbeschreibung</th>
              <th class="center" style="width: 100px;">SKU</th>
              <th class="center" style="width: 80px;">Menge</th>
              <th class="right" style="width: 120px;">Einzelpreis</th>
              <th class="right" style="width: 120px;">Gesamtpreis</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <table class="totals-table">
          <tr>
            <td class="label">Netto Zwischensumme:</td>
            <td class="value">€${net.toFixed(2)}</td>
          </tr>
          <tr>
            <td class="label">MwSt. (19%):</td>
            <td class="value">€${vatAmount.toFixed(2)}</td>
          </tr>
          <tr class="total-row">
            <td>Bruttobetrag:</td>
            <td class="value">€${total.toFixed(2)}</td>
          </tr>
        </table>

        <div style="font-size: 13px; color: #334155; margin-top: 40px; border-left: 3px solid #3b82f6; padding-left: 15px; line-height: 1.6;">
          ${isQuote 
            ? 'Dieses Angebot ist freibleibend und gültig für 30 Tage ab Ausstellungsdatum.' 
            : 'Bitte überweisen Sie den Bruttobetrag unter Angabe der Rechnungsnummer innerhalb von 14 Tagen auf unser Bankkonto.'}
        </div>

        <div class="footer">
          ${companyName} • Geschäftsführer: ${director} • ${register}<br/>
          USt-IdNr.: ${vatid} • ${bank} • IBAN: ${iban} • BIC: ${bic}
        </div>

        <script>
          window.onload = function() {
            window.print();
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  // Search filter
  const filteredOrders = orders.filter(order => {
    const query = searchQuery.toLowerCase();
    return (
      (order.customer?.company_name && order.customer.company_name.toLowerCase().includes(query)) ||
      (order.customer?.contact_person && order.customer.contact_person.toLowerCase().includes(query)) ||
      order.items.some(item => item.product?.name?.toLowerCase().includes(query))
    );
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredOrders, 'order_date', 'desc');

  const renderSortIcon = (field: keyof SalesOrder) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  const calculateTotalOrderValue = () => {
    return orderItems.reduce((acc, item) => acc + (item.unit_price * item.quantity), 0);
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1>Sales (Verkauf)</h1>
        <button className="btn btn-primary" onClick={() => { resetForm(); setIsModalOpen(true); }}>
          <Plus size={16} /> Neuen Auftrag anlegen
        </button>
      </div>
      <p className="page-subtitle">Verwalten Sie Angebote, Rechnungen und Kundenbestellungen.</p>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent-primary)', padding: '12px', borderRadius: '12px' }}>
            <ShoppingBag size={24} />
          </div>
          <div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Aufträge Gesamt</div>
            <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>{orders.length}</div>
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '12px', borderRadius: '12px' }}>
            <DollarSign size={24} />
          </div>
          <div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Gesamtumsatz</div>
            <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
              €{orders.filter(o => o.status !== 'storniert').reduce((acc, o) => acc + o.totalAmount, 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{ background: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)', padding: '12px', borderRadius: '12px' }}>
            <Tag size={24} />
          </div>
          <div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 500 }}>Offene Angebote</div>
            <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
              {orders.filter(o => o.status === 'quote').length}
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Aufträge durchsuchen..." 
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
                <th onClick={() => handleSort('customer_id')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Kunde {renderSortIcon('customer_id')}</div>
                </th>
                <th>Produkte / Details</th>
                <th onClick={() => handleSort('totalAmount')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Gesamtsumme {renderSortIcon('totalAmount')}</div>
                </th>
                <th onClick={() => handleSort('status')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Status {renderSortIcon('status')}</div>
                </th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center' }}>Lade Daten...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center' }}>Keine Aufträge gefunden.</td></tr>
              ) : (
                sortedData.map(order => (
                  <tr key={order.id}>
                    <td style={{ fontSize: '13px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Calendar size={14} color="var(--text-secondary)" />
                        {new Date(order.order_date).toLocaleDateString('de-DE')}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.customer?.company_name || 'N/A'}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{order.customer?.contact_person}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {order.items.map(item => (
                          <div key={item.id} style={{ fontSize: '13px' }}>
                            • {item.product?.name} ({item.quantity} Stk. @ €{item.unit_price.toFixed(2)})
                          </div>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
                      €{order.totalAmount.toFixed(2)}
                    </td>
                    <td>
                      <select 
                        value={order.status} 
                        onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                        style={{ 
                          background: order.status === 'paid' ? 'rgba(16, 185, 129, 0.15)' :
                                      order.status === 'completed' ? 'rgba(16, 185, 129, 0.2)' :
                                      order.status === 'pending' ? 'rgba(245, 158, 11, 0.15)' :
                                      order.status === 'storniert' ? 'rgba(239, 68, 68, 0.15)' :
                                      order.status === 'quote' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.5)',
                          border: '1px solid var(--border-color)', 
                          borderRadius: '20px', 
                          color: order.status === 'paid' ? 'var(--success)' :
                                 order.status === 'completed' ? 'var(--success)' :
                                 order.status === 'pending' ? 'var(--warning)' :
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
                        <option value="paid">Bezahlt</option>
                        <option value="completed">Abgeschlossen</option>
                        <option value="storniert">Storniert</option>
                      </select>
                    </td>
                    <td style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button 
                        style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', opacity: 0.7 }}
                        onClick={() => handlePrint(order)}
                        title="Angebot/Rechnung als PDF drucken"
                      >
                        <Printer size={16} />
                      </button>
                      <button 
                        style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                        onClick={() => handleDeleteOrder(order.id)}
                        title="Auftrag stornieren/löschen"
                      >
                        <Trash2 size={16} />
                      </button>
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
            <h2 style={{ marginBottom: '24px' }}>Neuen Kundenauftrag anlegen</h2>

            <form onSubmit={handleCreateOrder}>
              <div className="form-group">
                <label>Kunde (Aktiv)</label>
                <select 
                  className="form-control" 
                  value={selectedCustomerId} 
                  onChange={e => setSelectedCustomerId(e.target.value)}
                  required
                >
                  <option value="">-- Kunden wählen --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.company_name} ({c.contact_person})</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Status</label>
                <select 
                  className="form-control" 
                  value={orderStatus} 
                  onChange={e => setOrderStatus(e.target.value)}
                  required
                >
                  <option value="quote">Angebot</option>
                  <option value="pending">In Bearbeitung</option>
                  <option value="paid">Bezahlt</option>
                  <option value="completed">Abgeschlossen</option>
                </select>
              </div>

              {/* Products Subform */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', marginBottom: '24px' }}>
                <h4 style={{ marginBottom: '12px', color: 'var(--text-primary)', fontSize: '14px' }}>Produkte hinzufügen</h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '11px' }}>Produkt</label>
                    <select 
                      className="form-control" 
                      value={modalProductId} 
                      onChange={e => handleProductChange(e.target.value)}
                    >
                      <option value="">-- Wählen --</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku})</option>
                      ))}
                    </select>
                  </div>
                  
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
                    <label style={{ fontSize: '11px' }}>Einzelpreis (€)</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="form-control" 
                      value={modalPrice} 
                      onChange={e => setModalPrice(e.target.value)} 
                    />
                  </div>
                </div>

                <button type="button" className="btn btn-secondary" style={{ width: '100%', fontSize: '13px' }} onClick={addItemToOrder}>
                  Produkt zur Liste hinzufügen
                </button>

                {/* Items List */}
                {orderItems.length > 0 && (
                  <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                    <p style={{ fontWeight: 600, fontSize: '12px', marginBottom: '8px' }}>Hinzugefügte Produkte:</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {orderItems.map((item, index) => {
                        const prod = products.find(p => p.id === item.product_id);
                        return (
                          <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', padding: '6px 12px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '6px' }}>
                            <span>
                              <strong>{prod?.name}</strong> x {item.quantity} @ €{item.unit_price.toFixed(2)}
                            </span>
                            <button 
                              type="button" 
                              style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', display: 'flex', alignItems: 'center' }} 
                              onClick={() => removeItemFromOrder(index)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Total Summary */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <span style={{ fontWeight: 600 }}>Gesamtbetrag:</span>
                <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                  €{calculateTotalOrderValue().toFixed(2)}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">Auftrag erstellen</button>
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
