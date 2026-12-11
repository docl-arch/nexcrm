import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  FolderOpen, 
  Plus, 
  Search, 
  FileText, 
  Globe, 
  ShieldCheck, 
  Package, 
  Upload, 
  Download, 
  Eye, 
  X,
  Edit,
  Trash2,
  ExternalLink
} from 'lucide-react';
import { DropZone } from '../../components/DropZone';

export default function MdrModels() {
  const [models, setModels] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedModel, setSelectedModel] = useState<any>(null);

  // Form State
  const [formData, setFormData] = useState<any>({
    modelName: '',
    modelNumber: '',
    deviceType: 'Medizinisches Lasersystem',
    riskClass: 'IIa',
    basicUdiDi: '',
    udiDi: '',
    eudamedDi: '',
    manufacturerName: 'Doc Laser Medical GmbH',
    swissRepName: '',
    swissRepAddress: '',
    swissmedicNumber: '',
    swissmedicStatus: 'NICHT_ERFORDERLICH',
    intendedPurpose: '',
    productId: ''
  });

  // Model Doc Upload
  const [uploadDocType, setUploadDocType] = useState('EU-Konformitätserklärung');
  const [uploadDocTitle, setUploadDocTitle] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [modRes, prodRes] = await Promise.all([
        axios.get('/api/mdr/models'),
        axios.get('/api/products').catch(() => ({ data: [] }))
      ]);
      setModels(modRes.data || []);
      const sortedProds = (prodRes.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
    } catch (e) {
      console.error('Error fetching models', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchModelDetails = async (id: string) => {
    try {
      const { data } = await axios.get(`/api/mdr/models/${id}`);
      setSelectedModel(data);
    } catch (e) {
      console.error('Failed to load model details', e);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.modelName) {
      alert('Bitte Modellname angeben.');
      return;
    }

    try {
      await axios.post('/api/mdr/models', formData);
      setShowCreateModal(false);
      setFormData({
        modelName: '',
        modelNumber: '',
        deviceType: 'Medizinisches Lasersystem',
        riskClass: 'IIa',
        basicUdiDi: '',
        udiDi: '',
        eudamedDi: '',
        manufacturerName: 'Doc Laser Medical GmbH',
        swissRepName: '',
        swissRepAddress: '',
        swissmedicNumber: '',
        swissmedicStatus: 'NICHT_ERFORDERLICH',
        intendedPurpose: '',
        productId: ''
      });
      fetchData();
    } catch (err: any) {
      alert('Fehler beim Speichern: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleModelDocUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !selectedModel) return;

    setUploading(true);
    const data = new FormData();
    data.append('file', uploadFile);
    data.append('title', uploadDocTitle || uploadFile.name);
    data.append('docType', uploadDocType);
    data.append('modelId', selectedModel.id);

    try {
      await axios.post('/api/mdr/documents', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadFile(null);
      setUploadDocTitle('');
      await fetchModelDetails(selectedModel.id);
      fetchData();
    } catch (err: any) {
      alert('Fehler beim Dokument-Upload: ' + (err.response?.data?.error || err.message));
    } finally {
      setUploading(false);
    }
  };

  const filteredModels = models.filter((m: any) => 
    m.modelName?.toLowerCase().includes(search.toLowerCase()) ||
    m.modelNumber?.toLowerCase().includes(search.toLowerCase()) ||
    m.deviceType?.toLowerCase().includes(search.toLowerCase()) ||
    m.basicUdiDi?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FolderOpen size={26} color="var(--accent-primary)" />
            Produkt- und Modellakten
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            MDR-Grundakten, Risikoklassen, Basic UDI-DI, Schweizer Bevollmächtigte (CH-REP) & zentrale Modelldokumente
          </p>
        </div>

        <button 
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Plus size={18} />
          Neue Modellakte anlegen
        </button>
      </div>

      {/* Search Bar */}
      <div className="card" style={{ padding: '16px' }}>
        <div style={{ position: 'relative', maxWidth: '400px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Modellname, Modellnr. oder UDI suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>
      </div>

      {/* Models Grid / Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        {loading ? (
          <div style={{ padding: '40px', color: 'var(--text-secondary)' }}>Lade Modellakten...</div>
        ) : filteredModels.length === 0 ? (
          <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)', gridColumn: '1 / -1' }}>
            Keine MDR-Modellakten gefunden. Legen Sie eine neue Akte an.
          </div>
        ) : (
          filteredModels.map((m: any) => (
            <div 
              key={m.id}
              className="card"
              style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', cursor: 'pointer' }}
              onClick={() => fetchModelDetails(m.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {m.modelName}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {m.deviceType} {m.modelNumber ? `• Nr. ${m.modelNumber}` : ''}
                  </div>
                </div>
                <span style={{ 
                  padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                  background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' 
                }}>
                  Klasse {m.riskClass}
                </span>
              </div>

              {/* Specs Grid */}
              <div style={{ 
                background: 'var(--bg-base)', padding: '12px', borderRadius: '8px', 
                border: '1px solid var(--border-color)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px' 
              }}>
                <div>
                  <div style={{ color: 'var(--text-secondary)' }}>Basic UDI-DI:</div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{m.basicUdiDi || '–'}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-secondary)' }}>UDI-DI:</div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{m.udiDi || '–'}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-secondary)' }}>Geräteanzahl:</div>
                  <div style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{m._count?.devices ?? m.devices?.length ?? 0} Geräte erfasst</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-secondary)' }}>Modelldokumente:</div>
                  <div style={{ fontWeight: 600 }}>{m._count?.documents ?? m.documents?.length ?? 0} Dokumente</div>
                </div>
              </div>

              {/* Swiss Compliance Pill */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                <Globe size={14} color={m.swissRepName ? '#ef4444' : 'var(--text-secondary)'} />
                <span style={{ color: 'var(--text-secondary)' }}>CH-REP:</span>
                <span style={{ fontWeight: 500 }}>
                  {m.swissRepName ? m.swissRepName : 'Nicht hinterlegt'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'auto', paddingTop: '8px' }}>
                <button 
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    fetchModelDetails(m.id);
                  }}
                >
                  <Eye size={14} /> Modellakte öffnen
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal: Neue Modellakte anlegen */}
      {showCreateModal && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '750px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FolderOpen size={20} color="var(--accent-primary)" />
                Neue Produkt- / Modellakte anlegen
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
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Modellbezeichnung *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.modelName}
                    onChange={e => setFormData({ ...formData, modelName: e.target.value })}
                    placeholder="z.B. NexLaser Diodenlaser 808"
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Modellnummer / Typ-Code</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.modelNumber}
                    onChange={e => setFormData({ ...formData, modelNumber: e.target.value })}
                    placeholder="z.B. MOD-808-PRO"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Gerätetyp / Zweck</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.deviceType}
                    onChange={e => setFormData({ ...formData, deviceType: e.target.value })}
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
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Basic UDI-DI (Hersteller)</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.basicUdiDi}
                    onChange={e => setFormData({ ...formData, basicUdiDi: e.target.value })}
                    placeholder="z.B. 4012345NEXLASER808XX"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>UDI-DI</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.udiDi}
                    onChange={e => setFormData({ ...formData, udiDi: e.target.value })}
                    placeholder="z.B. 04012345678901"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Verknüpfter ERP Artikel</label>
                  <select 
                    className="form-control"
                    value={formData.productId}
                    onChange={e => setFormData({ ...formData, productId: e.target.value })}
                  >
                    <option value="">-- Kein ERP-Artikel verknüpft --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku || p.id})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Hersteller (Legal Manufacturer)</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={formData.manufacturerName}
                    onChange={e => setFormData({ ...formData, manufacturerName: e.target.value })}
                  />
                </div>
              </div>

              {/* Swiss MedDO Section */}
              <div style={{ marginTop: '20px', background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <Globe size={16} color="#ef4444" />
                  Schweizer Medizinprodukteverordnung (MedDO) & CH-REP
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>CH-REP Bevollmächtigter</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={formData.swissRepName}
                      onChange={e => setFormData({ ...formData, swissRepName: e.target.value })}
                      placeholder="z.B. Swiss MedTech Rep GmbH"
                      style={{ marginTop: '4px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>CH-REP Adresse</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={formData.swissRepAddress}
                      onChange={e => setFormData({ ...formData, swissRepAddress: e.target.value })}
                      placeholder="Strasse, PLZ Ort (CH)"
                      style={{ marginTop: '4px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Swissmedic Meldenummer</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={formData.swissmedicNumber}
                      onChange={e => setFormData({ ...formData, swissmedicNumber: e.target.value })}
                      placeholder="z.B. CH-NOT-2026-001"
                      style={{ marginTop: '4px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Swissmedic Status</label>
                    <select 
                      className="form-control"
                      value={formData.swissmedicStatus}
                      onChange={e => setFormData({ ...formData, swissmedicStatus: e.target.value })}
                      style={{ marginTop: '4px' }}
                    >
                      <option value="NICHT_ERFORDERLICH">Nicht erforderlich</option>
                      <option value="AUSSTEHEND">Ausstehend</option>
                      <option value="EINGEREICHT">Eingereicht</option>
                      <option value="BESTAETIGT">Bestätigt (Behördennachweis liegt vor)</option>
                    </select>
                  </div>
                </div>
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
                  Modellakte speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Modellakte Detail mit gemeinsamen Dokumenten */}
      {selectedModel && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '850px', width: '100%', maxHeight: '92vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '18px', fontWeight: 700 }}>Modellakte: {selectedModel.modelName}</span>
                  <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(99,102,241,0.2)', color: '#818cf8' }}>
                    Klasse {selectedModel.riskClass}
                  </span>
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {selectedModel.deviceType} • Hersteller: {selectedModel.manufacturerName || '–'}
                </div>
              </div>

              <button 
                onClick={() => setSelectedModel(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Gemeinsame Modelldokumente */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} color="var(--accent-primary)" />
                Gemeinsame Modelldokumente (automatisch für alle Geräte dieses Typs gültig)
              </h3>

              {/* Upload to Model */}
              <form onSubmit={handleModelDocUpload} style={{ 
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
                    <option value="EU-Konformitätserklärung">EU-Konformitätserklärung (DoC)</option>
                    <option value="CE-Zertifikat">CE-Zertifikat</option>
                    <option value="Bedienungsanleitung">Bedienungsanleitung (IFU)</option>
                    <option value="Servicehandbuch">Servicehandbuch</option>
                    <option value="Risikomanagement-Akte">Risikomanagement-Akte</option>
                    <option value="Klinische Bewertung">Klinische Bewertung</option>
                    <option value="Datenblatt">Technisches Datenblatt</option>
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

              {/* Table of Documents */}
              <div className="table-container" style={{ padding: 0 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Doc-ID</th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Titel / Typ</th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)' }}>Datum</th>
                      <th style={{ padding: '10px 14px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Aktionen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(!selectedModel.documents || selectedModel.documents.length === 0) ? (
                      <tr>
                        <td colSpan={4} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                          Noch keine gemeinsamen Modelldokumente hochgeladen.
                        </td>
                      </tr>
                    ) : (
                      selectedModel.documents.map((doc: any) => (
                        <tr key={doc.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '12px', color: 'var(--accent-primary)' }}>
                            {doc.docNumber}
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            <div style={{ fontWeight: 500, fontSize: '13px' }}>{doc.title}</div>
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{doc.docType}</span>
                          </td>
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

              {/* Physical Units List for this Model */}
              <div style={{ marginTop: '16px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 600 }}>
                  Erfasste physische Einzelgeräte ({selectedModel.devices?.length || 0})
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {(!selectedModel.devices || selectedModel.devices.length === 0) ? (
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Keine Einzelgeräte für dieses Modell erfasst.</div>
                  ) : (
                    selectedModel.devices.map((dev: any) => (
                      <span 
                        key={dev.id} 
                        style={{
                          padding: '6px 12px', borderRadius: '6px',
                          background: 'var(--bg-base)', border: '1px solid var(--border-color)',
                          fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px'
                        }}
                      >
                        <strong style={{ color: 'var(--accent-primary)' }}>{dev.deviceId}</strong>
                        <span>(SN: {dev.serialNumber})</span>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
