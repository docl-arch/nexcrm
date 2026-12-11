import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Package, 
  Search, 
  Plus, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  FileText, 
  Download, 
  Upload, 
  History, 
  Eye, 
  Trash2, 
  ShieldCheck, 
  Clock, 
  User, 
  Globe, 
  X,
  FileCheck,
  ChevronRight
} from 'lucide-react';
import { DropZone } from '../../components/DropZone';

export default function MdrDevices() {
  const [devices, setDevices] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [riskClassFilter, setRiskClassFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [activeDossierTab, setActiveDossierTab] = useState<'details' | 'docs' | 'inspections' | 'history'>('details');

  // Form State for New Device
  const [formData, setFormData] = useState<any>({
    deviceId: `DEV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    productId: '',
    modelId: '',
    deviceType: '',
    modelName: '',
    serialNumber: '',
    lotNumber: '',
    basicUdiDi: '',
    udiDi: '',
    udiPi: '',
    riskClass: 'IIa',
    ceMarking: true,
    notifiedBody: '0123',
    manufacturerName: '',
    supplierName: '',
    manufacturingDate: '',
    incomingDate: new Date().toISOString().split('T')[0],
    deliveryCountry: 'DE',
    notes: ''
  });

  // Upload state inside Dossier
  const [uploadDocType, setUploadDocType] = useState('Prüfbericht');
  const [uploadDocTitle, setUploadDocTitle] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Status update state inside Dossier
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  // Fetch initial data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [devRes, modRes, prodRes, custRes] = await Promise.all([
        axios.get('/api/mdr/devices'),
        axios.get('/api/mdr/models'),
        axios.get('/api/products').catch(() => ({ data: [] })),
        axios.get('/api/customers').catch(() => ({ data: [] }))
      ]);
      setDevices(devRes.data || []);
      setModels(modRes.data || []);
      const sortedProds = (prodRes.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
      setCustomers(custRes.data || []);
    } catch (e) {
      console.error('Error fetching devices', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchDeviceDossier = async (id: string) => {
    try {
      const { data } = await axios.get(`/api/mdr/devices/${id}`);
      setSelectedDevice(data);
    } catch (e) {
      console.error('Failed to load device details', e);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.serialNumber) {
      alert('Bitte Seriennummer angeben.');
      return;
    }

    try {
      await axios.post('/api/mdr/devices', formData);
      setShowCreateModal(false);
      // Reset form
      setFormData({
        deviceId: `DEV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        productId: '',
        modelId: '',
        deviceType: '',
        modelName: '',
        serialNumber: '',
        lotNumber: '',
        basicUdiDi: '',
        udiDi: '',
        udiPi: '',
        riskClass: 'IIa',
        ceMarking: true,
        notifiedBody: '0123',
        manufacturerName: '',
        supplierName: '',
        manufacturingDate: '',
        incomingDate: new Date().toISOString().split('T')[0],
        deliveryCountry: 'DE',
        notes: ''
      });
      fetchData();
    } catch (err: any) {
      alert('Fehler beim Anlegen des Geräts: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!selectedDevice) return;
    setUpdatingStatus(true);
    try {
      await axios.put(`/api/mdr/devices/${selectedDevice.id}/status`, {
        status: newStatus,
        reason: statusNote || undefined
      });
      setStatusNote('');
      await fetchDeviceDossier(selectedDevice.id);
      fetchData();
    } catch (e: any) {
      alert('Fehler bei Statusänderung: ' + (e.response?.data?.error || e.message));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCustomerAssign = async (customerId: string) => {
    if (!selectedDevice) return;
    try {
      await axios.put(`/api/mdr/devices/${selectedDevice.id}`, {
        customerId: customerId || null,
        status: customerId ? 'BEI_KUNDE' : 'AUF_LAGER',
        deliveryDate: customerId ? new Date().toISOString().split('T')[0] : null
      });
      await fetchDeviceDossier(selectedDevice.id);
      fetchData();
    } catch (e: any) {
      alert('Fehler bei Kundenzuordnung: ' + (e.response?.data?.error || e.message));
    }
  };

  const handleDocUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !selectedDevice) return;

    setUploading(true);
    const data = new FormData();
    data.append('file', uploadFile);
    data.append('title', uploadDocTitle || uploadFile.name);
    data.append('docType', uploadDocType);
    data.append('deviceId', selectedDevice.id);
    if (selectedDevice.modelId) {
      data.append('modelId', selectedDevice.modelId);
    }

    try {
      await axios.post('/api/mdr/documents', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadFile(null);
      setUploadDocTitle('');
      await fetchDeviceDossier(selectedDevice.id);
    } catch (err: any) {
      alert('Fehler beim Dokument-Upload: ' + (err.response?.data?.error || err.message));
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDevice = async (id: string) => {
    if (!confirm('Gerät wirklich löschen? Diese Aktion wird im Audit-Trail protokolliert.')) return;
    try {
      await axios.delete(`/api/mdr/devices/${id}`);
      if (selectedDevice?.id === id) setSelectedDevice(null);
      fetchData();
    } catch (e: any) {
      alert('Fehler beim Löschen: ' + (e.response?.data?.error || e.message));
    }
  };

  // Filtered devices
  const filteredDevices = devices.filter((d: any) => {
    const matchesSearch = 
      d.serialNumber?.toLowerCase().includes(search.toLowerCase()) ||
      d.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
      d.modelName?.toLowerCase().includes(search.toLowerCase()) ||
      d.deviceType?.toLowerCase().includes(search.toLowerCase()) ||
      d.customer?.name?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = !statusFilter || d.status === statusFilter;
    const matchesRisk = !riskClassFilter || d.riskClass === riskClassFilter;
    const matchesCountry = !countryFilter || d.deliveryCountry === countryFilter;

    return matchesSearch && matchesStatus && matchesRisk && matchesCountry;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'FREIGEGEBEN':
        return <span style={{ background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Freigegeben</span>;
      case 'AUF_LAGER':
        return <span style={{ background: 'rgba(0, 184, 236, 0.2)', color: 'var(--accent-primary)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Auf Lager</span>;
      case 'BEI_KUNDE':
        return <span style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Bei Kunde</span>;
      case 'IN_PRUEFUNG':
        return <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: 'var(--warning)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>In Prüfung</span>;
      case 'GESPERRT':
        return <span style={{ background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Gesperrt</span>;
      case 'WARTUNG':
        return <span style={{ background: 'rgba(217, 119, 6, 0.2)', color: '#d97706', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Wartung / STK</span>;
      default:
        return <span style={{ background: 'rgba(148, 163, 184, 0.2)', color: 'var(--text-secondary)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>{status}</span>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Package size={26} color="var(--accent-primary)" />
            MDR Gerätedatenbank
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Zentrale Erfassung physischer Medizinprodukte gemäß EU-MDR 2017/745 mit UDI & Aktenführung
          </p>
        </div>

        <button 
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Plus size={18} />
          Neues Gerät erfassen
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Seriennr., Geräte-ID, Modell oder Kunde suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>

        <select 
          className="form-control"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          style={{ width: '160px', height: '40px' }}
        >
          <option value="">Alle Status</option>
          <option value="AUF_LAGER">Auf Lager</option>
          <option value="FREIGEGEBEN">Freigegeben</option>
          <option value="BEI_KUNDE">Bei Kunde</option>
          <option value="IN_PRUEFUNG">In Prüfung</option>
          <option value="GESPERRT">Gesperrt</option>
          <option value="WARTUNG">Wartung</option>
        </select>

        <select 
          className="form-control"
          value={riskClassFilter}
          onChange={e => setRiskClassFilter(e.target.value)}
          style={{ width: '140px', height: '40px' }}
        >
          <option value="">Alle Risikoklassen</option>
          <option value="I">Klasse I</option>
          <option value="IIa">Klasse IIa</option>
          <option value="IIb">Klasse IIb</option>
          <option value="III">Klasse III</option>
        </select>

        <select 
          className="form-control"
          value={countryFilter}
          onChange={e => setCountryFilter(e.target.value)}
          style={{ width: '140px', height: '40px' }}
        >
          <option value="">Alle Länder</option>
          <option value="DE">Deutschland (DE)</option>
          <option value="CH">Schweiz (CH)</option>
          <option value="AT">Österreich (AT)</option>
        </select>
      </div>

      {/* Devices Table */}
      <div className="card table-container" style={{ padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Geräte-ID</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Modell & Typ</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Seriennummer / LOT</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>UDI-DI</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Klasse</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Status</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Kunde / Land</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Lade Gerätedaten...
                </td>
              </tr>
            ) : filteredDevices.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <Package size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                  Keine Medizinprodukte gefunden. Klicken Sie oben auf "Neues Gerät erfassen".
                </td>
              </tr>
            ) : (
              filteredDevices.map((d: any) => (
                <tr 
                  key={d.id} 
                  style={{ borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }}
                  onClick={() => {
                    fetchDeviceDossier(d.id);
                  }}
                  className="table-row-hover"
                >
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                      {d.deviceId}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 500, fontSize: '13px' }}>{d.modelName || d.deviceType || '–'}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{d.manufacturerName || 'Kein Hersteller'}</div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: '13px' }}>{d.serialNumber}</div>
                    {d.lotNumber && <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>LOT: {d.lotNumber}</div>}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                    {d.udiDi || '–'}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <span style={{ 
                      padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600,
                      background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' 
                    }}>
                      Klasse {d.riskClass}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {getStatusBadge(d.status)}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {d.customer ? (
                      <div style={{ fontSize: '13px', fontWeight: 500 }}>{d.customer.name}</div>
                    ) : (
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Lagerbestand</div>
                    )}
                    <div style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-secondary)' }}>
                      {d.deliveryCountry === 'CH' ? '🇨🇭 Schweiz' : `${d.deliveryCountry || 'DE'}`}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }} onClick={e => e.stopPropagation()}>
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px 10px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                        onClick={() => fetchDeviceDossier(d.id)}
                      >
                        <Eye size={14} /> Akte
                      </button>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px 8px', color: 'var(--danger)' }}
                        onClick={() => handleDeleteDevice(d.id)}
                        title="Gerät löschen"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Neues Gerät anlegen */}
      {showCreateModal && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '750px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Package size={20} color="var(--accent-primary)" />
                Neues Medizinprodukt anlegen
              </h2>
              <button 
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Geräte-ID *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.deviceId}
                    onChange={e => setFormData({ ...formData, deviceId: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Seriennummer (SN) *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.serialNumber}
                    onChange={e => setFormData({ ...formData, serialNumber: e.target.value })}
                    placeholder="z.B. SN-2026-99881"
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MDR-Modell auswählen</label>
                  <select 
                    className="form-control"
                    value={formData.modelId}
                    onChange={e => {
                      const mod = models.find(m => m.id === e.target.value);
                      if (mod) {
                        setFormData({
                          ...formData,
                          modelId: mod.id,
                          modelName: mod.modelName,
                          deviceType: mod.deviceType,
                          riskClass: mod.riskClass,
                          udiDi: mod.udiDi || formData.udiDi,
                          basicUdiDi: mod.basicUdiDi || formData.basicUdiDi,
                          manufacturerName: mod.manufacturerName || formData.manufacturerName,
                          productId: mod.productId || formData.productId
                        });
                      } else {
                        setFormData({ ...formData, modelId: e.target.value });
                      }
                    }}
                  >
                    <option value="">-- Kein oder neues Modell --</option>
                    {models.map(m => (
                      <option key={m.id} value={m.id}>{m.modelName} ({m.deviceType})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Verknüpfter ERP-Artikel</label>
                  <select 
                    className="form-control"
                    value={formData.productId}
                    onChange={e => setFormData({ ...formData, productId: e.target.value })}
                  >
                    <option value="">-- Kein Artikel --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku || p.id})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Modellbezeichnung *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.modelName}
                    onChange={e => setFormData({ ...formData, modelName: e.target.value })}
                    placeholder="z.B. NexLaser Diodenlaser Pro 808"
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Gerätetyp / Kategorie</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.deviceType}
                    onChange={e => setFormData({ ...formData, deviceType: e.target.value })}
                    placeholder="z.B. Medizinisches Lasersystem"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>LOT / Chargennummer</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.lotNumber}
                    onChange={e => setFormData({ ...formData, lotNumber: e.target.value })}
                    placeholder="z.B. LOT-2026-A"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MDR Risikoklasse</label>
                  <select 
                    className="form-control"
                    value={formData.riskClass}
                    onChange={e => setFormData({ ...formData, riskClass: e.target.value })}
                  >
                    <option value="I">Klasse I</option>
                    <option value="IIa">Klasse IIa</option>
                    <option value="IIb">Klasse IIb</option>
                    <option value="III">Klasse III</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Basic UDI-DI</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.basicUdiDi}
                    onChange={e => setFormData({ ...formData, basicUdiDi: e.target.value })}
                    placeholder="z.B. 4012345NEXLASER808XX"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>UDI-DI (GS1 / HIBC)</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.udiDi}
                    onChange={e => setFormData({ ...formData, udiDi: e.target.value })}
                    placeholder="z.B. (01)04012345678901"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Hersteller (Legal Manufacturer)</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.manufacturerName}
                    onChange={e => setFormData({ ...formData, manufacturerName: e.target.value })}
                    placeholder="z.B. Doc Laser Medical GmbH"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Lieferland / Bestimmungsland</label>
                  <select 
                    className="form-control"
                    value={formData.deliveryCountry}
                    onChange={e => setFormData({ ...formData, deliveryCountry: e.target.value })}
                  >
                    <option value="DE">Deutschland (DE)</option>
                    <option value="CH">Schweiz (CH - MedDO)</option>
                    <option value="AT">Österreich (AT)</option>
                    <option value="EU">EU-Ausland</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Wareneingangsdatum</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={formData.incomingDate}
                    onChange={e => setFormData({ ...formData, incomingDate: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '24px' }}>
                  <input 
                    type="checkbox"
                    id="ceCheck"
                    checked={formData.ceMarking}
                    onChange={e => setFormData({ ...formData, ceMarking: e.target.checked })}
                  />
                  <label htmlFor="ceCheck" style={{ fontSize: '13px', cursor: 'pointer' }}>
                    CE-Kennzeichnung vorhanden (Benannte Stelle: {formData.notifiedBody || '0123'})
                  </label>
                </div>
              </div>

              <div style={{ marginTop: '16px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Bemerkungen</label>
                <textarea 
                  className="form-control" 
                  rows={2}
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Zusätzliche Hinweise, Zubehör oder interne Notizen..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Abbrechen
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                >
                  Gerät in Datenbank anlegen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Vollständige Digitale Geräteakte (Dossier) */}
      {selectedDevice && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '900px', width: '100%', maxHeight: '92vh', overflowY: 'auto', padding: '24px' }}>
            {/* Dossier Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '18px', fontWeight: 700 }}>Geräteakte: {selectedDevice.deviceId}</span>
                  {getStatusBadge(selectedDevice.status)}
                  <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(255,255,255,0.1)' }}>
                    Klasse {selectedDevice.riskClass}
                  </span>
                  {selectedDevice.deliveryCountry === 'CH' && (
                    <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444' }}>
                      🇨🇭 Schweiz (MedDO)
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {selectedDevice.modelName} • SN: <strong style={{ color: 'var(--text-primary)' }}>{selectedDevice.serialNumber}</strong>
                </div>
              </div>

              <button 
                onClick={() => setSelectedDevice(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Dossier Navigation Tabs */}
            <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', marginBottom: '20px' }}>
              <button 
                className={`btn ${activeDossierTab === 'details' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 14px', fontSize: '13px' }}
                onClick={() => setActiveDossierTab('details')}
              >
                Stammdaten & Freigabe
              </button>
              <button 
                className={`btn ${activeDossierTab === 'docs' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 14px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
                onClick={() => setActiveDossierTab('docs')}
              >
                <FileText size={14} />
                Dokumente ({selectedDevice.documents?.length || 0})
              </button>
              <button 
                className={`btn ${activeDossierTab === 'inspections' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 14px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
                onClick={() => setActiveDossierTab('inspections')}
              >
                <FileCheck size={14} />
                Prüfungen ({selectedDevice.inspections?.length || 0})
              </button>
              <button 
                className={`btn ${activeDossierTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 14px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
                onClick={() => setActiveDossierTab('history')}
              >
                <History size={14} />
                Audit-Trail ({selectedDevice.history?.length || 0})
              </button>
            </div>

            {/* TAB 1: DETAILS & FREIGABEN */}
            {activeDossierTab === 'details' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Status Switcher & Action Bar */}
                <div style={{ 
                  background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', 
                  border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px' 
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>Freigabestatus steuern:</div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button 
                        className="btn btn-secondary"
                        style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--success)', borderColor: 'var(--success)' }}
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange('FREIGEGEBEN')}
                      >
                        <CheckCircle2 size={14} style={{ marginRight: '4px' }} /> Freigeben
                      </button>
                      <button 
                        className="btn btn-secondary"
                        style={{ background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)', borderColor: 'var(--danger)' }}
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange('GESPERRT')}
                      >
                        <XCircle size={14} style={{ marginRight: '4px' }} /> Gerät sperren
                      </button>
                      <button 
                        className="btn btn-secondary"
                        style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--warning)', borderColor: 'var(--warning)' }}
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange('IN_PRUEFUNG')}
                      >
                        <Clock size={14} style={{ marginRight: '4px' }} /> In Prüfung setzen
                      </button>
                      <button 
                        className="btn btn-secondary"
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange('AUF_LAGER')}
                      >
                        Lagerbestand
                      </button>
                    </div>
                  </div>
                  <div>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="Optionaler Freigabevermerk / Begründung für Audit-Trail..."
                      value={statusNote}
                      onChange={e => setStatusNote(e.target.value)}
                      style={{ fontSize: '12px' }}
                    />
                  </div>
                </div>

                {/* Kundenzuordnung */}
                <div style={{ 
                  background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', 
                  border: '1px solid var(--border-color)' 
                }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <User size={16} /> Kundenzuordnung & Auslieferung
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Kunde auswählen</label>
                      <select 
                        className="form-control"
                        value={selectedDevice.customerId || ''}
                        onChange={e => handleCustomerAssign(e.target.value)}
                        style={{ marginTop: '4px' }}
                      >
                        <option value="">-- Nicht zugeordnet (Auf Lager) --</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.id}>{c.name} {c.customer_number ? `(${c.customer_number})` : ''}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Lieferdatum</label>
                      <div style={{ marginTop: '6px', fontSize: '13px', fontWeight: 500 }}>
                        {selectedDevice.deliveryDate ? new Date(selectedDevice.deliveryDate).toLocaleDateString('de-DE') : 'Noch nicht ausgeliefert'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* UDI & Regulatory Specs Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>UDI & Identifikation</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
                      <div><span style={{ color: 'var(--text-secondary)' }}>Basic UDI-DI:</span> <strong style={{ fontFamily: 'monospace' }}>{selectedDevice.basicUdiDi || '–'}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>UDI-DI:</span> <strong style={{ fontFamily: 'monospace' }}>{selectedDevice.udiDi || '–'}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>UDI-PI:</span> <strong style={{ fontFamily: 'monospace' }}>{selectedDevice.udiPi || '–'}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>Seriennummer:</span> <strong style={{ fontFamily: 'monospace' }}>{selectedDevice.serialNumber}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>LOT-Nummer:</span> <strong>{selectedDevice.lotNumber || '–'}</strong></div>
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>MDR & Konformität</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
                      <div><span style={{ color: 'var(--text-secondary)' }}>Risikoklasse:</span> <strong>Klasse {selectedDevice.riskClass}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>CE-Kennzeichnung:</span> <strong>{selectedDevice.ceMarking ? `Ja (NB ${selectedDevice.notifiedBody || '0123'})` : 'Nein'}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>Hersteller:</span> <strong>{selectedDevice.manufacturerName || '–'}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>Wareneingang:</span> <strong>{selectedDevice.incomingDate ? new Date(selectedDevice.incomingDate).toLocaleDateString('de-DE') : '–'}</strong></div>
                      <div><span style={{ color: 'var(--text-secondary)' }}>Letzte Prüfung:</span> <strong>{selectedDevice.inspectionDate ? new Date(selectedDevice.inspectionDate).toLocaleDateString('de-DE') : 'Keine Prüfung'}</strong></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: DOKUMENTE */}
            {activeDossierTab === 'docs' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Upload Form */}
                <form onSubmit={handleDocUpload} style={{ 
                  background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', 
                  border: '1px solid var(--border-color)', display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '12px', alignItems: 'flex-end' 
                }}>
                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Dokumenttyp</label>
                    <select 
                      className="form-control" 
                      value={uploadDocType}
                      onChange={e => setUploadDocType(e.target.value)}
                    >
                      <option value="Prüfbericht">Prüfbericht</option>
                      <option value="CE-Zertifikat">CE-Zertifikat</option>
                      <option value="EU-Konformitätserklärung">EU-Konformitätserklärung (DoC)</option>
                      <option value="Bedienungsanleitung">Bedienungsanleitung (IFU)</option>
                      <option value="Servicehandbuch">Servicehandbuch</option>
                      <option value="Zoll- und Importdokument">Zoll- / Importdokument</option>
                      <option value="Wartungsunterlage">Wartungsunterlage</option>
                      <option value="Foto">Foto</option>
                      <option value="Sonstiges">Sonstiges</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Datei auswählen</label>
                    <DropZone
                      variant="compact"
                      selectedFiles={uploadFile}
                      onClearSelected={() => setUploadFile(null)}
                      onFilesSelected={files => setUploadFile(files[0] || null)}
                      label="Datei hier ablegen oder klicken"
                    />
                  </div>
                  <button 
                    type="submit" 
                    className="btn btn-primary"
                    disabled={uploading || !uploadFile}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Upload size={16} /> Hochladen
                  </button>
                </form>

                {/* Documents List */}
                <div className="table-container" style={{ padding: 0 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Doc-ID</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Titel / Typ</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Version</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Datum</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Aktionen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!selectedDevice.documents || selectedDevice.documents.length === 0) ? (
                        <tr>
                          <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            Noch keine Dokumente für dieses Gerät hochgeladen.
                          </td>
                        </tr>
                      ) : (
                        selectedDevice.documents.map((doc: any) => (
                          <tr key={doc.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '12px', color: 'var(--accent-primary)' }}>
                              {doc.docNumber}
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              <div style={{ fontWeight: 500, fontSize: '13px' }}>{doc.title}</div>
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{doc.docType}</span>
                            </td>
                            <td style={{ padding: '10px 14px', fontSize: '12px' }}>v{doc.version}</td>
                            <td style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                              {new Date(doc.createdAt).toLocaleDateString('de-DE')}
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                <a 
                                  href={`/api/mdr/documents/${doc.id}/view`} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="btn btn-secondary" 
                                  style={{ padding: '4px 8px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                >
                                  <Eye size={12} /> Anzeigen
                                </a>
                                <a 
                                  href={`/api/mdr/documents/${doc.id}/download`} 
                                  className="btn btn-secondary" 
                                  style={{ padding: '4px 8px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                >
                                  <Download size={12} /> Download
                                </a>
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

            {/* TAB 3: PRÜFUNGEN */}
            {activeDossierTab === 'inspections' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Historie aller durchgeführten Prüfungen, Wareneingangskontrollen & STK
                  </div>
                  <button 
                    className="btn btn-primary"
                    style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                    onClick={() => {
                      window.location.href = `/mdr/inspections?newForDevice=${selectedDevice.id}`;
                    }}
                  >
                    <Plus size={14} /> Neue Prüfung durchführen
                  </button>
                </div>

                <div className="table-container" style={{ padding: 0 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Prüfnummer</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Prüfart</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Datum & Prüfer</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Ergebnis</th>
                        <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Prüfbericht</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!selectedDevice.inspections || selectedDevice.inspections.length === 0) ? (
                        <tr>
                          <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                            Noch keine Prüfungen für dieses Gerät hinterlegt.
                          </td>
                        </tr>
                      ) : (
                        selectedDevice.inspections.map((insp: any) => (
                          <tr key={insp.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '12px', color: 'var(--accent-primary)' }}>
                              {insp.inspectionNumber}
                            </td>
                            <td style={{ padding: '10px 14px', fontSize: '13px', fontWeight: 500 }}>
                              {insp.inspectionType}
                            </td>
                            <td style={{ padding: '10px 14px', fontSize: '12px' }}>
                              <div>{new Date(insp.inspectionDate).toLocaleDateString('de-DE')}</div>
                              <span style={{ color: 'var(--text-secondary)' }}>{insp.inspectorName}</span>
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              <span style={{ 
                                padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600,
                                background: insp.result === 'BESTANDEN' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                                color: insp.result === 'BESTANDEN' ? 'var(--success)' : 'var(--danger)'
                              }}>
                                {insp.result}
                              </span>
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                              <a 
                                href={`/api/mdr/inspections/${insp.id}/pdf`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-secondary"
                                style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Download size={12} /> PDF Bericht
                              </a>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: AUDIT TRAIL */}
            {activeDossierTab === 'history' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Lückenloses Audit-Protokoll gemäß ISO 13485 & MDR für lückenlose Rückverfolgbarkeit
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(!selectedDevice.history || selectedDevice.history.length === 0) ? (
                    <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>
                      Keine Protokolleinträge vorhanden.
                    </div>
                  ) : (
                    selectedDevice.history.map((h: any) => (
                      <div 
                        key={h.id}
                        style={{
                          padding: '10px 14px', borderRadius: '6px',
                          background: 'var(--bg-base)', border: '1px solid var(--border-color)',
                          fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{h.action}</div>
                          <div style={{ color: 'var(--text-primary)', marginTop: '2px' }}>{h.details}</div>
                        </div>
                        <div style={{ textAlign: 'right', color: 'var(--text-secondary)', fontSize: '11px' }}>
                          <div>{new Date(h.createdAt).toLocaleString('de-DE')}</div>
                          <div>{h.userName || 'System'}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
