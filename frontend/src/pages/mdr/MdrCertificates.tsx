import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Award, 
  Plus, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Download, 
  Eye, 
  Calendar, 
  X, 
  Upload, 
  Clock,
  Building
} from 'lucide-react';
import { DropZone } from '../../components/DropZone';

export default function MdrCertificates() {
  const [certificates, setCertificates] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form State
  const [certType, setCertType] = useState('CE-Zertifikat (Anhang IX MDR)');
  const [certNumber, setCertNumber] = useState('');
  const [issuer, setIssuer] = useState('TÜV SÜD Product Service GmbH (NB 0123)');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [manufacturerName, setManufacturerName] = useState('Doc Laser Medical GmbH');
  const [modelId, setModelId] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('VERIFIZIERT');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [certRes, modRes] = await Promise.all([
        axios.get('/api/mdr/certificates'),
        axios.get('/api/mdr/models')
      ]);
      setCertificates(certRes.data || []);
      setModels(modRes.data || []);
    } catch (e) {
      console.error('Failed to load certificates', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certNumber || !expiryDate) {
      alert('Bitte Zertifikatsnummer und Ablaufdatum angeben.');
      return;
    }

    setSaving(true);
    try {
      const data = new FormData();
      data.append('certType', certType);
      data.append('certNumber', certNumber);
      data.append('issuer', issuer);
      data.append('issueDate', issueDate);
      data.append('expiryDate', expiryDate);
      data.append('manufacturerName', manufacturerName);
      if (modelId) data.append('modelId', modelId);
      data.append('verificationStatus', verificationStatus);
      data.append('notes', notes);
      if (file) data.append('file', file);

      await axios.post('/api/mdr/certificates', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setShowCreateModal(false);
      setCertNumber('');
      setExpiryDate('');
      setFile(null);
      fetchData();
    } catch (err: any) {
      alert('Fehler beim Speichern: ' + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  const getExpiryBadge = (expiryStr: string) => {
    if (!expiryStr) return null;
    const now = new Date();
    const exp = new Date(expiryStr);
    const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span style={{ 
          padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
          background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '4px'
        }}>
          <XCircle size={12} /> Abgelaufen ({Math.abs(diffDays)}d)
        </span>
      );
    } else if (diffDays <= 30) {
      return (
        <span style={{ 
          padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
          background: 'rgba(245, 158, 11, 0.2)', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '4px'
        }}>
          <AlertTriangle size={12} /> Läuft ab in {diffDays}d
        </span>
      );
    } else if (diffDays <= 90) {
      return (
        <span style={{ 
          padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
          background: 'rgba(245, 158, 11, 0.15)', color: '#d97706', display: 'inline-flex', alignItems: 'center', gap: '4px'
        }}>
          <Clock size={12} /> Läuft ab in {diffDays}d
        </span>
      );
    } else {
      return (
        <span style={{ 
          padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
          background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px'
        }}>
          <CheckCircle2 size={12} /> Gültig ({diffDays}d)
        </span>
      );
    }
  };

  const filteredCerts = certificates.filter((c: any) => {
    const matchesSearch = 
      c.certNumber?.toLowerCase().includes(search.toLowerCase()) ||
      c.issuer?.toLowerCase().includes(search.toLowerCase()) ||
      c.certType?.toLowerCase().includes(search.toLowerCase()) ||
      c.manufacturerName?.toLowerCase().includes(search.toLowerCase()) ||
      c.model?.modelName?.toLowerCase().includes(search.toLowerCase());

    return matchesSearch;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Award size={26} color="var(--accent-primary)" />
            Zertifikatsverwaltung
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Überwachung von CE-Zertifikaten, ISO 13485, EU-Konformitätserklärungen mit 30/90-Tage Ablaufwarnung
          </p>
        </div>

        <button 
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Plus size={18} />
          Neues Zertifikat erfassen
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Zertifikatsnummer, Aussteller, Modell suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>
      </div>

      {/* Certificates Table */}
      <div className="card table-container" style={{ padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Zertifikatstyp</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Zertifikatsnummer</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Aussteller / Benannte Stelle</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Hersteller & Modell</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Gültig bis</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Ablaufstatus</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Dokument</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Lade Zertifikate...
                </td>
              </tr>
            ) : filteredCerts.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <Award size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                  Keine Zertifikate hinterlegt. Klicken Sie oben auf "Neues Zertifikat erfassen".
                </td>
              </tr>
            ) : (
              filteredCerts.map((c: any) => (
                <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color)' }} className="table-row-hover">
                  <td style={{ padding: '14px 16px', fontWeight: 600, fontSize: '13px' }}>
                    {c.certType}
                  </td>
                  <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                    {c.certNumber}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    <div>{c.issuer}</div>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    <div style={{ fontWeight: 500 }}>{c.model?.modelName || 'Alle Modelle'}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>{c.manufacturerName}</div>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    {c.expiryDate ? new Date(c.expiryDate).toLocaleDateString('de-DE') : 'Unbefristet'}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {getExpiryBadge(c.expiryDate)}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    {c.filePath ? (
                      <a 
                        href={`/api/mdr/documents/${c.documentId}/view`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary"
                        style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Eye size={12} /> Anzeigen
                      </a>
                    ) : (
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Kein PDF</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Neues Zertifikat erfassen */}
      {showCreateModal && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '700px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={20} color="var(--accent-primary)" />
                Neues Zertifikat hinterlegen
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
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zertifikatstyp *</label>
                  <select 
                    className="form-control"
                    value={certType}
                    onChange={e => setCertType(e.target.value)}
                  >
                    <option value="CE-Zertifikat (Anhang IX MDR)">CE-Zertifikat (Anhang IX MDR)</option>
                    <option value="EU-Konformitätserklärung (DoC)">EU-Konformitätserklärung (DoC)</option>
                    <option value="ISO 13485 Qualitätsmanagement">ISO 13485 Qualitätsmanagement</option>
                    <option value="MDR Konformitätsbescheinigung">MDR Konformitätsbescheinigung</option>
                    <option value="Freiverkaufszertifikat (CFS)">Freiverkaufszertifikat (CFS)</option>
                    <option value="Schweizer MedDO Notifizierung">Schweizer MedDO Notifizierung</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zertifikatsnummer *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={certNumber}
                    onChange={e => setCertNumber(e.target.value)}
                    placeholder="z.B. G1 012345 0001 Rev. 02"
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Aussteller / Benannte Stelle *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={issuer}
                    onChange={e => setIssuer(e.target.value)}
                    placeholder="z.B. TÜV SÜD (NB 0123)"
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zugehöriges Gerätemodell</label>
                  <select 
                    className="form-control"
                    value={modelId}
                    onChange={e => setModelId(e.target.value)}
                  >
                    <option value="">-- Gültig für alle Modelle / Allgemein --</option>
                    {models.map(m => (
                      <option key={m.id} value={m.id}>{m.modelName} ({m.deviceType})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Ausstellungsdatum</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={issueDate}
                    onChange={e => setIssueDate(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Ablaufdatum *</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={expiryDate}
                    onChange={e => setExpiryDate(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Hersteller</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={manufacturerName}
                    onChange={e => setManufacturerName(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zertifikatsdokument (PDF)</label>
                  <DropZone
                    variant="compact"
                    accept=".pdf,.png,.jpg,.jpeg"
                    selectedFiles={file}
                    onClearSelected={() => setFile(null)}
                    onFilesSelected={files => setFile(files[0] || null)}
                    label="Zertifikat hier ablegen oder klicken"
                  />
                </div>
              </div>

              <div style={{ marginTop: '16px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Bemerkungen / Geltungsbereich</label>
                <textarea 
                  className="form-control" 
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Geltungsbereich der Zertifizierung, Auditberichtsnummer..."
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
                  disabled={saving}
                >
                  {saving ? 'Speichere...' : 'Zertifikat speichern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
