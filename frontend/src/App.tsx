import { useState, useEffect } from 'react';
import axios from 'axios';

// Global request interceptor to attach JWT token and active tenant only to internal API requests
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const tenant = localStorage.getItem('nexcrm_tenant') || 'doclaser';
  const url = config.url || '';
  const isInternal = url.startsWith('/') || (typeof window !== 'undefined' && url.startsWith(window.location.origin));
  if (isInternal) {
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    config.headers['x-tenant-id'] = tenant;
  }
  return config;
});
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Package, KanbanSquare, Settings as SettingsIcon, Sun, Moon, Truck, UserPlus, ShoppingBag, Clock, Cloud, Sparkles, Calendar, LogOut, Shield, ShieldCheck, FileText, Database, ChevronDown, ChevronRight, ShoppingCart, Folder, FolderOpen, Key, Lock, Server, Receipt, Calculator, FileSpreadsheet, DollarSign, Award, FileCheck, Globe } from 'lucide-react';
import { TenantProvider } from './context/TenantContext';
import { TenantSwitcher } from './components/TenantSwitcher';
import { SidebarLogo } from './components/SidebarLogo';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Products from './pages/Products';
import KanbanBoard from './pages/KanbanBoard';
import Settings from './pages/Settings';
import Expenses from './pages/Expenses';
import Euer from './pages/Euer';
import Procurement from './pages/Procurement';
import Leads from './pages/Leads';
import Sales from './pages/Sales';
import Quotes from './pages/Quotes';
import { CalendarView } from './pages/CalendarView';
import Contracts from './pages/Contracts';
import CurrencyConverter from './pages/CurrencyConverter';
import MdrDashboard from './pages/mdr/MdrDashboard';
import MdrDevices from './pages/mdr/MdrDevices';
import MdrModels from './pages/mdr/MdrModels';
import MdrInspections from './pages/mdr/MdrInspections';
import MdrCertificates from './pages/mdr/MdrCertificates';
import MdrDocuments from './pages/mdr/MdrDocuments';
import MdrMaintenance from './pages/mdr/MdrMaintenance';
import MdrCompliance from './pages/mdr/MdrCompliance';
import FinancingCalculator from './pages/FinancingCalculator';
import ImportCalculator from './pages/ImportCalculator';
import ImportVkCalculation from './pages/ImportVkCalculation';

function App() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'dark';
  });

  const [authUser, setAuthUser] = useState<any | null>(() => {
    const stored = localStorage.getItem('auth_user');
    if (!stored || stored === 'undefined') return null;
    try {
      return JSON.parse(stored);
    } catch (e) {
      localStorage.removeItem('auth_user');
      return null;
    }
  });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Setup response interceptor to handle 401 Unauthorized
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          const url = error.config?.url || '';
          // Only logout if 401 is from our own API, not external ones
          if (!url.includes('openweathermap.org') && !url.includes('er-api.com')) {
            // Token expired or invalid
            localStorage.removeItem('auth_user');
            localStorage.removeItem('simulated_user_permissions');
            localStorage.removeItem('token');
            setAuthUser(null);
          }
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  const [integrationLinks, setIntegrationLinks] = useState({
    timeTracking: '',
    nextcloud: '',
    ai: ''
  });
  const [companyLogo, setCompanyLogo] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await axios.get('/api/settings');
        setIntegrationLinks({
          timeTracking: data.time_tracking_url || '',
          nextcloud: data.nextcloud_url || '',
          ai: data.ai_url || ''
        });
        if (data.briefkopf_logo) {
          setCompanyLogo(data.briefkopf_logo);
        } else {
          setCompanyLogo('');
        }
        if (data.briefkopf_company) {
          setCompanyName(data.briefkopf_company);
        }
      } catch (error) {
        console.error('Error fetching settings:', error);
      }
    };
    fetchSettings();

    const handleLogoUpdated = (e: any) => {
      if (e.detail?.logo !== undefined) {
        setCompanyLogo(e.detail.logo);
      }
    };
    const handleTenantChanged = () => {
      fetchSettings();
    };
    window.addEventListener('logoUpdated', handleLogoUpdated);
    window.addEventListener('tenantChanged', handleTenantChanged);
    return () => {
      window.removeEventListener('logoUpdated', handleLogoUpdated);
      window.removeEventListener('tenantChanged', handleTenantChanged);
    };
  }, []);

  const [hasActiveCalendarEntry, setHasActiveCalendarEntry] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!authUser) return;
    const fetchCalendarStatus = async () => {
      try {
        const { data } = await axios.get('/api/customers');
        const todayStr = new Date().toISOString().split('T')[0];
        
        const hasActive = data.some((c: any) => {
          // Check assignment: skip if assigned to another user (unless admin)
          if (c.assigned_user_id && c.assigned_user_id !== authUser.id && authUser.role !== 'admin') return false;
          if (!c.assigned_user_id && authUser.role !== 'admin' && authUser.id) return false;

          // Sobald der Status im Kalender umgestellt wurde (z.B. Erschienen, Verschoben, Abgesagt, Nicht Erschienen),
          // erlischt der Benachrichtigungspunkt für diesen Termin
          if (c.appointment_status && c.appointment_status.trim() !== '') return false;

          const reminderDay = c.reminder_date ? c.reminder_date.split('T')[0] : null;
          const onsiteDay = c.onsite_visit_date ? c.onsite_visit_date.split('T')[0] : null;
          return (reminderDay && reminderDay <= todayStr) || (onsiteDay && onsiteDay <= todayStr);
        });
        setHasActiveCalendarEntry(Boolean(hasActive));
      } catch (e) {
        console.error('Error fetching calendar status:', e);
      }
    };
    fetchCalendarStatus();

    window.addEventListener('calendar-updated', fetchCalendarStatus);
    // Refresh every minute
    const interval = setInterval(fetchCalendarStatus, 60000);
    return () => {
      window.removeEventListener('calendar-updated', fetchCalendarStatus);
      clearInterval(interval);
    };
  }, [authUser]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const [erpExpanded, setErpExpanded] = useState(() => {
    return localStorage.getItem('erp_expanded') !== 'false';
  });

  const toggleErp = (e: React.MouseEvent) => {
    e.preventDefault();
    setErpExpanded(prev => {
      const next = !prev;
      localStorage.setItem('erp_expanded', String(next));
      return next;
    });
  };

  const [leadsExpanded, setLeadsExpanded] = useState(() => {
    return localStorage.getItem('leads_expanded') !== 'false';
  });

  const toggleLeads = (e: React.MouseEvent) => {
    e.preventDefault();
    setLeadsExpanded(prev => {
      const next = !prev;
      localStorage.setItem('leads_expanded', String(next));
      return next;
    });
  };

  const [salesExpanded, setSalesExpanded] = useState(() => {
    return localStorage.getItem('sales_expanded') !== 'false';
  });

  const toggleSales = (e: React.MouseEvent) => {
    e.preventDefault();
    setSalesExpanded(prev => {
      const next = !prev;
      localStorage.setItem('sales_expanded', String(next));
      return next;
    });
  };

  const [accountingExpanded, setAccountingExpanded] = useState(() => {
    return localStorage.getItem('accounting_expanded') !== 'false';
  });

  const toggleAccounting = (e: React.MouseEvent) => {
    e.preventDefault();
    setAccountingExpanded(prev => {
      const next = !prev;
      localStorage.setItem('accounting_expanded', String(next));
      return next;
    });
  };

  const [mdrExpanded, setMdrExpanded] = useState(() => {
    return localStorage.getItem('mdr_expanded') !== 'false';
  });

  const toggleMdr = (e: React.MouseEvent) => {
    e.preventDefault();
    setMdrExpanded(prev => {
      const next = !prev;
      localStorage.setItem('mdr_expanded', String(next));
      return next;
    });
  };

  const [allowedTabs, setAllowedTabs] = useState<string[]>([]);

  useEffect(() => {
    const handlePermissionsUpdate = () => {
      const perms = localStorage.getItem('simulated_user_permissions');
      if (perms !== null && perms !== undefined) {
        const list = perms.split(',').map(p => p.trim());
        if (!list.includes('mdr')) list.push('mdr');
        setAllowedTabs(list);
      } else {
        const userStored = localStorage.getItem('auth_user');
        if (userStored && userStored !== 'undefined') {
          try {
            const user = JSON.parse(userStored);
            if (user && typeof user === 'object') {
              let permsList = (user.permissions || '').split(',').map((p: string) => p.trim());
              if (!permsList.includes('mdr')) permsList.push('mdr');
              if (user.role === 'admin') {
                permsList = [
                  'dashboard', 'customers', 'leads', 'products', 'kanban',
                  'procurement', 'sales', 'accounting', 'contracts', 'calendar', 'timetracking', 'nextcloud', 'ai', 'settings', 'mdr'
                ];
              }
              setAllowedTabs(permsList);
              return;
            }
          } catch (e) {
            console.error('Error parsing auth_user:', e);
          }
        }
        setAllowedTabs([
          'dashboard', 'customers', 'leads', 'products', 'kanban',
          'procurement', 'sales', 'accounting', 'contracts', 'calendar', 'timetracking', 'nextcloud', 'ai', 'settings', 'mdr'
        ]);
      }
    };
    handlePermissionsUpdate();
    window.addEventListener('storage', handlePermissionsUpdate);
    return () => window.removeEventListener('storage', handlePermissionsUpdate);
  }, [authUser]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const { data } = await axios.post('/api/users/login', {
        email: loginEmail,
        password: loginPassword
      });
      const userToSave = data.user || data;
      localStorage.setItem('auth_user', JSON.stringify(userToSave));
      localStorage.setItem('simulated_user_permissions', userToSave.permissions || '');
      if (data.token) {
        localStorage.setItem('token', data.token);
      }
      setAuthUser(userToSave);
      window.dispatchEvent(new Event('storage'));
    } catch (error: any) {
      console.error('Error logging in', error);
      setLoginError(error.response?.data?.error || 'Ungültige E-Mail-Adresse oder Passwort.');
    } finally {
      setLoginLoading(false);
    }
  };

  if (!authUser) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh',
        background: 'radial-gradient(circle at 10% 20%, rgb(15, 23, 42) 0%, rgb(9, 13, 26) 90.1%)',
        position: 'relative', overflow: 'hidden', fontFamily: "'Inter', sans-serif"
      }}>
        {/* Glow Blobs */}
        <div style={{ position: 'absolute', width: '300px', height: '300px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.15)', filter: 'blur(80px)', top: '15%', left: '10%' }} />
        <div style={{ position: 'absolute', width: '400px', height: '400px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.12)', filter: 'blur(100px)', bottom: '10%', right: '10%' }} />

        <div className="glass-panel" style={{
          width: '100%', maxWidth: '420px', padding: '40px',
          backdropFilter: 'blur(16px)', background: 'rgba(30, 41, 59, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '16px',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)', zIndex: 10, position: 'relative'
        }}>
          {/* Logo / Title */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <img src="/logo.png" alt="NexCRM Logo" style={{ width: '48px', height: '48px', objectFit: 'contain', marginBottom: '12px' }} />
            <h2 style={{ fontSize: '24px', fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.5px' }}>Willkommen zurück</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '6px' }}>Melden Sie sich an, um auf NexCRM zuzugreifen.</p>
          </div>

          <form onSubmit={handleLoginSubmit}>
            {loginError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: '8px', padding: '12px', color: 'var(--danger)', fontSize: '13px',
                marginBottom: '20px', textAlign: 'center'
              }}>
                {loginError}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Benutzername oder E-Mail-Adresse</label>
              <input 
                type="text" 
                className="form-control" 
                value={loginEmail} 
                onChange={e => setLoginEmail(e.target.value)} 
                placeholder="Name oder beispiel@nexcrm.de"
                required 
                style={{ height: '45px', marginTop: '6px' }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '28px' }}>
              <label style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Passwort</label>
              <input 
                type="password" 
                className="form-control" 
                value={loginPassword} 
                onChange={e => setLoginPassword(e.target.value)} 
                placeholder="••••••••"
                required 
                style={{ height: '45px', marginTop: '6px' }}
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={loginLoading}
              style={{
                width: '100%', height: '45px', display: 'flex', justifyContent: 'center', alignItems: 'center',
                fontWeight: 600, fontSize: '14px', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s',
                background: 'linear-gradient(135deg, var(--accent-primary) 0%, rgb(99, 102, 241) 100%)',
                border: 'none', color: '#fff', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
              }}
            >
              {loginLoading ? 'Melde an...' : 'Anmelden'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <TenantProvider>
      <Router>
        <div className="app-container">
          {/* Mobile Topbar */}
          <div className="mobile-topbar">
            <SidebarLogo isMobile />
            <button 
              className="mobile-menu-btn"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              ☰
            </button>
          </div>

          <div 
            className={`mobile-overlay ${isMobileMenuOpen ? 'open' : ''}`} 
            onClick={() => setIsMobileMenuOpen(false)}
          ></div>

          {/* Sidebar */}
          <aside className={`sidebar ${isMobileMenuOpen ? 'open' : ''}`}>
            <SidebarLogo />

            {/* Mandanten-Umschalter */}
            <TenantSwitcher />
            
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {allowedTabs.includes('dashboard') && (
              <NavLink onClick={() => setIsMobileMenuOpen(false)} to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <LayoutDashboard size={20} />
                Dashboard
              </NavLink>
            )}
            {allowedTabs.includes('customers') && (
              <NavLink onClick={() => setIsMobileMenuOpen(false)} to="/customers" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Users size={20} />
                Kunden
              </NavLink>
            )}
            {allowedTabs.includes('leads') && (
              <>
                <NavLink 
                  to="/leads"
                  onClick={(e) => {
                    setIsMobileMenuOpen(false);
                    setLeadsExpanded(true);
                  }}
                  className={({ isActive }) => `nav-item ${isActive && location.pathname === '/leads' && !location.search ? 'active' : ''}`}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <UserPlus size={20} />
                    <span>Leads</span>
                  </div>
                  <div onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleLeads(e as any);
                  }}>
                    {leadsExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </div>
                </NavLink>
                
                {leadsExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginLeft: '4px' }}>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=Neu" 
                      className={({ isActive }) => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'Neu' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      Neu
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=In%20Kontakt" 
                      className={() => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'In Kontakt' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      In Kontakt
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=Recall" 
                      className={() => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'Recall' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      Recall
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=Angebot%20gesendet" 
                      className={() => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'Angebot gesendet' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      Angebot
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=Verhandlung" 
                      className={() => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'Verhandlung' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      Verhandlung
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=Qualifiziert" 
                      className={() => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'Qualifiziert' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      Qualifiziert
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/leads?status=Verloren" 
                      className={() => `nav-sub-item ${location.pathname === '/leads' && new URLSearchParams(location.search).get('status') === 'Verloren' ? 'active' : ''}`}
                    >
                      <UserPlus size={16} />
                      Verloren
                    </NavLink>
                  </div>
                )}
              </>
            )}
            {(allowedTabs.includes('products') || allowedTabs.includes('procurement') || allowedTabs.includes('converter')) && (
              <>
                <div 
                  onClick={toggleErp}
                  className="nav-item"
                  style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Database size={20} />
                    <span>ERP</span>
                  </div>
                  {erpExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </div>
                
                {erpExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginLeft: '4px' }}>
                    {allowedTabs.includes('procurement') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/procurement" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <ShoppingCart size={16} />
                        Beschaffung
                      </NavLink>
                    )}
                    {allowedTabs.includes('procurement') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/logistics" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Truck size={16} />
                        Logistik
                      </NavLink>
                    )}
                    {allowedTabs.includes('procurement') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/import-calculator" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Calculator size={16} />
                        Import-Kostenrechner
                      </NavLink>
                    )}
                    {(allowedTabs.includes('procurement') || allowedTabs.includes('products')) && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/vk-kalkulation-import" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Calculator size={16} />
                        VK-Kalkulation Import
                      </NavLink>
                    )}
                    {allowedTabs.includes('products') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/products" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Package size={16} />
                        Produkte
                      </NavLink>
                    )}
                    {allowedTabs.includes('converter') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/converter" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <DollarSign size={16} />
                        Währungsrechner
                      </NavLink>
                    )}
                  </div>
                )}
              </>
            )}
            {(allowedTabs.length === 0 || allowedTabs.includes('mdr')) && (
              <>
                <NavLink 
                  to="/mdr"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setMdrExpanded(true);
                  }}
                  className={({ isActive }) => `nav-item ${isActive || location.pathname.startsWith('/mdr') ? 'active' : ''}`}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ShieldCheck size={20} />
                    <span>MDR & Geräteverwaltung</span>
                  </div>
                  <div onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleMdr(e as any);
                  }}>
                    {mdrExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </div>
                </NavLink>
                
                {mdrExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginLeft: '4px' }}>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr" 
                      className={({ isActive }) => `nav-sub-item ${isActive && location.pathname === '/mdr' ? 'active' : ''}`}
                    >
                      <LayoutDashboard size={16} />
                      Dashboard
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/devices" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <Package size={16} />
                      Gerätedatenbank
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/models" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <FolderOpen size={16} />
                      Produkt- & Modellakten
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/inspections" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <FileCheck size={16} />
                      Prüfprotokolle
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/certificates" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <Award size={16} />
                      Zertifikate
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/documents" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <FileText size={16} />
                      Dokumentenverwaltung
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/maintenance" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <Clock size={16} />
                      Wartung & Prüftermine
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/mdr/compliance" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <Globe size={16} />
                      Compliance-Überwachung
                    </NavLink>
                  </div>
                )}
              </>
            )}
            {allowedTabs.includes('kanban') && (
              <NavLink onClick={() => setIsMobileMenuOpen(false)} to="/kanban" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <KanbanSquare size={20} />
                Kanban
              </NavLink>
            )}
            {(allowedTabs.includes('sales') || allowedTabs.includes('contracts')) && (
              <>
                <div 
                  onClick={toggleSales}
                  className="nav-item"
                  style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ShoppingBag size={20} />
                    <span>Sales</span>
                  </div>
                  {salesExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </div>
                
                {salesExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginLeft: '4px' }}>
                    {allowedTabs.includes('sales') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/sales" 
                        className={({ isActive }) => `nav-sub-item ${isActive && !location.search ? 'active' : ''}`}
                      >
                        <ShoppingBag size={16} />
                        Verkäufe
                      </NavLink>
                    )}
                    {allowedTabs.includes('sales') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/sales?filter=invoices" 
                        className={({ isActive }) => `nav-sub-item ${location.pathname === '/sales' && new URLSearchParams(location.search).get('filter') === 'invoices' ? 'active' : ''}`}
                      >
                        <FileText size={16} />
                        Rechnungen
                      </NavLink>
                    )}
                    {allowedTabs.includes('sales') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/sales?filter=delivery" 
                        className={({ isActive }) => `nav-sub-item ${location.pathname === '/sales' && new URLSearchParams(location.search).get('filter') === 'delivery' ? 'active' : ''}`}
                      >
                        <Truck size={16} />
                        Lieferscheine
                      </NavLink>
                    )}
                    {allowedTabs.includes('sales') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/quotes" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <FileSpreadsheet size={16} />
                        Angebote
                      </NavLink>
                    )}
                    {allowedTabs.includes('sales') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/financing" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Calculator size={16} />
                        Finanzierungsrechner
                      </NavLink>
                    )}
                    {allowedTabs.includes('contracts') && (
                      <NavLink 
                        onClick={() => setIsMobileMenuOpen(false)} to="/contracts" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <FileText size={16} />
                        Verträge
                      </NavLink>
                    )}
                  </div>
                )}
              </>
            )}
            
            {allowedTabs.includes('accounting') && (
              <>
                <div 
                  onClick={toggleAccounting}
                  className="nav-item"
                  style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Calculator size={20} />
                    <span>Buchhaltung</span>
                  </div>
                  {accountingExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </div>
                
                {accountingExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginLeft: '4px' }}>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/expenses" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <Receipt size={16} />
                      Belegerfassung
                    </NavLink>
                    <NavLink 
                      onClick={() => setIsMobileMenuOpen(false)} to="/euer" 
                      className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                    >
                      <FileSpreadsheet size={16} />
                      EÜR
                    </NavLink>
                  </div>
                )}
              </>
            )}

            {allowedTabs.includes('calendar') && (
              <NavLink onClick={() => setIsMobileMenuOpen(false)} to="/calendar" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Calendar size={20} />
                  <span>Kalender</span>
                </div>
                {hasActiveCalendarEntry && (
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--danger)', marginLeft: 'auto', boxShadow: '0 0 8px var(--danger)' }} />
                )}
              </NavLink>
            )}
            {allowedTabs.includes('timetracking') && (
              <a 
                href="#" 
                onClick={(e) => {
                  e.preventDefault();
                  const url = integrationLinks.timeTracking;
                  if (url) {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  } else {
                    alert('Bitte konfigurieren Sie die URL für die Zeiterfassung zuerst unter Einstellungen -> Integrationen.');
                    window.location.href = '/settings';
                  }
                }}
                className="nav-item"
              >
                <Clock size={20} />
                Zeiterfassung
              </a>
            )}
            {allowedTabs.includes('nextcloud') && (
              <a 
                href="#" 
                onClick={(e) => {
                  e.preventDefault();
                  const url = integrationLinks.nextcloud;
                  if (url) {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  } else {
                    alert('Bitte konfigurieren Sie die URL für Nextcloud zuerst unter Einstellungen -> Integrationen.');
                    window.location.href = '/settings';
                  }
                }}
                className="nav-item"
              >
                <Cloud size={20} />
                Nextcloud
              </a>
            )}
          </nav>

          <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
            <button className="nav-item" onClick={toggleTheme} style={{ background: 'none', border: 'none', width: '100%', cursor: 'pointer', textAlign: 'left' }}>
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
              {theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}
            </button>
            {allowedTabs.includes('settings') && (
              <NavLink onClick={() => setIsMobileMenuOpen(false)} to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <SettingsIcon size={20} />
                Einstellungen
              </NavLink>
            )}

            <div style={{ flex: 1 }}></div>

            {/* Logout Button */}
            <button 
              className="nav-item" 
              onClick={() => {
                localStorage.removeItem('auth_user');
                localStorage.removeItem('simulated_user_id');
                localStorage.removeItem('simulated_user_permissions');
                setAuthUser(null);
                setIsMobileMenuOpen(false);
                window.dispatchEvent(new Event('storage'));
                window.location.href = '/';
              }} 
              style={{ background: 'none', border: 'none', width: '100%', cursor: 'pointer', textAlign: 'left', color: 'var(--danger)' }}
            >
              <LogOut size={20} />
              Abmelden
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="main-content">
          <Routes>
            <Route path="/" element={allowedTabs.includes('dashboard') ? <Dashboard /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/customers" element={allowedTabs.includes('customers') ? <Customers /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/leads" element={allowedTabs.includes('leads') ? <Leads /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/products" element={allowedTabs.includes('products') ? <Products /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/kanban" element={allowedTabs.includes('kanban') ? <KanbanBoard /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/procurement" element={allowedTabs.includes('procurement') ? <Procurement /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/logistics" element={allowedTabs.includes('procurement') ? <Procurement /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/import-calculator" element={allowedTabs.includes('procurement') ? <ImportCalculator /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/procurement/import-calculator" element={allowedTabs.includes('procurement') ? <ImportCalculator /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/vk-kalkulation-import" element={(allowedTabs.includes('procurement') || allowedTabs.includes('products')) ? <ImportVkCalculation /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/erp/vk-kalkulation-import" element={(allowedTabs.includes('procurement') || allowedTabs.includes('products')) ? <ImportVkCalculation /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/sales" element={allowedTabs.includes('sales') ? <Sales /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/quotes" element={allowedTabs.includes('sales') ? <Quotes /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/financing" element={allowedTabs.includes('sales') ? <FinancingCalculator /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/sales/financing" element={allowedTabs.includes('sales') ? <FinancingCalculator /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/expenses" element={allowedTabs.includes('accounting') ? <Expenses /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/euer" element={allowedTabs.includes('accounting') ? <Euer /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/contracts" element={allowedTabs.includes('contracts') ? <Contracts /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/calendar" element={allowedTabs.includes('calendar') ? <CalendarView /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/converter" element={allowedTabs.includes('converter') ? <CurrencyConverter /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr" element={allowedTabs.includes('mdr') ? <MdrDashboard /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/devices" element={allowedTabs.includes('mdr') ? <MdrDevices /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/models" element={allowedTabs.includes('mdr') ? <MdrModels /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/inspections" element={allowedTabs.includes('mdr') ? <MdrInspections /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/certificates" element={allowedTabs.includes('mdr') ? <MdrCertificates /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/documents" element={allowedTabs.includes('mdr') ? <MdrDocuments /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/maintenance" element={allowedTabs.includes('mdr') ? <MdrMaintenance /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/mdr/compliance" element={allowedTabs.includes('mdr') ? <MdrCompliance /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/settings" element={allowedTabs.includes('settings') ? <Settings /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
          </Routes>
        </main>
      </div>
    </Router>
  </TenantProvider>
  );
}

export default App;
