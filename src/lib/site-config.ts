import { prisma } from '@/lib/prisma';
import {
  DEFAULT_STORE_SETTINGS,
  StoreSettingsPayload,
  getSiteUrl,
} from '@/lib/store-settings-types';

export { DEFAULT_STORE_SETTINGS, getSiteUrl };
export type { StoreSettingsPayload };

export async function getStoreSettings(): Promise<StoreSettingsPayload> {
  try {
    const rows = await prisma.websiteSetting.findMany();
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }

    const merged: StoreSettingsPayload = JSON.parse(JSON.stringify(DEFAULT_STORE_SETTINGS));
    const sections: Array<keyof StoreSettingsPayload> = [
      'general',
      'brand',
      'seo',
      'analytics',
      'searchConsole',
      'whatsapp',
      'payment',
      'shippingTax',
      'email',
      'legal',
      'social',
    ];

    for (const section of sections) {
      if (map[section]) {
        try {
          const parsed = JSON.parse(map[section]);
          if (parsed && typeof parsed === 'object') {
            merged[section] = { ...merged[section], ...parsed } as any;
          }
        } catch {
          // Ignore malformed JSON row and retain safe defaults
        }
      }
    }

    return merged;
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}
