import React, { useState, useRef, useEffect } from 'react';
import { Building2, ChevronDown, Check, Building } from 'lucide-react';
import { useTenant } from '../context/TenantContext';

interface TenantSwitcherProps {
  compact?: boolean;
}

export const TenantSwitcher: React.FC<TenantSwitcherProps> = ({ compact = false }) => {
  const { activeTenant, currentTenant, setTenant, availableTenants } = useTenant();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div 
      ref={containerRef} 
      style={{ 
        position: 'relative', 
        width: compact ? 'auto' : '100%',
        margin: compact ? '0' : '8px 0 16px 0',
        zIndex: 40
      }}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: compact ? '6px 10px' : '8px 12px',
          background: 'var(--card-bg, rgba(30, 41, 59, 0.6))',
          border: `1px solid ${currentTenant.badgeBorder}`,
          borderRadius: '8px',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          fontSize: compact ? '12px' : '13px',
          fontWeight: 600,
          transition: 'all 0.2s ease',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)'
        }}
        title="Mandant wechseln"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <div 
            style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%', 
              background: currentTenant.color,
              flexShrink: 0,
              boxShadow: `0 0 8px ${currentTenant.color}`
            }} 
          />
          <Building2 size={compact ? 15 : 17} style={{ color: currentTenant.color, flexShrink: 0 }} />
          <span style={{ 
            whiteSpace: 'nowrap', 
            overflow: 'hidden', 
            textOverflow: 'ellipsis',
            color: 'var(--text-primary)'
          }}>
            {compact ? currentTenant.shortName : currentTenant.name}
          </span>
        </div>
        <ChevronDown 
          size={14} 
          style={{ 
            color: 'var(--text-secondary)',
            transform: isOpen ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.2s ease',
            flexShrink: 0
          }} 
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: compact ? 'auto' : 0,
            minWidth: compact ? '200px' : '100%',
            background: 'var(--card-bg, #1e293b)',
            border: '1px solid var(--border-color, #334155)',
            borderRadius: '10px',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.35)',
            padding: '6px',
            zIndex: 100,
            backdropFilter: 'blur(12px)'
          }}
        >
          <div 
            style={{ 
              padding: '6px 8px 4px 8px', 
              fontSize: '10px', 
              fontWeight: 700, 
              textTransform: 'uppercase', 
              letterSpacing: '0.06em',
              color: 'var(--text-secondary)'
            }}
          >
            Mandant auswählen
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {availableTenants.map((t) => {
              const isActive = t.id === activeTenant;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setTenant(t.id);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    border: 'none',
                    background: isActive ? t.badgeBg : 'transparent',
                    color: isActive ? t.color : 'var(--text-primary)',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: isActive ? 600 : 500,
                    textAlign: 'left',
                    transition: 'background 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div 
                      style={{ 
                        width: '8px', 
                        height: '8px', 
                        borderRadius: '50%', 
                        background: t.color,
                        boxShadow: isActive ? `0 0 6px ${t.color}` : 'none'
                      }} 
                    />
                    <Building size={16} style={{ color: t.color }} />
                    <span>{t.name}</span>
                  </div>
                  {isActive && <Check size={16} style={{ color: t.color, marginLeft: '6px' }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
