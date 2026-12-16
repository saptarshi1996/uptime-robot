import { useCallback } from 'react'
import { Link, useLocation, useMatch } from 'react-router-dom'
import { monitors, usePolled } from '../api/monitors'

export function Breadcrumbs() {
  const { pathname } = useLocation()
  const id = useMatch('/monitors/:id')?.params.id
  const { data: monitor, error } = usePolled(useCallback(() => (id ? monitors.get(id) : Promise.resolve(undefined)), [id]))

  let section = <>Monitors</>
  let page = 'Overview'
  if (id) {
    section = <Link to="/">Monitors</Link>
    page = monitor?.name ?? (error ? 'Not found' : 'Loading…')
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
