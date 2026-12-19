import { useEffect, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { alerts, type WebhookKind } from '../api/alerts'
import type { User } from '../api/auth'
import { StatusPageSettings } from '../components/StatusPageSettings'

const names = { slack: 'Slack', discord: 'Discord' }

export function Settings() {
  const user = useOutletContext<User>()
  // undefined while loading.
  const [webhook, setWebhook] = useState<WebhookKind | null>()
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    alerts.get().then((r) => setWebhook(r.webhook), (e: Error) => { setFailed(true); setMessage(e.message) })
  }, [])

  const run = async (action: () => Promise<string>) => {
    setBusy(true)
    setMessage('')
    setFailed(false)
    try {
      setMessage(await action())
    } catch (e) {
      setFailed(true)
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const url = String(new FormData(form).get('url'))
    void run(async () => {
      setWebhook((await alerts.set(url)).webhook)
      form.reset()
      return 'Webhook saved.'
    })
  }
  const remove = () => run(async () => {
    setWebhook((await alerts.set(null)).webhook)
    return 'Webhook removed.'
  })
  const test = () => run(async () => {
    await alerts.test()
    return 'Test message sent.'
  })

  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p className="page-sub">Your account and where alerts are sent.</p></div></div>
      <section className="panel">
        <div className="stat-label">Email alerts</div>
        {user.verified ? (
          <p className="step">Down and recovery emails are sent to {user.email}.</p>
        ) : (
          <p className="step">No alerts are sent until {user.email} is verified.</p>
        )}
        <p className="hint">An alert is sent when a monitor fails 3 checks in a row, and again when it recovers.</p>
      </section>
      <section className="panel">
        <div className="stat-label">Slack or Discord</div>
        <p className="step">
          {webhook === undefined ? 'Loading…' : webhook ? `Alerts are also posted to a ${names[webhook]} webhook.` : 'No webhook set.'}
        </p>
        <form onSubmit={save}>
          <label className="form-row">
            Webhook URL
            <input type="url" name="url" required placeholder="https://hooks.slack.com/services/… or https://discord.com/api/webhooks/…" />
          </label>
          <div className="actions">
            {webhook && <button type="button" disabled={busy} onClick={() => void test()}>Send test</button>}
            {webhook && <button type="button" disabled={busy} onClick={() => void remove()}>Remove</button>}
            <button className="btn-primary" disabled={busy}>{webhook ? 'Replace' : 'Save'}</button>
          </div>
        </form>
        <p className="hint">The address is kept private and is never shown again after saving.</p>
        {message && <p className={failed ? 'hint err' : 'hint'} role={failed ? 'alert' : 'status'}>{message}</p>}
      </section>
      <StatusPageSettings />
    </>
  )
}
