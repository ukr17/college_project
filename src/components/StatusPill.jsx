export function StatusPill({ status }) {
  return <span className={`statusPill ${String(status).toLowerCase()}`}>{status}</span>;
}
