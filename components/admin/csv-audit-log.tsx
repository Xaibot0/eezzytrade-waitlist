import { getCsvDownloadLogs } from '@/app/actions/reconciliation'
import { formatDateTime } from '@/lib/utils'

export async function CsvAuditLog() {
  let logs: Awaited<ReturnType<typeof getCsvDownloadLogs>> = []
  try {
    logs = await getCsvDownloadLogs(50)
  } catch {
    // Not super_admin — silently skip
    return null
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-foreground font-semibold">CSV Export Audit Log</h3>
          <p className="text-muted-foreground text-xs mt-0.5">Every CSV download from the reconciliation page is logged here</p>
        </div>
        <span className="text-muted-foreground text-xs border border-border px-2 py-1 rounded-md">Super admin only</span>
      </div>

      {logs.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-8 text-center">
          <p className="text-muted-foreground text-sm">No CSV exports yet.</p>
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-12 px-4 py-3 bg-card border-b border-border">
            {['Downloaded by', 'Role', 'Rows', 'Filters', 'IP', 'Date'].map((h) => (
              <span key={h} className={`text-muted-foreground text-[10px] uppercase tracking-wider ${h === 'Downloaded by' ? 'col-span-3' : h === 'Filters' ? 'col-span-2' : h === 'Date' ? 'col-span-2' : 'col-span-1'}`}>{h}</span>
            ))}
          </div>

          {logs.map((log, i) => {
            let filtersLabel = '—'
            if (log.filters) {
              try {
                const f = JSON.parse(log.filters) as Record<string, string>
                const parts = Object.entries(f)
                  .filter(([, v]) => v)
                  .map(([k, v]) => `${k}:${v}`)
                filtersLabel = parts.length ? parts.join(', ') : 'All'
              } catch {
                filtersLabel = log.filters
              }
            }

            return (
              <div
                key={log.id}
                className={`grid grid-cols-12 items-center px-4 py-3.5 ${i < logs.length - 1 ? 'border-b border-border' : ''} hover:bg-card transition-colors`}
              >
                {/* Downloaded by */}
                <div className="col-span-3 min-w-0">
                  <p className="text-foreground text-sm font-medium truncate">{log.downloadedByName}</p>
                  <p className="text-muted-foreground text-xs truncate">{log.downloadedByEmail}</p>
                </div>

                {/* Role */}
                <div className="col-span-1">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F5A623]/10 text-[#F5A623] border border-[#F5A623]/20 font-medium leading-none whitespace-nowrap">
                    {log.role.replace('_', ' ')}
                  </span>
                </div>

                {/* Rows */}
                <div className="col-span-1">
                  <span className="text-[#22c55e] font-semibold text-sm">{Number(log.rowCount).toLocaleString()}</span>
                </div>

                {/* Filters */}
                <div className="col-span-2 min-w-0">
                  <p className="text-muted-foreground text-xs truncate" title={filtersLabel}>{filtersLabel}</p>
                </div>

                {/* IP */}
                <div className="col-span-2 min-w-0">
                  <p className="text-muted-foreground text-xs font-mono truncate">{log.ipAddress ?? '—'}</p>
                </div>

                {/* Date */}
                <div className="col-span-2">
                  <p className="text-muted-foreground text-xs">{formatDateTime(log.downloadedAt)}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
