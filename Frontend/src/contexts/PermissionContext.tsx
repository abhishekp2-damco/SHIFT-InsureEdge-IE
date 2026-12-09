// ADR-009: Fetches all screen permissions once after login via /api/auth/me/permissions
// Exposes usePermissions(screenCode) hook for components to check per-type access.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import type { ScreenPermissionsDto } from '../types/Permission';

interface PermissionContextValue {
  permissions: ScreenPermissionsDto[];
  loaded: boolean;
  getScreen: (screenCode: string) => ScreenPermissionsDto | null;
  /** Reloads the permissions, e.g. after Client Rights change what the client may do (SOTP-146). */
  refresh: () => Promise<void>;
}

const PermissionContext = createContext<PermissionContextValue>({
  permissions: [],
  loaded: false,
  getScreen: () => null,
  refresh: () => Promise.resolve(),
});

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const [permissions, setPermissions] = useState<ScreenPermissionsDto[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => authApi.getMyPermissions()
    .then(setPermissions)
    .catch(() => setPermissions([]))
    .finally(() => setLoaded(true)), []);

  useEffect(() => { void refresh(); }, [refresh]);

  const getScreen = (screenCode: string) =>
    permissions.find(p => p.screen === screenCode) ?? null;

  return (
    <PermissionContext.Provider value={{ permissions, loaded, getScreen, refresh }}>
      {children}
    </PermissionContext.Provider>
  );
}

export const useRefreshPermissions = () => useContext(PermissionContext).refresh;

export function usePermissions(screenCode: string) {
  const ctx = useContext(PermissionContext);
  const screen = ctx.getScreen(screenCode);
  return {
    loaded: ctx.loaded,
    view: screen?.view ?? false,
    add: screen?.add ?? false,
    edit: screen?.edit ?? false,
    duplicate: screen?.duplicate ?? false,
    upload: screen?.upload ?? false,
    download: screen?.download ?? false,
    sensitiveData: screen?.sensitiveData ?? false,
    sensitiveDocuments: screen?.sensitiveDocuments ?? false,
    approveReject: screen?.approveReject ?? false,
  };
}
