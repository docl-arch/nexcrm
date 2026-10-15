import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, Tag, X, Upload, ArrowUp, ArrowDown, Trash2, ShieldCheck } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Category {
  id: string;
  name: string;
}

interface Manufacturer {
  id: string;
  name: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  price: number;
  cost: number;
  stock_quantity: number;
  hs_code?: string | null;
  description?: string | null;
  scope_of_delivery?: string | null;
  category?: Category | null;
  manufacturer?: Manufacturer;
  image_url?: string | null;
}

const Products = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Form State
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [scopeOfDelivery, setScopeOfDelivery] = useState('');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stockQuantity, setStockQuantity] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [manufacturerId, setManufacturerId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [hsCode, setHsCode] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', 'product');

    setUploadingImage(true);
    try {
      const response = await axios.post('/api/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const cleanPath = response.data.file_path.startsWith('/') ? response.data.file_path : `/${response.data.file_path}`;
      const fullPath = `${cleanPath}`;
      setImageUrl(fullPath);
    } catch (error) {
      console.error('Error uploading product image', error);
      alert('Fehler beim Hochladen des Produktbilds.');
    } finally {
      setUploadingImage(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchManufacturers();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get('/api/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await axios.get('/api/categories');
      setCategories(response.data);
    } catch (error) {
      console.error('Error fetching categories', error);
    }
  };

  const fetchManufacturers = async () => {
    try {
      const response = await axios.get('/api/manufacturers');
      setManufacturers(response.data);
    } catch (error) {
      console.error('Error fetching manufacturers', error);
    }
  };

  const handleEditClick = (product: Product) => {
    try {
      setEditingProduct(product);
      setName(product.name || '');
      setSku(product.sku || '');
      setDescription(product.description || '');
      setScopeOfDelivery(product.scope_of_delivery || '');
      setPrice((product.price ?? 0).toString());
      setCost((product.cost ?? 0).toString());
      setStockQuantity((product.stock_quantity ?? 0).toString());
      setCategoryId(product.category?.id || '');
      setManufacturerId(product.manufacturer?.id || '');
      setImageUrl(product.image_url || '');
      setHsCode(product.hs_code || '');
      setIsModalOpen(true);
    } catch (err: any) {
      console.error('Crash in handleEditClick:', err);
      alert('Absturz beim Bearbeiten-Klick: ' + err.message);
    }
  };

  const handleNewClick = () => {
    setEditingProduct(null);
    setName('');
    setSku('');
    setDescription('');
    setScopeOfDelivery('');
    setPrice('');
    setCost('');
    setStockQuantity('');
    setCategoryId('');
    setManufacturerId('');
    setImageUrl('');
    setHsCode('');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setEditingProduct(null);
    setName('');
    setSku('');
    setDescription('');
    setScopeOfDelivery('');
    setPrice('');
    setCost('');
    setStockQuantity('');
    setCategoryId('');
    setManufacturerId('');
    setImageUrl('');
    setHsCode('');
    setIsModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const payload = {
      name,
      sku,
      description: description || null,
      scope_of_delivery: scopeOfDelivery || null,
      price: parseFloat(price) || 0,
      cost: parseFloat(cost) || 0,
      stock_quantity: parseInt(stockQuantity) || 0,
      category_id: categoryId || "",
      manufacturer_id: manufacturerId || "",
      image_url: imageUrl || null,
      hs_code: hsCode || null
    };

    try {
      if (editingProduct) {
        // PUT request to update
        await axios.put(`/api/products/${editingProduct.id}`, payload);
      } else {
        // POST request to create
        await axios.post('/api/products', payload);
      }
      
      handleCloseModal();
      fetchProducts();
    } catch (error) {
      console.error('Error saving product', error);
      alert('Fehler beim Speichern des Produkts. Bitte stellen Sie sicher, dass die SKU eindeutig ist.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Möchten Sie dieses Produkt wirklich löschen?')) return;
    try {
      await axios.delete(`/api/products/${id}`);
      fetchProducts();
    } catch (error: any) {
      console.error('Error deleting product', error);
      alert(error.response?.data?.error || 'Fehler beim Löschen des Produkts.');
    }
  };

  const filteredProducts = (products || []).filter(product => {
    const query = searchQuery.toLowerCase();
    return !query || (
      (product.name && product.name.toLowerCase().includes(query)) ||
      (product.sku && product.sku.toLowerCase().includes(query)) ||
      (product.category?.name && product.category.name.toLowerCase().includes(query)) ||
      (product.manufacturer?.name && product.manufacturer.name.toLowerCase().includes(query))
    );
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredProducts, 'name', 'asc');

  const renderSortIcon = (field: keyof Product) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1>Produktdatenbank</h1>
        <button className="btn btn-primary" onClick={handleNewClick}>
          <Plus size={16} /> Neues Produkt
        </button>
      </div>
      <p className="page-subtitle">Verwalten Sie Ihr Inventar und Ihre Artikel.</p>

      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Produkte suchen..." 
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
                <th onClick={() => handleSort('sku')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>SKU {renderSortIcon('sku')}</div>
                </th>
                <th onClick={() => handleSort('name')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Name {renderSortIcon('name')}</div>
                </th>
                <th>Kategorie</th>
                <th>Hersteller</th>
                <th onClick={() => handleSort('price')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Preis {renderSortIcon('price')}</div>
                </th>
                <th onClick={() => handleSort('stock_quantity')} style={{ cursor: 'pointer', textAlign: 'right' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>Bestand {renderSortIcon('stock_quantity')}</div>
                </th>
                <th style={{ textAlign: 'left' }}>HS Code</th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center' }}>Lade Daten...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center' }}>Keine Produkte gefunden.</td></tr>
              ) : (
                sortedData.map(product => (
                  <tr key={product.id}>
                    <td><div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Tag size={16} color="var(--text-secondary)" /> {product.sku}</div></td>
                    <td style={{ fontWeight: 500 }}>{product.name}</td>
                    <td>
                      <span style={{ color: product.category?.name ? 'var(--text-primary)' : 'var(--text-secondary)', fontStyle: product.category?.name ? 'normal' : 'italic' }}>
                        {product.category?.name || 'Keine'}
                      </span>
                    </td>
                    <td>
                      <span style={{ color: product.manufacturer?.name ? 'var(--text-primary)' : 'var(--text-secondary)', fontStyle: product.manufacturer?.name ? 'normal' : 'italic' }}>
                        {product.manufacturer?.name || 'Keiner'}
                      </span>
                    </td>
                    <td>€{product.price.toFixed(2)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`badge ${product.stock_quantity > 10 ? 'badge-active' : 'badge-warning'}`}>
                        {product.stock_quantity}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{product.hs_code || '-'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <button className="btn btn-secondary" onClick={() => handleEditClick(product)} style={{ padding: '6px 12px', fontSize: '12px' }}>Bearbeiten</button>
                        <a 
                          href="/mdr/devices" 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 8px', display: 'inline-flex', alignItems: 'center' }}
                          title="MDR Geräteakte & Seriennummern"
                        >
                          <ShieldCheck size={14} color="var(--accent-primary)" />
                        </a>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                          onClick={() => handleDeleteProduct(product.id)}
                          title="Produkt löschen"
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
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={handleCloseModal}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px' }}>{editingProduct ? 'Produkt bearbeiten' : 'Neues Produkt hinzufügen'}</h2>
            
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Produktname</label>
                <input type="text" className="form-control" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label>SKU (Artikelnummer)</label>
                <input type="text" className="form-control" value={sku} onChange={e => setSku(e.target.value)} required />
              </div>
              <div className="form-group">
                <label>Textbaustein (wird auf Dokumenten gedruckt)</label>
                <textarea 
                  className="form-control" 
                  value={description} 
                  onChange={e => setDescription(e.target.value)} 
                  rows={3} 
                  placeholder="Zusätzliche Informationen, die auf Angeboten und Rechnungen unter dem Produktnamen erscheinen sollen." 
                />
              </div>
              <div className="form-group">
                <label>Lieferumfang (wird auf Dokumenten gedruckt)</label>
                <textarea 
                  className="form-control" 
                  value={scopeOfDelivery} 
                  onChange={e => setScopeOfDelivery(e.target.value)} 
                  rows={2} 
                  placeholder="z.B. 1x Hauptgerät, 1x Netzkabel, 1x Bedienungsanleitung" 
                />
              </div>
              <div className="form-group">
                <label>Kategorie</label>
                <select className="form-control" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                  <option value="">-- Keine Kategorie --</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Hersteller</label>
                <select className="form-control" value={manufacturerId} onChange={e => setManufacturerId(e.target.value)}>
                  <option value="">-- Keiner --</option>
                  {manufacturers.map(man => (
                    <option key={man.id} value={man.id}>{man.name}</option>
                  ))}
                </select>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Hersteller und Bestellungen können unter <strong>Beschaffung</strong> verwaltet werden.
                </p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Verkaufspreis (€)</label>
                  <input type="number" step="0.01" className="form-control" value={price} onChange={e => setPrice(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>Einkaufspreis (€)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="form-control" 
                    value={cost} 
                    onChange={e => {
                      const newCost = e.target.value;
                      setCost(newCost);
                      const costVal = parseFloat(newCost);
                      if (!isNaN(costVal) && costVal > 0) {
                        const calculatedPrice = (costVal / 0.40).toFixed(2);
                        setPrice(calculatedPrice);
                      }
                    }} 
                    required 
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">HS Code (Zolltarifnummer)</label>
                <input
                  type="text"
                  className="form-control"
                  value={hsCode}
                  onChange={(e) => setHsCode(e.target.value)}
                  placeholder="z.B. 85437090"
                />
              </div>
              <div className="form-group">
                <label>Lagerbestand</label>
                <input type="number" className="form-control" value={stockQuantity} onChange={e => setStockQuantity(e.target.value)} required />
              </div>

              <div className="form-group" style={{ marginTop: '12px' }}>
                <label>Produktbild</label>
                {imageUrl ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-start', background: 'rgba(255, 255, 255, 0.05)', padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
                    <img src={imageUrl} alt="Produkt Vorschau" style={{ maxHeight: '65px', maxWidth: '100%', objectFit: 'contain', background: '#fff', padding: '6px', borderRadius: '4px' }} />
                    <button type="button" className="btn btn-secondary" style={{ fontSize: '12px', padding: '6px 12px', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }} onClick={() => setImageUrl('')}>
                      Bild entfernen
                    </button>
                  </div>
                ) : (
                  <div style={{ border: '2px dashed var(--border-color)', borderRadius: '12px', padding: '16px', textAlign: 'center', position: 'relative', background: 'rgba(15,23,42,0.2)' }}>
                    <Upload size={24} color="var(--text-secondary)" style={{ marginBottom: '6px' }} />
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: 0 }}>
                      {uploadingImage ? 'Lade hoch...' : 'Produktbild hochladen (PNG/JPG/WEBP)'}
                    </p>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                      style={{
                        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer'
                      }}
                    />
                  </div>
                )}
              </div>

              <div style={{ marginTop: '16px', background: 'var(--bg-base)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={16} color="var(--accent-primary)" /> MDR & Medizinprodukt
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Seriennummern, Prüfprotokolle und UDI-Akte verwalten
                  </div>
                </div>
                <a 
                  href="/mdr/devices"
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '12px', textDecoration: 'none' }}
                >
                  MDR Akte öffnen
                </a>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={handleCloseModal}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">{editingProduct ? 'Speichern' : 'Erstellen'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Products;
