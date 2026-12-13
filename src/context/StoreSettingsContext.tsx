'use client';

import React, { createContext, useContext } from 'react';
import { DEFAULT_STORE_SETTINGS, StoreSettingsPayload } from '@/lib/store-settings-types';

const StoreSettingsContext = createContext<StoreSettingsPayload>(DEFAULT_STORE_SETTINGS);

export function StoreSettingsProvider({
  settings,
  children,
}: {
  settings: StoreSettingsPayload;
  children: React.ReactNode;
}) {
  return (
    <StoreSettingsContext.Provider value={settings}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings(): StoreSettingsPayload {
  return useContext(StoreSettingsContext);
}
