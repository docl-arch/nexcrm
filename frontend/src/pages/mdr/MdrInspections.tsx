import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { 
  FileCheck, 
  Plus, 
  Search, 
  Download, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  X, 
  Check, 
  Eye, 
  Calendar, 
  User, 
  Package, 
  Sliders
} from 'lucide-react';

interface ChecklistItem {
  id: string;
  category: string;
  description: string;
  expectedValue: string;
  actualValue: string;
  passed: boolean;
  notes?: string;
}

export default function MdrInspections() {
  const location = useLocation();
  const [inspections, setInspections] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');

  // New Inspection Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedInspection, setSelectedInspection] = useState<any>(null);

  // Form State
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [inspectionType, setInspectionType] = useState('Elektrische Sicherheitsprüfung (DIN EN 62353)');
  const [inspectionStandard, setInspectionStandard] = useState('DIN EN 62353 / VDE 0751-1');
  const [inspectorName, setInspectorName] = useState('Prüfingenieur Max Mustermann');
  const [inspectionDate, setInspectionDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [releaseNote, setReleaseNote] = useState('Gerät entspricht den Sicherheitsanforderungen und ist für den Betrieb freigegeben.');
  const [overallResult, setOverallResult] = useState('BESTANDEN');

  // Pre-configured standard checklists for different inspection types
  const getDefaultChecklist = (type: string): ChecklistItem[] => {
    if (type.includes('Elektrische')) {
      return [
        { id: '1', category: 'Sichtprüfung', description: 'Gehäuse, Netzkabel, Stecker unbeschädigt', expectedValue: 'Keine Beschädigungen', actualValue: 'i.O.', passed: true },
        { id: '2', category: 'Sichtprüfung', description: 'Beschriftungen, Warnhinweise, UDI lesbar', expectedValue: 'Vollständig lesbar', actualValue: 'Lesbar & intakt', passed: true },
        { id: '3', category: 'Elektrische Prüfung', description: 'Schutzleiterwiderstand R_SL (Grenzwert < 0.3 Ω)', expectedValue: '< 0.30 Ω', actualValue: '0.12 Ω', passed: true },
        { id: '4', category: 'Elektrische Prüfung', description: 'Isolationswiderstand R_ISO (Grenzwert > 2.0 MΩ)', expectedValue: '> 2.0 MΩ', actualValue: '> 100 MΩ', passed: true },
        { id: '5', category: 'Elektrische Prüfung', description: 'Geräteableitstrom (Differenzstromverfahren < 500 µA)', expectedValue: '< 500 µA', actualValue: '48 µA', passed: true },
        { id: '6', category: 'Funktionsprüfung', description: 'Not-Aus-Schalter & Sicherheitsschleife', expectedValue: 'Sofortige Abschaltung', actualValue: 'Funktion einwandfrei', passed: true },
        { id: '7', category: 'Funktionsprüfung', description: 'Laser-Emissionswarnung & Pilotstrahl', expectedValue: 'Optisches Signal aktiv', actualValue: 'Aktiv', passed: true }
      ];
    } else if (type.includes('Wareneingang')) {
      return [
        { id: '1', category: 'Wareneingang', description: 'Verpackung unbeschädigt & Transportsicherung intakt', expectedValue: 'Unbeschädigt', actualValue: 'Unversehrt', passed: true },
        { id: '2', category: 'Wareneingang', description: 'Seriennummer & LOT stimmen mit Lieferschein überein', expectedValue: '100% Übereinstimmung', actualValue: 'Geprüft & identisch', passed: true },
        { id: '3', category: 'Dokumentation', description: 'EU-Konformitätserklärung (DoC) & CE beiliegend', expectedValue: 'Vorhanden', actualValue: 'Beiliegend & gültig', passed: true },
        { id: '4', category: 'Dokumentation', description: 'Bedienungsanleitung (IFU) in Landessprache beiliegend', expectedValue: 'Deutsch/Englisch vorhanden', actualValue: 'Vorhanden', passed: true },
        { id: '5', category: 'Vollständigkeit', description: 'Lieferumfang, Handstücke, Zubehör vollständig', expectedValue: 'Gemäß Packliste', actualValue: 'Vollständig', passed: true }
      ];
    } else {
      return [
        { id: '1', category: 'Sichtprüfung', description: 'Mechanischer Zustand & Gehäusesauberkeit', expectedValue: 'Einwandfrei', actualValue: 'i.O.', passed: true },
        { id: '2', category: 'Funktion', description: 'Einschalt- und Selbsttestzyklus', expectedValue: 'Erfolgreich ohne Fehlercode', actualValue: 'Erfolgreich', passed: true },
        { id: '3', category: 'Funktion', description: 'Parametereinstellung & Displayanzeige', expectedValue: 'Kalibriert & präzise', actualValue: 'Kalibriert', passed: true },
        { id: '4', category: 'Sicherheit', description: 'Abschaltung bei Störung', expectedValue: 'Sichere Abschaltung', actualValue: 'Funktionstest bestanden', passed: true }
      ];
    }
  };

  const [checklist, setChecklist] = useState<ChecklistItem[]>(getDefaultChecklist(inspectionType));

  const fetchData = async () => {
    setLoading(true);
    try {
      const [inspRes, devRes] = await Promise.all([
        axios.get('/api/mdr/inspections'),
        axios.get('/api/mdr/devices')
      ]);
      setInspections(inspRes.data || []);
      setDevices(devRes.data || []);
    } catch (e) {
      console.error('Error fetching inspections', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Pre-select device if navigated from device view (?newForDevice=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const devId = params.get('newForDevice');
    if (devId) {
      setSelectedDeviceId(devId);
      setShowCreateModal(true);
    }
  }, [location]);

  const handleTypeChange = (newType: string) => {
    setInspectionType(newType);
    setChecklist(getDefaultChecklist(newType));
    if (newType.includes('Elektrische')) {
      setInspectionStandard('DIN EN 62353 / VDE 0751-1');
    } else if (newType.includes('Wareneingang')) {
      setInspectionStandard('EU-MDR 2017/745 Art. 13/14');
    } else {
      setInspectionStandard('Hersteller-Wartungsplan / ISO 13485');
    }
  };

  const handleChecklistToggle = (index: number, passed: boolean) => {
    const next = [...checklist];
    next[index].passed = passed;
    setChecklist(next);

    // Auto-update overallResult
    const allPassed = next.every(item => item.passed);
    setOverallResult(allPassed ? 'BESTANDEN' : 'NICHT_BESTANDEN');
  };

  const handleChecklistActualChange = (index: number, val: string) => {
    const next = [...checklist];
    next[index].actualValue = val;
    setChecklist(next);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeviceId) {
      alert('Bitte wählen Sie ein Gerät aus.');
      return;
    }

    try {
      const payload = {
        deviceId: selectedDeviceId,
        inspectionType,
        inspectionStandard,
        inspectorName,
        inspectionDate,
        checklist,
        result: overallResult,
        defects: overallResult !== 'BESTANDEN' ? 'Mindestens ein Prüfpunkt entspricht nicht den Vorgaben.' : null,
        notes,
        releaseNote,
        releaseStatus: overallResult === 'BESTANDEN' ? 'FREIGEGEBEN' : 'NICHT_FREIGEGEBEN'
      };

      const res = await axios.post('/api/mdr/inspections', payload);
      setShowCreateModal(false);
      fetchData();
      
      // Prompt user to immediately view/download generated PDF
      if (res.data?.id) {
        window.open(`/api/mdr/inspections/${res.data.id}/pdf`, '_blank');
      }
    } catch (err: any) {
      alert('Fehler beim Speichern der Prüfung: ' + (err.response?.data?.error || err.message));
    }
  };

  const filteredInspections = inspections.filter((i: any) => {
    const matchesSearch = 
      i.inspectionNumber?.toLowerCase().includes(search.toLowerCase()) ||
      i.device?.serialNumber?.toLowerCase().includes(search.toLowerCase()) ||
      i.device?.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
      i.inspectorName?.toLowerCase().includes(search.toLowerCase());

    const matchesType = !typeFilter || i.inspectionType === typeFilter;
    const matchesResult = !resultFilter || i.result === resultFilter;

    return matchesSearch && matchesType && matchesResult;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck size={26} color="var(--accent-primary)" />
            Digitale Prüfprotokolle & Prüfberichte
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Elektrische Sicherheitsprüfung (DIN EN 62353), Wareneingangsprüfung & automatische PDF-Berichtserstellung
          </p>
        </div>

        <button 
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Plus size={18} />
          Prüfung durchführen
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Prüfnr., Seriennummer oder Prüfer suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>

        <select 
          className="form-control"
          value={resultFilter}
          onChange={e => setResultFilter(e.target.value)}
          style={{ width: '160px', height: '40px' }}
        >
          <option value="">Alle Ergebnisse</option>
          <option value="BESTANDEN">Bestanden</option>
          <option value="NICHT_BESTANDEN">Nicht bestanden</option>
          <option value="VORBEHALT">Mit Vorbehalt</option>
        </select>
      </div>

      {/* Inspections Table */}
      <div className="card table-container" style={{ padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Prüfnummer</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Gerät & Seriennummer</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Prüfart & Norm</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Prüfer & Datum</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Ergebnis</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Status</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>PDF Bericht</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Lade Prüfprotokolle...
                </td>
              </tr>
            ) : filteredInspections.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <FileCheck size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                  Keine Prüfprotokolle gefunden. Klicken Sie oben auf "Prüfung durchführen".
                </td>
              </tr>
            ) : (
              filteredInspections.map((insp: any) => (
                <tr 
                  key={insp.id}
                  style={{ borderBottom: '1px solid var(--border-color)' }}
                  className="table-row-hover"
                >
                  <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                    {insp.inspectionNumber}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>{insp.device?.deviceId || '–'}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                      SN: {insp.device?.serialNumber}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 500, fontSize: '13px' }}>{insp.inspectionType}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{insp.inspectionStandard || '–'}</div>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    <div>{new Date(insp.inspectionDate).toLocaleDateString('de-DE')}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>{insp.inspectorName}</div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <span style={{ 
                      padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                      background: insp.result === 'BESTANDEN' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                      color: insp.result === 'BESTANDEN' ? 'var(--success)' : 'var(--danger)'
                    }}>
                      {insp.result}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    <span style={{ color: insp.completed ? 'var(--success)' : 'var(--warning)', fontWeight: 500 }}>
                      {insp.completed ? 'Abgeschlossen' : 'Entwurf'}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <a 
                      href={`/api/mdr/inspections/${insp.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary"
                      style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Download size={14} /> PDF Bericht
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Neue Prüfung durchführen & Protokollieren */}
      {showCreateModal && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="card modal-content" style={{ maxWidth: '850px', width: '100%', maxHeight: '92vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileCheck size={20} color="var(--accent-primary)" />
                Neues Prüfprotokoll erfassen
              </h2>
              <button 
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              {/* Device & Inspection Parameters */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Prüflings-Gerät auswählen *</label>
                  <select 
                    className="form-control"
                    value={selectedDeviceId}
                    onChange={e => setSelectedDeviceId(e.target.value)}
                    required
                  >
                    <option value="">-- Gerät auswählen --</option>
                    {devices.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.deviceId} • {d.modelName} (SN: {d.serialNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Prüfart *</label>
                  <select 
                    className="form-control"
                    value={inspectionType}
                    onChange={e => handleTypeChange(e.target.value)}
                  >
                    <option value="Elektrische Sicherheitsprüfung (DIN EN 62353)">Elektrische Sicherheitsprüfung (DIN EN 62353)</option>
                    <option value="Wareneingangsprüfung">Wareneingangsprüfung</option>
                    <option value="Sichtprüfung">Sichtprüfung</option>
                    <option value="Funktionsprüfung">Funktionsprüfung</option>
                    <option value="Installationsprüfung">Installationsprüfung</option>
                    <option value="Wartungsprüfung (STK / MTK)">Wartungsprüfung (STK / MTK)</option>
                    <option value="Wiederkehrende Prüfung">Wiederkehrende Prüfung</option>
                    <option value="Nachprüfung nach Reparatur">Nachprüfung nach Reparatur</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Prüfer (Name / Signatur) *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={inspectorName}
                    onChange={e => setInspectorName(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Prüfdatum *</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={inspectionDate}
                    onChange={e => setInspectionDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Checklist Section */}
              <div style={{ marginBottom: '20px' }}>
                <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Prüfpunkte & Messwerte ({checklist.length})</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Norm: {inspectionStandard}</span>
                </div>

                <div className="table-container" style={{ padding: 0 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
                        <th style={{ padding: '8px 12px', width: '35%' }}>Prüfpunkt</th>
                        <th style={{ padding: '8px 12px', width: '25%' }}>Sollwert / Kriterium</th>
                        <th style={{ padding: '8px 12px', width: '25%' }}>Istwert / Messung</th>
                        <th style={{ padding: '8px 12px', width: '15%', textAlign: 'center' }}>Bewertung</th>
                      </tr>
                    </thead>
                    <tbody>
                      {checklist.map((item, idx) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '8px 12px' }}>
                            <div style={{ fontWeight: 500 }}>{item.description}</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{item.category}</div>
                          </td>
                          <td style={{ padding: '8px 12px', color: 'var(--text-secondary)' }}>
                            {item.expectedValue}
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <input 
                              type="text" 
                              className="form-control"
                              value={item.actualValue}
                              onChange={e => handleChecklistActualChange(idx, e.target.value)}
                              style={{ height: '30px', fontSize: '12px', padding: '4px 8px' }}
                            />
                          </td>
                          <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', gap: '4px' }}>
                              <button 
                                type="button"
                                onClick={() => handleChecklistToggle(idx, true)}
                                style={{
                                  border: 'none', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer',
                                  background: item.passed ? 'var(--success)' : 'rgba(255,255,255,0.08)',
                                  color: '#fff'
                                }}
                              >
                                i.O.
                              </button>
                              <button 
                                type="button"
                                onClick={() => handleChecklistToggle(idx, false)}
                                style={{
                                  border: 'none', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer',
                                  background: !item.passed ? 'var(--danger)' : 'rgba(255,255,255,0.08)',
                                  color: '#fff'
                                }}
                              >
                                n.i.O.
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Overall Assessment & Release */}
              <div style={{ 
                background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', 
                border: '1px solid var(--border-color)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' 
              }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Gesamtergebnis</label>
                  <select 
                    className="form-control"
                    value={overallResult}
                    onChange={e => setOverallResult(e.target.value)}
                    style={{ fontWeight: 600, color: overallResult === 'BESTANDEN' ? 'var(--success)' : 'var(--danger)' }}
                  >
                    <option value="BESTANDEN">BESTANDEN (Freigabefähig)</option>
                    <option value="NICHT_BESTANDEN">NICHT BESTANDEN (Mangelhaft / Gesperrt)</option>
                    <option value="VORBEHALT">MIT VORBEHALT (Nacharbeit erforderlich)</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Freigabevermerk für Bericht</label>
                  <input 
                    type="text" 
                    className="form-control"
                    value={releaseNote}
                    onChange={e => setReleaseNote(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ marginTop: '16px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Zusätzliche Prüfbemerkungen</label>
                <textarea 
                  className="form-control" 
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Messmittel, Seriennummer des Prüfgeräts (z.B. Fluke 99B), Umgebungsbedingungen..."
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
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <FileCheck size={16} />
                  Prüfung abschließen & PDF erzeugen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
