import { Link, useLocation, useMatch } from 'react-router-dom'
import { useMonitors } from '../api/sample'

export function Breadcrumbs() {
  const monitors = useMonitors()
  const { pathname } = useLocation()
  const id = useMatch('/monitors/:id')?.params.id

  let section = <>Monitors</>
  let page = 'Overview'
  if (id) {
    section = <Link to="/">Monitors</Link>
    page = monitors.find((m) => m.id === id)?.name ?? 'Not found'
  } else if (pathname.startsWith('/settings')) {
    section = <>Account</>
    page = 'Settings'
  }

  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {section} / <b aria-current="page">{page}</b>
    </nav>
  )
}
