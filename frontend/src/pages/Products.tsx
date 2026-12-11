import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, Tag, X, Upload, ArrowUp, ArrowDown, Trash2, ShieldCheck, FolderPlus, Folder, FileText, ExternalLink } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';
import { DropZone } from '../components/DropZone';

export interface ProductDocument {
  id: string;
  file_name: string;
  file_path: string;
  mime_type: string;
  uploaded_at: string;
}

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
  documents?: ProductDocument[];
}

const Products = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');

  // Category Management State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  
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

  // Documents State
  const [productDocuments, setProductDocuments] = useState<ProductDocument[]>([]);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [tempProductId, setTempProductId] = useState<string>('');
  const [viewingDocsProduct, setViewingDocsProduct] = useState<Product | null>(null);

  const uploadProductDocuments = async (files: File[], targetProdId?: string) => {
    if (!files || files.length === 0) return;
    const entityId = targetProdId || (editingProduct ? editingProduct.id : tempProductId);
    if (!entityId) return;

    setUploadingDocs(true);
    try {
      const uploaded: ProductDocument[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('entity_type', 'product_document');
        formData.append('entity_id', entityId);
        const res = await axios.post('/api/uploads', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        uploaded.push(res.data);
      }

      setProductDocuments(prev => [...prev, ...uploaded]);

      const effectiveProdId = targetProdId || (editingProduct ? editingProduct.id : null);
      if (effectiveProdId) {
        setProducts(prev => prev.map(p => p.id === effectiveProdId ? { ...p, documents: [...(p.documents || []), ...uploaded] } : p));
        if (viewingDocsProduct && viewingDocsProduct.id === effectiveProdId) {
          setViewingDocsProduct(prev => prev ? { ...prev, documents: [...(prev.documents || []), ...uploaded] } : null);
        }
      }
    } catch (error) {
      console.error('Error uploading product documents', error);
      alert('Fehler beim Hochladen der Dokumente.');
    } finally {
      setUploadingDocs(false);
    }
  };

  const handleDeleteProductDocument = async (docId: string, docName: string) => {
    if (!confirm(`Möchten Sie das Dokument "${docName}" wirklich löschen?`)) return;
    try {
      await axios.delete(`/api/uploads/${docId}`);
      setProductDocuments(prev => prev.filter(d => d.id !== docId));
      if (editingProduct) {
        setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, documents: (p.documents || []).filter(d => d.id !== docId) } : p));
      }
      if (viewingDocsProduct) {
        setViewingDocsProduct(prev => prev ? { ...prev, documents: (prev.documents || []).filter(d => d.id !== docId) } : null);
        setProducts(prev => prev.map(p => p.id === viewingDocsProduct.id ? { ...p, documents: (p.documents || []).filter(d => d.id !== docId) } : p));
      }
    } catch (error) {
      console.error('Error deleting product document:', error);
      alert('Fehler beim Löschen des Dokuments.');
    }
  };

  const uploadProductImage = async (file: File) => {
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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadProductImage(file);
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchManufacturers();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get('/api/products');
      const sortedProds = (response.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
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

  const handleAddCategory = async (e?: React.FormEvent, callbackSetCurrent = false) => {
    if (e) e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    setIsAddingCategory(true);
    try {
      const response = await axios.post('/api/categories', { name: trimmed });
      const createdCategory = response.data;
      setNewCategoryName('');
      await fetchCategories();
      if (callbackSetCurrent) {
        setCategoryId(createdCategory.id);
      }
    } catch (error: any) {
      console.error('Error adding category', error);
      alert(error.response?.data?.error || 'Fehler beim Anlegen der Kategorie.');
    } finally {
      setIsAddingCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string, catName: string) => {
    const productCount = products.filter(p => p.category?.id === id).length;
    const confirmMsg = productCount > 0
      ? `Möchten Sie die Kategorie "${catName}" wirklich löschen? Bei ${productCount} zugeordneten Produkt(en) wird die Kategorie auf "Keine" gesetzt.`
      : `Möchten Sie die Kategorie "${catName}" wirklich löschen?`;

    if (!confirm(confirmMsg)) return;

    try {
      await axios.delete(`/api/categories/${id}`);
      setSelectedCategoryIds(prev => prev.filter(catId => catId !== id));
      if (categoryId === id) {
        setCategoryId('');
      }
      if (selectedCategoryFilter === id) {
        setSelectedCategoryFilter('all');
      }
      await fetchCategories();
      await fetchProducts();
    } catch (error: any) {
      console.error('Error deleting category', error);
      alert(error.response?.data?.error || 'Fehler beim Löschen der Kategorie.');
    }
  };

  const handleBulkDeleteCategories = async () => {
    if (selectedCategoryIds.length === 0) return;
    if (!confirm(`Möchten Sie die ${selectedCategoryIds.length} ausgewählten Kategorien wirklich löschen?`)) return;

    try {
      await axios.post('/api/categories/bulk-delete', { ids: selectedCategoryIds });
      if (selectedCategoryIds.includes(categoryId)) {
        setCategoryId('');
      }
      if (selectedCategoryIds.includes(selectedCategoryFilter)) {
        setSelectedCategoryFilter('all');
      }
      setSelectedCategoryIds([]);
      await fetchCategories();
      await fetchProducts();
    } catch (error: any) {
      console.error('Error bulk deleting categories', error);
      alert(error.response?.data?.error || 'Fehler beim Löschen der Kategorien.');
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
      setProductDocuments(product.documents || []);
      setTempProductId('');
      setIsModalOpen(true);
    } catch (err: any) {
      console.error('Crash in handleEditClick:', err);
      alert('Absturz beim Bearbeiten-Klick: ' + err.message);
    }
  };

  const handleNewClick = () => {
    let nextNum = 1;
    if (products && products.length > 0) {
      const numericSkus = products
        .map(p => {
          const match = (p.sku || '').match(/\d+/);
          return match ? parseInt(match[0], 10) : 0;
        })
        .filter(n => !isNaN(n));
      if (numericSkus.length > 0) {
        nextNum = Math.max(...numericSkus) + 1;
      }
    }
    const nextSku = String(nextNum).padStart(4, '0');

    setEditingProduct(null);
    setName('');
    setSku(nextSku);
    setDescription('');
    setScopeOfDelivery('');
    setPrice('');
    setCost('');
    setStockQuantity('');
    setCategoryId('');
    setManufacturerId('');
    setImageUrl('');
    setHsCode('');
    setProductDocuments([]);
    setTempProductId('temp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9));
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
    setProductDocuments([]);
    setTempProductId('');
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
        const res = await axios.post('/api/products', payload);
        const createdProduct = res.data;
        if (tempProductId && productDocuments.length > 0 && createdProduct?.id) {
          try {
            await axios.post('/api/uploads/reassign', {
              entity_type: 'product_document',
              old_entity_id: tempProductId,
              new_entity_id: createdProduct.id
            });
          } catch (reassignErr) {
            console.error('Error reassigning documents:', reassignErr);
          }
        }
      }
      
      handleCloseModal();
      fetchProducts();
    } catch (error: any) {
      console.error('Error saving product', error);
      alert(error.response?.data?.error || 'Fehler beim Speichern des Artikels. Bitte stellen Sie sicher, dass die Artikel-Nr. für diesen Mandanten noch nicht vergeben ist.');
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
    const matchesQuery = !query || (
      (product.name && product.name.toLowerCase().includes(query)) ||
      (product.sku && product.sku.toLowerCase().includes(query)) ||
      (product.category?.name && product.category.name.toLowerCase().includes(query)) ||
      (product.manufacturer?.name && product.manufacturer.name.toLowerCase().includes(query))
    );

    const matchesCategory = 
      selectedCategoryFilter === 'all' ||
      (selectedCategoryFilter === 'none' && !product.category) ||
      (product.category?.id === selectedCategoryFilter);

    return matchesQuery && matchesCategory;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1>Produktdatenbank</h1>
          <p className="page-subtitle" style={{ margin: 0 }}>Verwalten Sie Ihr Inventar, Ihre Artikel und Kategorien.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={() => setIsCategoryModalOpen(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <FolderPlus size={16} /> Kategorien verwalten
          </button>
          <button 
            type="button" 
            className="btn btn-primary" 
            onClick={handleNewClick}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={16} /> Neues Produkt
          </button>
        </div>
      </div>

      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '400px' }}>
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
          <div style={{ minWidth: '220px' }}>
            <select 
              className="form-control" 
              value={selectedCategoryFilter} 
              onChange={e => setSelectedCategoryFilter(e.target.value)}
            >
              <option value="all">Alle Kategorien ({products.length})</option>
              <option value="none">Ohne Kategorie ({products.filter(p => !p.category).length})</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({products.filter(p => p.category?.id === cat.id).length})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th onClick={() => handleSort('sku')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Artikel-Nr. {renderSortIcon('sku')}</div>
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
                <th>Dokumente</th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center' }}>Lade Daten...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center' }}>Keine Produkte gefunden.</td></tr>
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
                      {product.documents && product.documents.length > 0 ? (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setViewingDocsProduct(product);
                            setProductDocuments(product.documents || []);
                          }}
                          style={{
                            padding: '4px 8px',
                            fontSize: '12px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'rgba(59, 130, 246, 0.12)',
                            borderColor: 'rgba(59, 130, 246, 0.3)',
                            color: 'var(--accent-primary)'
                          }}
                          title={`${product.documents.length} Dokument(e) anzeigen & verwalten`}
                        >
                          <FileText size={14} />
                          <span>{product.documents.length}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setViewingDocsProduct(product);
                            setProductDocuments([]);
                          }}
                          style={{
                            padding: '4px 8px',
                            fontSize: '11px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: 'var(--text-secondary)',
                            opacity: 0.7
                          }}
                          title="Dokumente hochladen"
                        >
                          <Upload size={12} /> +
                        </button>
                      )}
                    </td>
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
                <label>Artikel-Nr.</label>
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ margin: 0 }}>Kategorie</label>
                  <button 
                    type="button" 
                    onClick={() => setIsCategoryModalOpen(true)}
                    style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', padding: 0 }}
                  >
                    <FolderPlus size={13} /> Kategorien verwalten
                  </button>
                </div>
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
                  <DropZone
                    variant="area"
                    accept="image/*"
                    disabled={uploadingImage}
                    isUploading={uploadingImage}
                    uploadingText="Lade hoch..."
                    onFilesSelected={files => uploadProductImage(files[0])}
                    label="Produktbild hier ablegen oder klicken"
                    hint="Unterstützt PNG, JPG, WEBP"
                  />
                )}
              </div>

              {/* Dokumente Upload & Verwaltung */}
              <div className="form-group" style={{ marginTop: '16px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                  <FileText size={16} color="var(--accent-primary)" />
                  Dokumente (Zertifikate, Handbücher, Datenblätter etc.)
                </label>
                <DropZone
                  variant="area"
                  multiple={true}
                  accept=".pdf,.doc,.docx,.xls,.xlsx,image/*,.zip"
                  disabled={uploadingDocs}
                  isUploading={uploadingDocs}
                  uploadingText="Lade Dokumente hoch..."
                  onFilesSelected={files => uploadProductDocuments(files)}
                  label="Dokumente hier ablegen oder klicken"
                  hint="Unterstützt PDF, Word, Excel, Bilder, ZIP (z.B. CE-Zertifikate, Handbücher, Sicherheitsdatenblätter)"
                />

                {productDocuments.length > 0 && (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Hochgeladene Dokumente ({productDocuments.length}):
                    </div>
                    {productDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          gap: '12px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden', flex: 1 }}>
                          <FileText size={18} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
                          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <a
                              href={doc.file_path}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 500, fontSize: '13px' }}
                              title={doc.file_name}
                            >
                              {doc.file_name}
                            </a>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                              {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString('de-DE') : ''}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          <a
                            href={doc.file_path}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary"
                            style={{ padding: '5px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
                            title="Öffnen"
                          >
                            <ExternalLink size={13} /> Öffnen
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteProductDocument(doc.id, doc.file_name)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--danger)',
                              cursor: 'pointer',
                              padding: '5px 8px',
                              opacity: 0.8
                            }}
                            title="Dokument löschen"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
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

      {isCategoryModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '580px', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FolderPlus size={20} color="var(--accent-primary)" />
                Kategorien verwalten
              </h2>
              <button 
                type="button" 
                onClick={() => { setIsCategoryModalOpen(false); setNewCategoryName(''); setSelectedCategoryIds([]); }}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '20px', lineHeight: 1 }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Legen Sie neue Produktkategorien an oder entfernen Sie nicht mehr benötigte Kategorien.
            </p>

            {/* Neue Kategorie anlegen */}
            <form onSubmit={e => handleAddCategory(e, Boolean(isModalOpen))} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <input 
                type="text" 
                className="form-control" 
                placeholder="Neue Kategorie (z.B. Laser, Kosmetik, Liegen...)" 
                value={newCategoryName} 
                onChange={e => setNewCategoryName(e.target.value)}
                required 
              />
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={isAddingCategory || !newCategoryName.trim()}
                style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Plus size={16} /> Anlegen
              </button>
            </form>

            {/* Mehrfachauswahl Aktionen */}
            {selectedCategoryIds.length > 0 && (
              <button 
                type="button"
                className="btn btn-secondary" 
                onClick={handleBulkDeleteCategories}
                style={{ 
                  width: '100%', 
                  background: 'rgba(239, 68, 68, 0.1)', 
                  borderColor: 'var(--danger)', 
                  color: 'var(--danger)',
                  marginBottom: '16px',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <Trash2 size={16} />
                {selectedCategoryIds.length} ausgewählte Kategorien löschen
              </button>
            )}

            {/* Kategorien-Liste */}
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden', background: 'rgba(15, 23, 42, 0.4)' }}>
              <div style={{ padding: '10px 14px', background: 'rgba(255, 255, 255, 0.03)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                <span>Kategorie ({categories.length})</span>
                <span>Zugeordnete Produkte</span>
              </div>

              {categories.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '13px' }}>
                  Keine Kategorien vorhanden. Legen Sie oben Ihre erste Kategorie an.
                </div>
              ) : (
                <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
                  {categories.map(category => {
                    const count = products.filter(p => p.category?.id === category.id).length;
                    return (
                      <div 
                        key={category.id} 
                        style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          padding: '10px 14px', 
                          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                          transition: 'background 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <input 
                            type="checkbox" 
                            checked={selectedCategoryIds.includes(category.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedCategoryIds([...selectedCategoryIds, category.id]);
                              } else {
                                setSelectedCategoryIds(selectedCategoryIds.filter(id => id !== category.id));
                              }
                            }}
                            style={{ cursor: 'pointer' }}
                          />
                          <span style={{ fontWeight: 500, fontSize: '13.5px' }}>{category.name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.06)', padding: '2px 8px', borderRadius: '12px' }}>
                            {count} {count === 1 ? 'Produkt' : 'Produkte'}
                          </span>
                          <button 
                            type="button"
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '4px', opacity: 0.8 }}
                            onClick={() => handleDeleteCategory(category.id, category.name)}
                            title={`Kategorie "${category.name}" löschen`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => { setIsCategoryModalOpen(false); setNewCategoryName(''); setSelectedCategoryIds([]); }}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {viewingDocsProduct && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '640px', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileText size={20} color="var(--accent-primary)" />
                Dokumente: {viewingDocsProduct.name}
              </h2>
              <button 
                type="button" 
                onClick={() => setViewingDocsProduct(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '20px', lineHeight: 1 }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Zertifikate, Handbücher, Sicherheitsdatenblätter und technische Daten für dieses Produkt verwalten.
            </p>

            <DropZone
              variant="area"
              multiple={true}
              accept=".pdf,.doc,.docx,.xls,.xlsx,image/*,.zip"
              disabled={uploadingDocs}
              isUploading={uploadingDocs}
              uploadingText="Lade Dokumente hoch..."
              onFilesSelected={files => uploadProductDocuments(files, viewingDocsProduct.id)}
              label="Dokumente hier ablegen oder klicken"
              hint="Unterstützt PDF, Word, Excel, Bilder, ZIP (z.B. CE-Zertifikate, Handbücher)"
            />

            <div style={{ marginTop: '20px' }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '10px' }}>
                Vorhandene Dokumente ({viewingDocsProduct.documents?.length || 0}):
              </div>

              {!viewingDocsProduct.documents || viewingDocsProduct.documents.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '13px', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
                  Noch keine Dokumente für dieses Produkt hochgeladen.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
                  {viewingDocsProduct.documents.map(doc => (
                    <div
                      key={doc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden', flex: 1 }}>
                        <FileText size={20} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <a
                            href={doc.file_path}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 500, fontSize: '13.5px' }}
                            title={doc.file_name}
                          >
                            {doc.file_name}
                          </a>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            Hochgeladen am {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString('de-DE') : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <a
                          href={doc.file_path}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
                        >
                          <ExternalLink size={13} /> Öffnen
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteProductDocument(doc.id, doc.file_name)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--danger)',
                            cursor: 'pointer',
                            padding: '6px 8px',
                            opacity: 0.8
                          }}
                          title="Dokument löschen"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setViewingDocsProduct(null)}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Products;
