import { MODULE_LINKS } from '@/config/navigation'

/**
 * Module switcher + signed-in user. Pricing and Sales open the sibling PSS modules (URLs come from
 * VITE_MODULE_URL_*; a localhost URL follows the host the page was opened on, so it also works on the LAN).
 * A module without a URL is shown disabled.
 */
export function Topbar() {
  return (
    <header className="top-bar">
      <div className="module-buttons">
        {MODULE_LINKS.map((m) => {
          if (m.key === 'inventory') {
            return (
              <button key={m.key} className="module-btn inventory active" aria-current="page">
                <i className={m.icon} />
                {m.label}
              </button>
            )
          }
          return m.url ? (
            <a key={m.key} className={`module-btn ${m.key}`} href={m.url}>
              <i className={m.icon} />
              {m.label}
            </a>
          ) : (
            <button key={m.key} className={`module-btn ${m.key}`} disabled title={`${m.label} module URL not configured (VITE_MODULE_URL_*)`}>
              <i className={m.icon} />
              {m.label}
            </button>
          )
        })}
      </div>

      <div className="topbar-right">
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
      </div>
    </header>
  )
}
