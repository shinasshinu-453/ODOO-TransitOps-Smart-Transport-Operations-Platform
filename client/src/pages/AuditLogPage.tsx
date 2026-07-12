import { useState, useEffect } from 'react';
import { auditApi } from '../lib/api';

interface AuditLog {
  id: string; entityType: string; entityId: string; action: string;
  createdAt: string; beforeState?: Record<string, unknown>; afterState?: Record<string, unknown>;
  user: { id: string; name: string; email: string };
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: '#4ade80', UPDATE: '#60a5fa', DELETE: '#f87171', STATUS_CHANGE: '#f59e0b',
};

const cardStyle = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 24 };

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ entityType: '', action: '' });
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = (p = 1) => {
    setLoading(true);
    auditApi.list({ page: String(p), limit: '30', ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) })
      .then(r => { setLogs(r.data.logs); setTotal(r.data.total); setTotalPages(r.data.totalPages); })
      .catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(1); }, [filters]);

  const entityTypes = ['Vehicle', 'Driver', 'Trip', 'MaintenanceLog', 'FuelLog', 'Expense'];
  const actions = ['CREATE', 'UPDATE', 'DELETE', 'STATUS_CHANGE'];

  return (
    <div style={{ padding: 32 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ color: '#f1f5f9', fontSize: 26, fontWeight: 800, margin: 0 }}>Audit Log 🔍</h1>
        <p style={{ color: '#64748b', marginTop: 4 }}>Complete history of all mutations — read-only</p>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        {[
          { key: 'entityType', label: 'Entity', options: entityTypes },
          { key: 'action', label: 'Action', options: actions },
        ].map(f => (
          <select key={f.key} value={filters[f.key as keyof typeof filters]} onChange={e => { setFilters(fi => ({ ...fi, [f.key]: e.target.value })); setPage(1); }}
            style={{ padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#94a3b8', fontSize: 14, cursor: 'pointer' }}>
            <option value="">All {f.label}s</option>
            {f.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}
        <div style={{ marginLeft: 'auto', color: '#475569', fontSize: 14, alignSelf: 'center' }}>{total} entries</div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: 60 }}>Loading audit logs...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {logs.map(log => (
            <div key={log.id}>
              <div onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px', background: 'rgba(255,255,255,0.02)', borderRadius: 10, cursor: 'pointer', transition: 'background 0.15s' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}>
                <span style={{ width: 90, fontSize: 11, fontWeight: 700, letterSpacing: 0.5, color: ACTION_COLORS[log.action] ?? '#94a3b8', background: `${ACTION_COLORS[log.action] ?? '#94a3b8'}18`, padding: '3px 8px', borderRadius: 6 }}>{log.action}</span>
                <span style={{ width: 120, color: '#94a3b8', fontSize: 13, fontWeight: 600 }}>{log.entityType}</span>
                <span style={{ flex: 1, color: '#64748b', fontSize: 12, fontFamily: 'monospace' }}>{log.entityId}</span>
                <span style={{ color: '#475569', fontSize: 13 }}>by <strong style={{ color: '#94a3b8' }}>{log.user.name}</strong></span>
                <span style={{ color: '#334155', fontSize: 12 }}>{new Date(log.createdAt).toLocaleString()}</span>
                <span style={{ color: '#475569', fontSize: 12 }}>{expanded === log.id ? '▲' : '▼'}</span>
              </div>

              {expanded === log.id && (log.beforeState || log.afterState) && (
                <div style={{ padding: '16px 18px', background: 'rgba(0,0,0,0.2)', borderRadius: '0 0 10px 10px', marginBottom: 4 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    {log.beforeState && (
                      <div>
                        <div style={{ color: '#f87171', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>BEFORE</div>
                        <pre style={{ color: '#94a3b8', fontSize: 12, margin: 0, whiteSpace: 'pre-wrap', background: 'rgba(239,68,68,0.05)', padding: 12, borderRadius: 8, border: '1px solid rgba(239,68,68,0.15)' }}>
                          {JSON.stringify(log.beforeState, null, 2)}
                        </pre>
                      </div>
                    )}
                    {log.afterState && (
                      <div>
                        <div style={{ color: '#4ade80', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>AFTER</div>
                        <pre style={{ color: '#94a3b8', fontSize: 12, margin: 0, whiteSpace: 'pre-wrap', background: 'rgba(34,197,94,0.05)', padding: 12, borderRadius: 8, border: '1px solid rgba(34,197,94,0.15)' }}>
                          {JSON.stringify(log.afterState, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {logs.length === 0 && <div style={{ ...cardStyle, textAlign: 'center', padding: 60, color: '#475569' }}>No audit log entries found.</div>}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 28 }}>
          <button onClick={() => { setPage(p => Math.max(1, p - 1)); load(Math.max(1, page - 1)); }} disabled={page === 1}
            style={{ padding: '8px 18px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#94a3b8', cursor: 'pointer' }}>←</button>
          <span style={{ padding: '8px 16px', color: '#64748b', fontSize: 14 }}>Page {page} of {totalPages}</span>
          <button onClick={() => { setPage(p => Math.min(totalPages, p + 1)); load(Math.min(totalPages, page + 1)); }} disabled={page === totalPages}
            style={{ padding: '8px 18px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#94a3b8', cursor: 'pointer' }}>→</button>
        </div>
      )}
    </div>
  );
}
