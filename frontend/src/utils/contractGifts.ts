export interface ContractGiftSlot {
  enabled: boolean;
  text: string;
}

export const GIFT_SLOT_COUNT = 10;

export function createEmptyGiftSlots(): ContractGiftSlot[] {
  return Array.from({ length: GIFT_SLOT_COUNT }, () => ({ enabled: false, text: '' }));
}

export function parseContractGifts(giftsJson?: string | null): ContractGiftSlot[] {
  const empty = createEmptyGiftSlots();
  if (!giftsJson) return empty;
  try {
    const parsed = typeof giftsJson === 'string' ? JSON.parse(giftsJson) : giftsJson;
    if (Array.isArray(parsed)) {
      return empty.map((_, idx) => {
        const item = parsed[idx];
        if (item && typeof item === 'object') {
          return {
            enabled: Boolean(item.enabled),
            text: typeof item.text === 'string' ? item.text : ''
          };
        }
        return { enabled: false, text: '' };
      });
    }
  } catch (e) {
    console.error('Error parsing gifts_json:', e);
  }
  return empty;
}

/**
 * Returns only the gift texts where the checkbox is enabled AND the text field is filled.
 */
export function getActiveGiftTexts(giftsJson?: string | null): string[] {
  const slots = parseContractGifts(giftsJson);
  return slots
    .filter(s => s.enabled && s.text.trim().length > 0)
    .map(s => s.text.trim());
}

/**
 * Checks whether any of the 10 gift checkboxes are enabled (and filled).
 */
export function hasActiveGifts(giftsJson?: string | null): boolean {
  return getActiveGiftTexts(giftsJson).length > 0;
}

/**
 * Escapes HTML special characters for safe rendering in print templates.
 */
export function escapeGiftHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
