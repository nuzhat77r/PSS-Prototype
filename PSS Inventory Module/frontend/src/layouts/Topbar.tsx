import { MODULE_LINKS } from '@/config/navigation'

export function Topbar() {
  return (
    <header className="top-bar">
      <div className="module-buttons">
        {MODULE_LINKS.map((m) => {
          const style = {
            background: `var(--module-${m.key}${m.key === 'inventory' ? '-active' : ''})`,
            color: `var(--module-${m.key}-text)`,
            borderLeft: `4px solid var(--module-${m.key}-text)`,
          }
          if (m.key === 'inventory') {
            return (
              <button key={m.key} className="module-btn active" style={style} aria-current="page">
                <i className={m.icon} />
                {m.label}
              </button>
            )
          }
          return m.url ? (
            <a key={m.key} className="module-btn" style={style} href={m.url}>
              <i className={m.icon} />
              {m.label}
            </a>
          ) : (
            <button key={m.key} className="module-btn" style={style} disabled title={`${m.label} module URL not configured (VITE_MODULE_URL_*)`}>
              <i className={m.icon} />
              {m.label}
            </button>
          )
        })}
      </div>

      <div className="admin-login">
        <div className="admin-icon">
          <i className="fa-solid fa-user-tie" />
        </div>
        <div className="admin-info">
          <span className="admin-name">Admin User</span>
          <span className="admin-status">
            <span className="status-dot" />
            Online
          </span>
        </div>
      </div>
    </header>
  )
}
