import type { ExtractItem } from '../../api/stocks';
import type { UiLanguage } from '../../i18n/uiText';



export const IMG_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];


export const IMG_MAX = 5 * 1024 * 1024;

 // 5MB
export const FILE_MAX = 2 * 1024 * 1024;

 // 2MB
export const TEXT_MAX = 100 * 1024;

 // 100KB

export function getImportFileExtension(fileName: string): string {
  return '.' + (fileName.split('.').pop() ?? '').toLowerCase();
}

export function isImageImportFile(fileName: string): boolean {
  return IMG_EXT.includes(getImportFileExtension(fileName));
}

export interface IntelligentImportProps {
  stockListValue: string;
  configVersion: string;
  maskToken: string;
  onMerged: (newValue: string, options?: { committed?: boolean }) => void | Promise<void>;
  disabled?: boolean;
}



export type ItemWithChecked = ExtractItem & { id: string; checked: boolean };



export function getConfidenceMeta(confidence: 'high' | 'medium' | 'low', language: UiLanguage) {
  if (confidence === 'high') {
    return { label: language === 'en' ? 'High' : '高', badge: 'success' as const };
  }
  if (confidence === 'low') {
    return { label: language === 'en' ? 'Low' : '低', badge: 'warning' as const };
  }
  return { label: language === 'en' ? 'Medium' : '中', badge: 'default' as const };
}



export function normalizeConfidence(confidence?: string | null): 'high' | 'medium' | 'low' {
  if (confidence === 'high' || confidence === 'low' || confidence === 'medium') {
    return confidence;
  }
  return 'medium';
}



export function mergeItems(
  prev: ItemWithChecked[],
  newItems: ExtractItem[]
): ItemWithChecked[] {
  const byCode = new Map<string, ItemWithChecked>();
  const confOrder: Record<'high' | 'medium' | 'low', number> = {
    high: 3,
    medium: 2,
    low: 1,
  };
  const failed: ItemWithChecked[] = [];
  for (const p of prev) {
    if (p.code) {
      byCode.set(p.code, p);
    } else {
      failed.push(p);
    }
  }
  for (const it of newItems) {
    const normalizedConfidence = normalizeConfidence(it.confidence);
    if (it.code) {
      const existing = byCode.get(it.code);
      if (!existing) {
        byCode.set(it.code, {
          ...it,
          confidence: normalizedConfidence,
          id: `${it.code}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          checked: normalizedConfidence === 'high',
        });
      } else {
        const existingConfidence = normalizeConfidence(existing.confidence);
        const shouldUpgradeConfidence = confOrder[normalizedConfidence] > confOrder[existingConfidence];
        const shouldFillName = !existing.name && !!it.name;

        if (shouldUpgradeConfidence || shouldFillName) {
          byCode.set(it.code, {
            ...existing,
            name: it.name || existing.name,
            confidence: shouldUpgradeConfidence ? normalizedConfidence : existingConfidence,
            checked: shouldUpgradeConfidence
              ? (normalizedConfidence === 'high' ? true : existing.checked)
              : existing.checked,
          });
        }
      }
    } else {
      failed.push({
        ...it,
        confidence: normalizedConfidence,
        id: `fail-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        checked: false,
      });
    }
  }
  return [...byCode.values(), ...failed];
}
