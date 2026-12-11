import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  FileText, 
  Upload, 
  Search, 
  Download, 
  Eye, 
  Trash2, 
  Plus, 
  Filter, 
  X, 
  Check, 
  Package, 
  FolderOpen
} from 'lucide-react';
import { DropZone } from '../../components/DropZone';

export default function MdrDocuments() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState('');

  // Upload Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [docType, setDocType] = useState('Prüfbericht');
  const [title, setTitle] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [modelId, setModelId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [docRes, devRes, modRes] = await Promise.all([
        axios.get('/api/mdr/documents'),
        axios.get('/api/mdr/devices'),
        axios.get('/api/mdr/models')
      ]);
      setDocuments(docRes.data || []);
      setDevices(devRes.data || []);
      setModels(modRes.data || []);
    } catch (e) {
      console.error('Failed to load documents', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      alert('Bitte wählen Sie eine Datei aus.');
      return;
    }

    setUploading(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('title', title || file.name);
      data.append('docType', docType);
      if (deviceId) data.append('deviceId', deviceId);
      if (modelId) data.append('modelId', modelId);

      await axios.post('/api/mdr/documents', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setShowUploadModal(false);
      setTitle('');
      setFile(null);
      setDeviceId('');
      setModelId('');
      fetchData();
    } catch (err: any) {
      alert('Fehler beim Upload: ' + (err.response?.data?.error || err.message));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Dokument wirklich löschen?')) return;
    try {
      await axios.delete(`/api/mdr/documents/${id}`);
      fetchData();
    } catch (err: any) {
      alert('Fehler beim Löschen: ' + (err.response?.data?.error || err.message));
    }
  };

  const filteredDocs = documents.filter((d: any) => {
    const matchesSearch = 
      d.title?.toLowerCase().includes(search.toLowerCase()) ||
      d.docNumber?.toLowerCase().includes(search.toLowerCase()) ||
      d.docType?.toLowerCase().includes(search.toLowerCase()) ||
      d.device?.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
      d.device?.serialNumber?.toLowerCase().includes(search.toLowerCase()) ||
      d.model?.modelName?.toLowerCase().includes(search.toLowerCase());

    const matchesType = !docTypeFilter || d.docType === docTypeFilter;

    return matchesSearch && matchesType;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={26} color="var(--accent-primary)" />
            Dokumentenverwaltung & Aktenablage
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Zentrale, revisionssichere Dokumentenablage für Konformitätserklärungen, Prüfberichte, Handbücher & Zolldokumente
          </p>
        </div>

        <button 
          className="btn btn-primary"
          onClick={() => setShowUploadModal(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Upload size={18} />
          Dokument hochladen
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Dokument-ID, Titel, Typ, Seriennr. suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>

        <select 
          className="form-control"
          value={docTypeFilter}
          onChange={e => setDocTypeFilter(e.target.value)}
          style={{ width: '200px', height: '40px' }}
        >
          <option value="">Alle Dokumenttypen</option>
          <option value="Prüfbericht">Prüfbericht</option>
          <option value="CE-Zertifikat">CE-Zertifikat</option>
          <option value="EU-Konformitätserklärung">EU-Konformitätserklärung (DoC)</option>
          <option value="MDR-Nachweis">MDR-Nachweis</option>
          <option value="Bedienungsanleitung">Bedienungsanleitung (IFU)</option>
          <option value="Servicehandbuch">Servicehandbuch</option>
          <option value="Zoll- und Importdokument">Zoll- und Importdokument</option>
          <option value="Wartungsunterlage">Wartungsunterlage</option>
          <option value="Foto">Foto</option>
          <option value="Sonstiges">Sonstiges</option>
        </select>
      </div>

      {/* Documents Table */}
      <div className="card table-container" style={{ padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Dokument-ID</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Titel & Dateiname</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Typ</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Zuordnung (Gerät / Modell)</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Version</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Upload-Datum</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Lade Dokumente...
                </td>
              </tr>
            ) : filteredDocs.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <FileText size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                  Keine Dokumente gefunden. Klicken Sie oben auf "Dokument hochladen".
                </td>
              </tr>
            ) : (
              filteredDocs.map((doc: any) => (
                <tr key={doc.id} style={{ borderBottom: '1px solid var(--border-color)' }} className="table-row-hover">
                  <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                    {doc.docNumber}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>{doc.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{doc.fileName}</div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <span style={{ 
                      padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 500,
                      background: 'rgba(255,255,255,0.08)' 
                    }}>
                      {doc.docType}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    {doc.device ? (
                      <div>
                        <strong style={{ color: 'var(--accent-primary)' }}>{doc.device.deviceId}</strong>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>SN: {doc.device.serialNumber}</div>
                      </div>
                    ) : doc.model ? (
                      <div>
                        <strong>{doc.model.modelName}</strong>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Modelldokument</div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-secondary)' }}>Allgemein</span>
                    )}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px', fontWeight: 500 }}>
                    v{doc.version}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {new Date(doc.createdAt).toLocaleDateString('de-DE')}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <a 
                        href={`/api/mdr/documents/${doc.id}/view`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="btn btn-secondary" 
                        style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Eye size={12} /> Vorschau
                      </a>
                      <a 
                        href={`/api/mdr/documents/${doc.id}/download`} 
                        className="btn btn-secondary" 
                        style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Download size={12} /> Download
                      </a>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '4px 8px', color: 'var(--danger)' }}
                        onClick={() => handleDelete(doc.id)}
                        title="Dokument löschen"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Dokument hochladen */}
      {showUploadModal && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '650px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Upload size={20} color="var(--accent-primary)" />
                Dokument in MDR-Ablage hochladen
              </h2>
              <button 
                onClick={() => setShowUploadModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Dokumententyp *</label>
                  <select 
                    className="form-control"
                    value={docType}
                    onChange={e => setDocType(e.target.value)}
                  >
                    <option value="Prüfbericht">Prüfbericht / STK-Protokoll</option>
                    <option value="CE-Zertifikat">CE-Zertifikat</option>
                    <option value="EU-Konformitätserklärung">EU-Konformitätserklärung (DoC)</option>
                    <option value="MDR-Nachweis">MDR-Nachweis</option>
                    <option value="Bedienungsanleitung">Bedienungsanleitung (IFU)</option>
                    <option value="Servicehandbuch">Servicehandbuch</option>
                    <option value="Zoll- und Importdokument">Zoll- und Importdokument</option>
                    <option value="Wartungsunterlage">Wartungsunterlage</option>
                    <option value="Installationsanleitung">Installationsanleitung</option>
                    <option value="Foto">Foto</option>
                    <option value="Sonstiges">Sonstiges</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Dokumententitel / Bezeichnung *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="z.B. CE Konformitätserklärung Rev. 4"
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zuordnung Einzelgerät</label>
                    <select 
                      className="form-control"
                      value={deviceId}
                      onChange={e => setDeviceId(e.target.value)}
                    >
                      <option value="">-- Nicht gerätespezifisch --</option>
                      {devices.map(d => (
                        <option key={d.id} value={d.id}>{d.deviceId} ({d.serialNumber})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zuordnung Produktmodell</label>
                    <select 
                      className="form-control"
                      value={modelId}
                      onChange={e => setModelId(e.target.value)}
                    >
                      <option value="">-- Nicht modellspezifisch --</option>
                      {models.map(m => (
                        <option key={m.id} value={m.id}>{m.modelName}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>Datei auswählen *</label>
                  <DropZone
                    variant="area"
                    accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.zip"
                    selectedFiles={file}
                    onClearSelected={() => setFile(null)}
                    onFilesSelected={files => setFile(files[0] || null)}
                    label="Dokument hier ablegen oder klicken"
                    hint="PDF, DOCX, XLSX, PNG, JPG, ZIP (dauerhaft in revisionssicherer Dateiablage)"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => setShowUploadModal(false)}
                >
                  Abbrechen
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={uploading}
                >
                  {uploading ? 'Wird hochgeladen...' : 'Dokument speichern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
