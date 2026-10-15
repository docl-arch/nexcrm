import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  ShieldCheck, 
  Globe, 
  History, 
  Search, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  FileText, 
  Download, 
  Info,
  Calendar,
  User,
  Package
} from 'lucide-react';

export default function MdrCompliance() {
  const [activeTab, setActiveTab] = useState<'swiss' | 'audit'>('swiss');
  const [swissDeliveries, setSwissDeliveries] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [swissRes, auditRes] = await Promise.all([
        axios.get('/api/mdr/compliance/swiss'),
        axios.get('/api/mdr/compliance/audit-trail')
      ]);
      setSwissDeliveries(swissRes.data || []);
      setAuditLogs(auditRes.data || []);
    } catch (e) {
      console.error('Error fetching compliance data', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getSwissmedicBadge = (status: string) => {
    switch (status) {
      case 'BESTAETIGT':
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <CheckCircle2 size={12} /> Bestätigt (Behördennachweis vorliegend)
          </span>
        );
      case 'EINGEREICHT':
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(245, 158, 11, 0.2)', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <AlertTriangle size={12} /> Eingereicht (Warte auf Bestätigung)
          </span>
        );
      case 'AUSSTEHEND':
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <XCircle size={12} /> Ausstehend
          </span>
        );
      default:
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 500,
            background: 'rgba(255, 255, 255, 0.08)', color: 'var(--text-secondary)'
          }}>
            {status || 'Nicht erforderlich'}
          </span>
        );
    }
  };

  const filteredSwiss = swissDeliveries.filter((item: any) => 
    item.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
    item.serialNumber?.toLowerCase().includes(search.toLowerCase()) ||
    item.customer?.toLowerCase().includes(search.toLowerCase()) ||
    item.modelName?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredAudit = auditLogs.filter((log: any) =>
    log.action?.toLowerCase().includes(search.toLowerCase()) ||
    log.details?.toLowerCase().includes(search.toLowerCase()) ||
    log.userName?.toLowerCase().includes(search.toLowerCase()) ||
    log.device?.serialNumber?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck size={26} color="var(--accent-primary)" />
            Compliance-Überwachung & Schweizer MedDO
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Dokumentation regulatorischer Vorgaben (EU-MDR 2017/745, MedDO CH-REP) & lückenloser Audit-Trail
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '10px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
        <button 
          className={`btn ${activeTab === 'swiss' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('swiss')}
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Globe size={16} />
          Schweiz & Drittland-Compliance (MedDO)
        </button>
        <button 
          className={`btn ${activeTab === 'audit' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('audit')}
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <History size={16} />
          Systemweiter Audit-Trail ({auditLogs.length})
        </button>
      </div>

      {/* Search */}
      <div className="card" style={{ padding: '16px' }}>
        <div style={{ position: 'relative', maxWidth: '400px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder={activeTab === 'swiss' ? "Geräte-ID, SN, Modell oder Kunde suchen..." : "Aktion, Benutzer, Details suchen..."}
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>
      </div>

      {/* TAB 1: SCHWEIZ MEDDO COMPLIANCE */}
      {activeTab === 'swiss' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Regulatory Information Banner */}
          <div style={{ 
            background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', 
            borderRadius: '10px', padding: '16px', display: 'flex', gap: '14px', alignItems: 'flex-start' 
          }}>
            <Info size={22} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '13px', lineHeight: 1.5 }}>
              <strong style={{ color: '#ef4444' }}>Regulatorische Anforderungen für Lieferungen in die Schweiz (MedDO):</strong><br />
              Gemäß Schweizer Medizinprodukteverordnung (MedDO) benötigen Medizinprodukte aus dem EU-Raum einen benannten 
              <strong> Schweizer Bevollmächtigten (CH-REP)</strong> auf der Kennzeichnung sowie eine ordnungsgemäße Notifizierung bei 
              <strong> Swissmedic</strong>. Zoll- und Ausfuhrdokumente müssen revisionssicher in der Geräteakte archiviert sein.
              <br />
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px', display: 'block' }}>
                Hinweis: Registrierungen werden im System erst dann als "Bestätigt" ausgewiesen, wenn der behördliche Nachweis vorliegt.
              </span>
            </div>
          </div>

          {/* Swiss Deliveries Table */}
          <div className="card table-container" style={{ padding: 0 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Geräte-ID & SN</th>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Modell & Klasse</th>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Kunde in der Schweiz</th>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>CH-REP (Bevollmächtigter)</th>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Swissmedic Status</th>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>DoC / Konformität</th>
                  <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Zolldokumente</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      Lade Schweizer Lieferdaten...
                    </td>
                  </tr>
                ) : filteredSwiss.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      <Globe size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                      Keine Geräte mit Lieferland Schweiz erfasst.
                    </td>
                  </tr>
                ) : (
                  filteredSwiss.map((item: any) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }} className="table-row-hover">
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>{item.deviceId}</div>
                        <div style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-secondary)' }}>SN: {item.serialNumber}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 500, fontSize: '13px' }}>{item.modelName}</div>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Klasse {item.riskClass}</span>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                        <div style={{ fontWeight: 500 }}>{item.customer || 'Lager'}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          Lieferdatum: {item.deliveryDate ? new Date(item.deliveryDate).toLocaleDateString('de-DE') : 'Ausstehend'}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                        {item.swissRepName ? (
                          <div style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{item.swissRepName}</div>
                        ) : (
                          <span style={{ color: 'var(--danger)', fontSize: '11px', fontWeight: 600 }}>Fehlt!</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {getSwissmedicBadge(item.swissmedicStatus)}
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                        {item.hasDoc ? (
                          <span style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={14} /> Vorhanden
                          </span>
                        ) : (
                          <span style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <XCircle size={14} /> Fehlt
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                        {item.hasCustomsDoc ? (
                          <span style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={14} /> Archiviert
                          </span>
                        ) : (
                          <span style={{ color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <AlertTriangle size={14} /> Ausstehend
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="card table-container" style={{ padding: 0 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Zeitpunkt</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Aktion</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Gerät / Objekt</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Details</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Benutzer</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Lade Audit-Trail...
                  </td>
                </tr>
              ) : filteredAudit.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    <History size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                    Noch keine Audit-Einträge vorhanden.
                  </td>
                </tr>
              ) : (
                filteredAudit.map((log: any) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleString('de-DE')}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ 
                        padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600,
                        background: 'rgba(0, 184, 236, 0.15)', color: 'var(--accent-primary)' 
                      }}>
                        {log.action}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px' }}>
                      {log.device ? (
                        <div>
                          <strong>{log.device.deviceId}</strong>
                          <span style={{ color: 'var(--text-secondary)', marginLeft: '6px' }}>(SN: {log.device.serialNumber})</span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>System</span>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px' }}>
                      {log.details}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                      {log.userName || 'System'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
