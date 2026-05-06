export function DashboardShell({ title, subtitle, children, actions }) {
  return (
    <section className="dashboard">
      <div className="dashboardHeader">
        <div>
          <span>QuickMaid</span>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {actions && <div className="dashboardActions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
