import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  ShieldCheck, 
  Package, 
  AlertTriangle, 
  FileCheck, 
  Award, 
  XCircle, 
  CheckCircle2, 
  Globe, 
  Clock, 
  ArrowRight,
  RefreshCw,
  FolderOpen
} from 'lucide-react';

export default function MdrDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>({
    total_devices: 0,
    devices_in_stock: 0,
    devices_sold: 0,
    blocked_devices: 0,
    incomplete_docs_count: 0,
    certs_expiring_90d: 0,
    certs_expiring_30d: 0,
    certs_expired: 0,
    pending_inspections: 0,
    failed_inspections: 0,
    swiss_deliveries: 0,
    open_tasks: []
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/api/mdr/dashboard/stats');
      setStats(data);
    } catch (e) {
      console.error('Failed to load MDR stats', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px', height: '42px', borderRadius: '10px',
              background: 'linear-gradient(135deg, #00b8ec 0%, #6366f1 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
            }}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>MDR & Geräteverwaltung</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13px' }}>
                EU-MDR 2017/745 Konformitätsüberwachung, Gerätedossiers & Schweizer MedDO
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            className="btn btn-secondary" 
            onClick={fetchStats}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Aktualisieren
          </button>
          <button 
            className="btn btn-primary"
            onClick={() => navigate('/mdr/devices')}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Package size={16} />
            Gerätedatenbank öffnen
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
        gap: '16px' 
      }}>
        {/* Gesamt */}
        <div className="card" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate('/mdr/devices')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                Geräte Gesamt
              </div>
              <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '6px', color: 'var(--text-primary)' }}>
                {stats.total_devices}
              </div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(0, 184, 236, 0.15)', color: '#00b8ec' }}>
              <Package size={22} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '14px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <span>Lager: <strong style={{ color: 'var(--text-primary)' }}>{stats.devices_in_stock}</strong></span>
            <span>•</span>
            <span>Verkauft: <strong style={{ color: 'var(--text-primary)' }}>{stats.devices_sold}</strong></span>
          </div>
        </div>

        {/* Freigabestatus / Ampel */}
        <div className="card" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate('/mdr/devices?status=GESPERRT')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                Gesperrte Geräte
              </div>
              <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '6px', color: stats.blocked_devices > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {stats.blocked_devices}
              </div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: stats.blocked_devices > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)', color: stats.blocked_devices > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {stats.blocked_devices > 0 ? <XCircle size={22} /> : <CheckCircle2 size={22} />}
            </div>
          </div>
          <div style={{ marginTop: '14px', fontSize: '12px', color: stats.blocked_devices > 0 ? 'var(--danger)' : 'var(--success)' }}>
            {stats.blocked_devices > 0 ? 'Sofortige Überprüfung nötig' : 'Alle Geräte freigegeben'}
          </div>
        </div>

        {/* Zertifikate Status */}
        <div className="card" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate('/mdr/certificates')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                Zertifikate Ablauf
              </div>
              <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '6px', color: stats.certs_expired > 0 ? 'var(--danger)' : (stats.certs_expiring_30d > 0 ? 'var(--warning)' : 'var(--text-primary)') }}>
                {stats.certs_expiring_90d + stats.certs_expired}
              </div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.15)', color: 'var(--warning)' }}>
              <Award size={22} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px', fontSize: '12px' }}>
            <span style={{ color: 'var(--danger)' }}>Abgelaufen: <strong>{stats.certs_expired}</strong></span>
            <span>•</span>
            <span style={{ color: 'var(--warning)' }}>≤30 Tage: <strong>{stats.certs_expiring_30d}</strong></span>
          </div>
        </div>

        {/* Prüfungen */}
        <div className="card" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate('/mdr/inspections')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                Prüfungen / STK
              </div>
              <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '6px', color: stats.failed_inspections > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
                {stats.pending_inspections}
              </div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' }}>
              <FileCheck size={22} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px', fontSize: '12px' }}>
            <span>Ausstehend: <strong>{stats.pending_inspections}</strong></span>
            <span>•</span>
            <span style={{ color: stats.failed_inspections > 0 ? 'var(--danger)' : 'inherit' }}>
              Mängel: <strong>{stats.failed_inspections}</strong>
            </span>
          </div>
        </div>

        {/* Schweiz / MedDO Exporte */}
        <div className="card" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate('/mdr/compliance')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                Schweiz Exporte (CH)
              </div>
              <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '6px', color: 'var(--text-primary)' }}>
                {stats.swiss_deliveries}
              </div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
              <Globe size={22} />
            </div>
          </div>
          <div style={{ marginTop: '14px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            CH-REP & Swissmedic Nachweise
          </div>
        </div>
      </div>

      {/* Traffic Light Compliance Summary & Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        {/* Compliance Ampel Status */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} color="var(--accent-primary)" />
            Compliance-Status & Ampelbewertung
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ 
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
              padding: '12px 16px', borderRadius: '8px', 
              background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)' 
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 8px var(--success)' }} />
                <span style={{ fontSize: '13px', fontWeight: 500 }}>Freigegeben & Konform</span>
              </div>
              <span style={{ fontWeight: 700, color: 'var(--success)' }}>
                {Math.max(0, stats.total_devices - stats.blocked_devices - stats.incomplete_docs_count)}
              </span>
            </div>

            <div style={{ 
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
              padding: '12px 16px', borderRadius: '8px', 
              background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.2)' 
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--warning)', boxShadow: '0 0 8px var(--warning)' }} />
                <span style={{ fontSize: '13px', fontWeight: 500 }}>Prüfung erforderlich / Unvollständig</span>
              </div>
              <span style={{ fontWeight: 700, color: 'var(--warning)' }}>
                {stats.incomplete_docs_count + stats.pending_inspections}
              </span>
            </div>

            <div style={{ 
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
              padding: '12px 16px', borderRadius: '8px', 
              background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)' 
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--danger)', boxShadow: '0 0 8px var(--danger)' }} />
                <span style={{ fontSize: '13px', fontWeight: 500 }}>Gesperrt oder Kritischer Mangel</span>
              </div>
              <span style={{ fontWeight: 700, color: 'var(--danger)' }}>
                {stats.blocked_devices + stats.failed_inspections + stats.certs_expired}
              </span>
            </div>
          </div>

          <div style={{ marginTop: '20px', fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Hinweis: Konformitätsbewertung erfolgt dynamisch gemäß EU-MDR 2017/745. Geräte ohne gültige EU-Konformitätserklärung oder mit überfälliger Sicherheitsprüfung werden automatisch als prüfpflichtig markiert.
          </div>
        </div>

        {/* Offene Compliance Aufgaben */}
        <div className="card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={18} color="var(--warning)" />
              Offene Compliance-Aufgaben ({stats.open_tasks?.length || 0})
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '250px', overflowY: 'auto' }}>
            {(!stats.open_tasks || stats.open_tasks.length === 0) ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                <CheckCircle2 size={32} color="var(--success)" style={{ margin: '0 auto 8px auto', display: 'block' }} />
                Keine kritischen Compliance-Aufgaben offen. Alle Akten sind auf aktuellem Stand.
              </div>
            ) : (
              stats.open_tasks.map((task: any, idx: number) => (
                <div 
                  key={idx}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 14px', borderRadius: '8px',
                    background: 'var(--bg-base)', border: '1px solid var(--border-color)',
                    fontSize: '13px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{
                      padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600,
                      background: task.type === 'BLOCK' || task.type === 'EXPIRED' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                      color: task.type === 'BLOCK' || task.type === 'EXPIRED' ? 'var(--danger)' : 'var(--warning)'
                    }}>
                      {task.type}
                    </span>
                    <span>{task.text}</span>
                  </div>
                  {task.link && (
                    <button 
                      onClick={() => navigate(task.link)}
                      className="btn btn-secondary" 
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      Öffnen
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modul-Schnellzugriff (8 Untermenüs) */}
      <div className="card" style={{ padding: '24px' }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600 }}>
          MDR & Geräteverwaltung Module
        </h3>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', 
          gap: '14px' 
        }}>
          {[
            { title: 'Gerätedatenbank', desc: 'Seriennummern, Akten, Freigaben & Historie', path: '/mdr/devices', icon: Package },
            { title: 'Produkt- und Modellakten', desc: 'MDR-Modelle, UDI-DI, Risikoklassen & CH-REP', path: '/mdr/models', icon: FolderOpen },
            { title: 'Prüfprotokolle', desc: 'Wareneingangs-, Sicherheits- & DIN EN 62353 Prüfungen', path: '/mdr/inspections', icon: FileCheck },
            { title: 'Zertifikate', desc: 'CE-Zertifikate, DoC, ISO 13485 & Ablaufwarnungen', path: '/mdr/certificates', icon: Award },
            { title: 'Dokumentenverwaltung', desc: 'Revisionssichere Aktenablage, Upload & Versionierung', path: '/mdr/documents', icon: FileCheck },
            { title: 'Wartung & Prüftermine', desc: 'STK/MTK Intervalle, Kalender & Fristenkontrolle', path: '/mdr/maintenance', icon: Clock },
            { title: 'Compliance & Schweiz', desc: 'Swissmedic Registrierungen & lückenloser Audit-Trail', path: '/mdr/compliance', icon: Globe },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div 
                key={idx}
                onClick={() => navigate(item.path)}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: '14px',
                  padding: '16px', borderRadius: '10px', cursor: 'pointer',
                  background: 'var(--bg-base)', border: '1px solid var(--border-color)',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--accent-primary)')}
                onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border-color)')}
              >
                <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(0, 184, 236, 0.1)', color: 'var(--accent-primary)' }}>
                  <Icon size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    {item.title}
                    <ArrowRight size={14} color="var(--text-secondary)" />
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {item.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
