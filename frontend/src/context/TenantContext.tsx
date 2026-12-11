import React, { createContext, useContext, useState } from 'react';

export interface Tenant {
  id: string;
  name: string;
  shortName: string;
  color: string;
  badgeBg: string;
  badgeBorder: string;
}

export const TENANTS: Tenant[] = [
  { 
    id: 'doclaser', 
    name: 'Doc Laser GmbH', 
    shortName: 'Doc Laser', 
    color: '#00BAED',
    badgeBg: 'rgba(0, 186, 237, 0.15)',
    badgeBorder: 'rgba(0, 186, 237, 0.3)'
  },
  { 
    id: 'alexdelaser', 
    name: 'AlexDeLaser GmbH', 
    shortName: 'AlexDeLaser', 
    color: '#a855f7',
    badgeBg: 'rgba(168, 85, 247, 0.15)',
    badgeBorder: 'rgba(168, 85, 247, 0.3)'
  }
];

interface TenantContextType {
  activeTenant: string;
  currentTenant: Tenant;
  setTenant: (tenantId: string) => void;
  availableTenants: Tenant[];
}

const TenantContext = createContext<TenantContextType>({
  activeTenant: 'doclaser',
  currentTenant: TENANTS[0],
  setTenant: () => {},
  availableTenants: TENANTS
});

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTenant, setActiveTenantState] = useState<string>(() => {
    return localStorage.getItem('nexcrm_tenant') || 'doclaser';
  });

  const setTenant = (tenantId: string) => {
    if (tenantId === activeTenant) return;
    localStorage.setItem('nexcrm_tenant', tenantId);
    setActiveTenantState(tenantId);
    window.dispatchEvent(new CustomEvent('tenantChanged', { detail: { tenantId } }));
    window.location.reload();
  };

  const currentTenant = TENANTS.find(t => t.id === activeTenant) || TENANTS[0];

  return (
    <TenantContext.Provider value={{ activeTenant, currentTenant, setTenant, availableTenants: TENANTS }}>
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = () => useContext(TenantContext);
