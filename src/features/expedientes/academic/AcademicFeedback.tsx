export function AcademicFeedback({
  error,
  success,
  fieldErrors = {},
}: {
  error?: string
  success?: string
  fieldErrors?: Record<string, string>
}) {
  const entries = Object.entries(fieldErrors)
  if (!error && !success) return null

  return (
    <div className="space-y-2">
      {error && (
        <div role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
          <p>{error}</p>
          {entries.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {entries.map(([field, message]) => <li key={field}>{field}: {message}</li>)}
            </ul>
          )}
        </div>
      )}
      {success && <p role="status" className="rounded-lg bg-success-soft p-3 text-sm text-success">{success}</p>}
    </div>
  )
}
