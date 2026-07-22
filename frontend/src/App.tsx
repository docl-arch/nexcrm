import { useState, useEffect } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Package, KanbanSquare, Settings as SettingsIcon, Sun, Moon, Truck, UserPlus, ShoppingBag, Clock, Cloud, Sparkles, Calendar, LogOut, Shield, FileText, Database, ChevronDown, ChevronRight, ShoppingCart } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Products from './pages/Products';
import KanbanBoard from './pages/KanbanBoard';
import Settings from './pages/Settings';
import Procurement from './pages/Procurement';
import Leads from './pages/Leads';
import Sales from './pages/Sales';
import { CalendarView } from './pages/CalendarView';
import Contracts from './pages/Contracts';

function App() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'dark';
  });

  const [authUser, setAuthUser] = useState<any | null>(() => {
    const stored = localStorage.getItem('auth_user');
    return stored ? JSON.parse(stored) : null;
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

  const [integrationLinks, setIntegrationLinks] = useState({
    timeTracking: '',
    nextcloud: '',
    ai: ''
  });

  useEffect(() => {
    const fetchLinks = async () => {
      try {
        const { data } = await axios.get('http://localhost:3001/api/settings');
        setIntegrationLinks({
          timeTracking: data.time_tracking_url || '',
          nextcloud: data.nextcloud_url || '',
          ai: data.ai_url || ''
        });
      } catch (error) {
        console.error('Error fetching integration links:', error);
      }
    };
    fetchLinks();
  }, []);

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

  const [allowedTabs, setAllowedTabs] = useState<string[]>([]);

  useEffect(() => {
    const handlePermissionsUpdate = () => {
      const perms = localStorage.getItem('simulated_user_permissions');
      if (perms !== null) {
        setAllowedTabs(perms.split(',').map(p => p.trim()));
      } else {
        const userStored = localStorage.getItem('auth_user');
        if (userStored) {
          const user = JSON.parse(userStored);
          let permsList = (user.permissions || '').split(',').map((p: string) => p.trim());
          if (user.role === 'admin') {
            permsList = [
              'dashboard', 'customers', 'leads', 'products', 'kanban',
              'procurement', 'sales', 'contracts', 'calendar', 'timetracking', 'nextcloud', 'ai', 'settings'
            ];
          }
          setAllowedTabs(permsList);
        } else {
          setAllowedTabs([
            'dashboard', 'customers', 'leads', 'products', 'kanban',
            'procurement', 'sales', 'contracts', 'calendar', 'timetracking', 'nextcloud', 'ai', 'settings'
          ]);
        }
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
      const { data } = await axios.post('http://localhost:3001/api/users/login', {
        email: loginEmail,
        password: loginPassword
      });
      localStorage.setItem('auth_user', JSON.stringify(data));
      localStorage.setItem('simulated_user_permissions', data.permissions || '');
      setAuthUser(data);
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

          <div style={{ marginTop: '28px', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '20px', textAlign: 'center' }}>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: 0 }}>
              Standard-Admin-Zugang: <span style={{ color: 'var(--accent-primary)', fontWeight: 500 }}>admin</span> oder <span style={{ color: 'var(--accent-primary)', fontWeight: 500 }}>admin@nexcrm.de</span> / Passwort: <span style={{ color: 'var(--accent-primary)', fontWeight: 500 }}>admin</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="app-container">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-logo">
            <img src="/logo.png" alt="NexCRM Logo" style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
            NexCRM
          </div>
          
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {allowedTabs.includes('dashboard') && (
              <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <LayoutDashboard size={20} />
                Dashboard
              </NavLink>
            )}
            {allowedTabs.includes('customers') && (
              <NavLink to="/customers" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Users size={20} />
                Kunden
              </NavLink>
            )}
            {allowedTabs.includes('leads') && (
              <NavLink to="/leads" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <UserPlus size={20} />
                Leads
              </NavLink>
            )}
            {(allowedTabs.includes('products') || allowedTabs.includes('procurement')) && (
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
                        to="/procurement" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <ShoppingCart size={16} />
                        Beschaffung
                      </NavLink>
                    )}
                    {allowedTabs.includes('procurement') && (
                      <NavLink 
                        to="/logistics" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Truck size={16} />
                        Logistik
                      </NavLink>
                    )}
                    {allowedTabs.includes('products') && (
                      <NavLink 
                        to="/products" 
                        className={({ isActive }) => `nav-sub-item ${isActive ? 'active' : ''}`}
                      >
                        <Package size={16} />
                        Produkte
                      </NavLink>
                    )}
                  </div>
                )}
              </>
            )}
            {allowedTabs.includes('kanban') && (
              <NavLink to="/kanban" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <KanbanSquare size={20} />
                Kanban
              </NavLink>
            )}
            {allowedTabs.includes('sales') && (
              <NavLink to="/sales" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <ShoppingBag size={20} />
                Sales
              </NavLink>
            )}
            {allowedTabs.includes('contracts') && (
              <NavLink 
                to="/contracts" 
                className={({ isActive }) => `${allowedTabs.includes('sales') ? 'nav-sub-item' : 'nav-item'} ${isActive ? 'active' : ''}`}
              >
                <FileText size={allowedTabs.includes('sales') ? 16 : 20} />
                Verträge
              </NavLink>
            )}
            {allowedTabs.includes('calendar') && (
              <NavLink to="/calendar" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Calendar size={20} />
                Kalender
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
            {allowedTabs.includes('ai') && (
              <a 
                href="#" 
                onClick={(e) => {
                  e.preventDefault();
                  const url = integrationLinks.ai;
                  if (url) {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  } else {
                    alert('Bitte konfigurieren Sie die URL für die KI zuerst unter Einstellungen -> Integrationen.');
                    window.location.href = '/settings';
                  }
                }}
                className="nav-item"
              >
                <Sparkles size={20} />
                KI
              </a>
            )}
          </nav>

          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button className="nav-item" onClick={toggleTheme} style={{ background: 'none', border: 'none', width: '100%', cursor: 'pointer', textAlign: 'left' }}>
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
              {theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}
            </button>
            {allowedTabs.includes('settings') && (
              <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <SettingsIcon size={20} />
                Einstellungen
              </NavLink>
            )}
            <button 
              className="nav-item" 
              onClick={() => {
                localStorage.removeItem('auth_user');
                localStorage.removeItem('simulated_user_id');
                localStorage.removeItem('simulated_user_permissions');
                setAuthUser(null);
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
            <Route path="/sales" element={allowedTabs.includes('sales') ? <Sales /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/contracts" element={allowedTabs.includes('contracts') ? <Contracts /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/calendar" element={allowedTabs.includes('calendar') ? <CalendarView /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
            <Route path="/settings" element={allowedTabs.includes('settings') ? <Settings /> : <div style={{ padding: '40px', color: 'var(--danger)', fontWeight: 600 }}>Zugriff verweigert</div>} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
