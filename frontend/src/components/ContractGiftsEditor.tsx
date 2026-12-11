import React from 'react';
import { Gift } from 'lucide-react';
import type { ContractGiftSlot } from '../utils/contractGifts';

interface ContractGiftsEditorProps {
  gifts: ContractGiftSlot[];
  onChange: (updated: ContractGiftSlot[]) => void;
}

export const ContractGiftsEditor: React.FC<ContractGiftsEditorProps> = ({ gifts, onChange }) => {
  const activeCount = gifts.filter(g => g.enabled && g.text.trim().length > 0).length;
  const checkedCount = gifts.filter(g => g.enabled).length;

  const handleToggle = (index: number, enabled: boolean) => {
    const next = gifts.map((slot, i) => (i === index ? { ...slot, enabled } : slot));
    onChange(next);
  };

  const handleTextChange = (index: number, text: string) => {
    const next = gifts.map((slot, i) => {
      if (i !== index) return slot;
      const shouldAutoEnable = !slot.enabled && slot.text === '' && text.trim().length > 0;
      return {
        ...slot,
        text,
        enabled: shouldAutoEnable ? true : slot.enabled
      };
    });
    onChange(next);
  };

  return (
    <div
      style={{
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        padding: '14px 16px',
        marginBottom: '16px'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '6px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
          <Gift size={15} style={{ color: '#f59e0b' }} />
          <span>Geschenkartikel im Vertrag (10 Geschenke)</span>
        </div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: '999px',
            background: activeCount > 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.15)',
            color: activeCount > 0 ? 'var(--success)' : 'var(--text-secondary)',
            border: `1px solid ${activeCount > 0 ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.25)'}`
          }}
        >
          {activeCount > 0
            ? `${activeCount} von 10 im Vertragsdruck aktiv`
            : checkedCount > 0
              ? `${checkedCount} aktiviert (Text fehlt)`
              : 'Keine aktiviert – im Vertrag ausgeblendet'}
        </span>
      </div>

      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
        Aktivieren Sie die gewünschten Checkboxen und geben Sie den Geschenkartikel ein. Wenn keine Checkbox aktiviert ist, werden im Vertragsdruck keine Geschenkartikel angezeigt.
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: '8px 14px'
        }}
      >
        {gifts.map((slot, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 8px',
              borderRadius: '6px',
              background: slot.enabled ? 'rgba(0, 186, 237, 0.07)' : 'rgba(255, 255, 255, 0.02)',
              border: `1px solid ${slot.enabled ? 'rgba(0, 186, 237, 0.35)' : 'rgba(255, 255, 255, 0.08)'}`,
              transition: 'all 0.15s ease'
            }}
          >
            <input
              type="checkbox"
              id={`contract-gift-chk-${idx}`}
              checked={slot.enabled}
              onChange={e => handleToggle(idx, e.target.checked)}
              style={{
                width: '16px',
                height: '16px',
                cursor: 'pointer',
                accentColor: 'var(--accent-primary)',
                flexShrink: 0
              }}
            />
            <label
              htmlFor={`contract-gift-chk-${idx}`}
              style={{
                fontSize: '11.5px',
                fontWeight: slot.enabled ? 600 : 500,
                color: slot.enabled ? 'var(--text-primary)' : 'var(--text-secondary)',
                margin: 0,
                minWidth: '72px',
                cursor: 'pointer',
                userSelect: 'none',
                whiteSpace: 'nowrap'
              }}
            >
              Geschenk {idx + 1}
            </label>
            <input
              type="text"
              className="form-control"
              value={slot.text}
              onChange={e => handleTextChange(idx, e.target.value)}
              placeholder={`Geschenk ${idx + 1}...`}
              style={{
                padding: '5px 8px',
                fontSize: '12px',
                opacity: slot.enabled ? 1 : 0.65,
                flex: 1,
                minWidth: 0
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
