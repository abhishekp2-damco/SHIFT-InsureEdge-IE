// SOTP-146: Client Management - Assign Client Rights: Client Rights.
// One accordion per module, sub-modules as rows, the 9 permissions as checkbox columns, an
// "All Access" toggle per module and a module / sub-module search. Modules and sub-modules come
// from the master (module / app_screen) through GET /clients/me/rights.
//
// Client Rights are the upper limit for the client's User Groups (as in OutSystems): once saved,
// User Group Management only offers what is granted here, and saving cuts existing groups down
// to it. A client that never saved Client Rights is not limited, so everything shows as granted.
// View on "Client Management" screens is always granted (locked) so the client can never lose
// its way back to this screen. The backend enforces the same rules (ClientRightsLimit.cs).
//
// ClientRightsSection is the reusable piece: the Add Client wizard's "Assign Client Rights" step
// and the View screen's Client Rights tab (SOTP-147) both render it. ClientRightsTab is the
// current View-screen host: it loads, saves and cancels.
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { clientManagementApi, type ClientRightsResponse } from '../../api/clientManagement';
import PermissionMatrix, {
  PERMISSION_KEYS, normalizePermissionSave, type PermissionKey,
} from '../../components/PermissionMatrix/PermissionMatrix';
import type { ScreenPermissionDto, ScreenPermissionSaveDto } from '../../types/Group';
import type { ClientDetail } from '../../types/ClientManagement';
import { apiErrorMessage } from '../../utils/fieldValidation';

export const CLIENT_RIGHTS_DESCRIPTION =
  'You can grant access to the system module and its sub-module for the following Company';
export const CLIENT_RIGHTS_LIMIT_NOTE =
  'User Groups of this client can only be given the rights selected here. Saving removes anything beyond them from existing User Groups.';
export const CLIENT_RIGHTS_NOT_CONFIGURED_NOTE =
  'Client Rights have not been saved yet, so this client’s User Groups are not limited. Save to apply these rights as the limit.';

const ALWAYS_VIEW_MODULE = 'client management';

export function clientRightsTitle(clientName: string | null | undefined): string {
  const name = (clientName ?? '').trim();
  return name ? `${name} - Rights` : 'Rights';
}

/** View on Client Management screens can never be removed (mirrors ClientRightsLimit on the API). */
export function isClientRightLocked(screen: Pick<ScreenPermissionDto, 'moduleName'>, key: PermissionKey): boolean {
  return key === 'isViewPermission' && screen.moduleName.trim().toLowerCase() === ALWAYS_VIEW_MODULE;
}

export function ClientRightsSection({ clientName, permissions, readOnly, onChange }: {
  clientName: string;
  permissions: ScreenPermissionDto[];
  readOnly?: boolean;
  onChange?: (updated: ScreenPermissionSaveDto[]) => void;
}) {
  return (
    <section aria-label="Client Rights" style={panel}>
      <PermissionMatrix
        permissions={permissions}
        readOnly={readOnly}
        onChange={onChange}
        showReadOnlyToggle={false}
        isLocked={isClientRightLocked}
        header={(
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#111827' }}>{clientRightsTitle(clientName)}</h2>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: '#6b7280' }}>{CLIENT_RIGHTS_DESCRIPTION}</p>
          </div>
        )}
      />
    </section>
  );
}

function sameRights(left: ScreenPermissionSaveDto[], right: ScreenPermissionSaveDto[]): boolean {
  const byScreen = new Map(right.map(p => [p.screenId, p]));
  return left.length === right.length && left.every(p => {
    const other = byScreen.get(p.screenId);
    return !!other && PERMISSION_KEYS.every(k => p[k] === other[k]);
  });
}

export function clientRightsSavedMessage(groupsUpdated: number): string {
  if (groupsUpdated <= 0) return 'Client rights saved successfully.';
  return `Client rights saved successfully. ${groupsUpdated} user group${groupsUpdated === 1 ? ' was' : 's were'} updated to match.`;
}

export function ClientRightsTab({ client, toast }: {
  client: ClientDetail;
  toast: (msg: string, ok?: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState<ClientRightsResponse | null>(null);
  const [draft, setDraft] = useState<ScreenPermissionSaveDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Remounting the matrix is how Cancel / Save drop its local state and re-read `saved`.
  const [matrixKey, setMatrixKey] = useState(0);

  const load = useCallback(async () => {
    setLoadError(null);
    try { setSaved(await clientManagementApi.getRights()); }
    catch (error) { setLoadError(apiErrorMessage(error, 'Failed to load client rights.')); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loadError) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: '#dc2626', fontSize: 14 }}>
        {loadError}{' '}
        <button type="button" onClick={load} style={{ ...btnSecondary, marginLeft: 8 }}>Retry</button>
      </div>
    );
  }
  if (!saved) {
    return <div style={{ padding: 32, textAlign: 'center', color: '#6b7280', fontSize: 14 }}>Loading client rights…</div>;
  }
  if (saved.rights.length === 0) {
    return <div style={{ padding: 32, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>No Data Available</div>;
  }

  const baseline = saved.rights.map(p => normalizePermissionSave(p, isClientRightLocked));
  const dirty = draft !== null && !sameRights(draft, baseline);
  // Never saved: allow saving as shown, which is what turns the limit on.
  const canSave = (dirty || !saved.configured) && !saving;

  const cancel = () => {
    setDraft(null);
    setMatrixKey(k => k + 1);
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const result = await clientManagementApi.saveRights(draft ?? baseline);
      setSaved(result);
      setDraft(null);
      setMatrixKey(k => k + 1);
      // Group Rights screens list only what Client Rights allow: make them reload.
      await queryClient.invalidateQueries({ queryKey: ['screens'] });
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      await queryClient.invalidateQueries({ queryKey: ['group'] });
      toast(clientRightsSavedMessage(result.groupsUpdated));
    } catch (error) {
      toast(apiErrorMessage(error, 'Failed to save client rights.'), false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div role="note" style={saved.configured ? noteInfo : noteWarn}>
        {saved.configured ? CLIENT_RIGHTS_LIMIT_NOTE : CLIENT_RIGHTS_NOT_CONFIGURED_NOTE}
      </div>
      <ClientRightsSection key={matrixKey} clientName={client.companyName} permissions={saved.rights} onChange={setDraft} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" onClick={cancel} disabled={!dirty || saving}
          style={{ ...btnSecondary, opacity: !dirty || saving ? 0.6 : 1, cursor: !dirty || saving ? 'not-allowed' : 'pointer' }}>
          Cancel
        </button>
        <button type="button" onClick={save} disabled={!canSave}
          style={{ ...btnPrimary, opacity: canSave ? 1 : 0.6, cursor: canSave ? 'pointer' : 'not-allowed' }}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

const panel: CSSProperties = {
  border: '1px solid #d8dee6', borderRadius: 4, background: '#fff', padding: 16, marginBottom: 16,
};
const noteInfo: CSSProperties = {
  border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1e3a8a',
  borderRadius: 4, padding: '8px 12px', fontSize: 12, marginBottom: 12,
};
const noteWarn: CSSProperties = {
  border: '1px solid #fde68a', background: '#fffbeb', color: '#92400e',
  borderRadius: 4, padding: '8px 12px', fontSize: 12, marginBottom: 12,
};
const btnPrimary: CSSProperties = {
  height: 34, padding: '0 16px', background: '#0B5AA0', color: '#fff',
  border: 'none', borderRadius: 3, fontSize: 13, fontWeight: 700, cursor: 'pointer',
};
const btnSecondary: CSSProperties = {
  height: 34, padding: '0 16px', background: '#fff', color: '#0B5AA0',
  border: '1px solid #d8dee6', borderRadius: 3, fontSize: 13, cursor: 'pointer',
};
