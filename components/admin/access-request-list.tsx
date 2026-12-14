type AccessRequest = {
  id: string
  email: string
  phone: string
  preferSignal: boolean
  source: string | null
  createdAt: Date
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function AccessRequestList({ requests }: { requests: AccessRequest[] }) {
  if (requests.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <p className="text-foreground font-medium">No sign-ups yet</p>
        <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
          Requests from the landing page form will appear here.
        </p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {requests.map((request) => (
        <li
          key={request.id}
          className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <a
              href={`mailto:${request.email}`}
              className="text-foreground font-medium truncate hover:text-primary transition-colors"
            >
              {request.email}
            </a>
            <a
              href={`tel:${request.phone}`}
              className="text-muted-foreground text-sm font-mono hover:text-primary transition-colors"
            >
              {request.phone}
            </a>
            {request.source && (
              <p className="text-muted-foreground text-xs">Heard via {request.source}</p>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
            <span
              className={`text-xs font-medium px-2 py-1 rounded-md border ${
                request.preferSignal
                  ? 'border-primary/30 bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground'
              }`}
            >
              {request.preferSignal ? 'Contact on Signal' : 'Phone or email'}
            </span>
            <time
              dateTime={new Date(request.createdAt).toISOString()}
              className="text-muted-foreground text-xs"
            >
              {dateFormat.format(new Date(request.createdAt))}
            </time>
          </div>
        </li>
      ))}
    </ul>
  )
}
