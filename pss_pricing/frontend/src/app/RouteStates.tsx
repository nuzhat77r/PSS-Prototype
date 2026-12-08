import { Link, useRouteError } from 'react-router-dom'

export function RouteError() {
  const error = useRouteError() as Error | undefined
  return (
    <div className="state-box error">
      <i className="fa-solid fa-triangle-exclamation" />
      Something went wrong{error?.message ? `: ${error.message}` : ''}.
    </div>
  )
}

export function NotFound() {
  return (
    <div className="state-box">
      <i className="fa-solid fa-compass" />
      Page not found. <Link to="/classes/rules">Back to List of Rules</Link>
    </div>
  )
}
