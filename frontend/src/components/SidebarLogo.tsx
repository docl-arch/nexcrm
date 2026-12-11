import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTenant } from '../context/TenantContext';

interface SidebarLogoProps {
  isMobile?: boolean;
}

export const SidebarLogo: React.FC<SidebarLogoProps> = ({ isMobile = false }) => {
  const { currentTenant, activeTenant } = useTenant();
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [imageError, setImageError] = useState<boolean>(false);

  const fetchTenantLogo = async () => {
    try {
      const { data } = await axios.get('/api/settings');
      if (data.briefkopf_logo) {
        let clean = data.briefkopf_logo;
        if (clean.includes('3001//uploads')) {
          clean = clean.replace('3001//uploads', '3001/uploads');
        }
        setLogoUrl(clean);
        setImageError(false);
      } else {
        setLogoUrl('');
      }
    } catch (e) {
      console.error('Error fetching tenant logo in SidebarLogo', e);
    }
  };

  useEffect(() => {
    setImageError(false);
    fetchTenantLogo();
  }, [activeTenant]);

  useEffect(() => {
    const handleLogoUpdated = (e: any) => {
      if (e.detail?.logo !== undefined) {
        setLogoUrl(e.detail.logo);
        setImageError(false);
      }
    };
    const handleTenantChanged = () => {
      setImageError(false);
      fetchTenantLogo();
    };
    window.addEventListener('logoUpdated', handleLogoUpdated);
    window.addEventListener('tenantChanged', handleTenantChanged);
    return () => {
      window.removeEventListener('logoUpdated', handleLogoUpdated);
      window.removeEventListener('tenantChanged', handleTenantChanged);
    };
  }, []);

  return (
    <div 
      className="sidebar-logo" 
      style={{ 
        marginBottom: isMobile ? 0 : '8px', 
        display: 'flex', 
        alignItems: 'center', 
        gap: '10px',
        minHeight: isMobile ? '32px' : '44px' 
      }}
    >
      {logoUrl && !imageError ? (
        <img 
          key={`${activeTenant}-${logoUrl}`}
          src={logoUrl} 
          alt={currentTenant.name} 
          onError={() => setImageError(true)}
          style={{ 
            maxHeight: isMobile ? '32px' : '44px', 
            maxWidth: isMobile ? '140px' : '100%', 
            objectFit: 'contain' 
          }} 
        />
      ) : (
        <>
          <img src="/logo.png" alt="Logo" style={{ width: isMobile ? '26px' : '28px', height: isMobile ? '26px' : '28px', objectFit: 'contain' }} />
          <span style={{ fontWeight: 700, fontSize: isMobile ? '15px' : '16px', color: 'var(--text-primary)' }}>
            {currentTenant.name}
          </span>
        </>
      )}
    </div>
  );
};
