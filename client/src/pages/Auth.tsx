import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { auth } from '../api/auth'

type Field = { name: string; label: string; type: 'email' | 'password'; isNew?: boolean }
const email: Field = { name: 'email', label: 'Email', type: 'email' }
const password: Field = { name: 'password', label: 'Password', type: 'password' }
const newPassword: Field = { ...password, isNew: true }

function Card({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="auth">
      <div className="panel">
        <div className="auth-brand">Uptime Robot</div>
        <h1>{title}</h1>
        <p className="step">{text}</p>
        {children}
      </div>
    </div>
  )
}

type FormProps = {
  title: string
  text: string
  fields: Field[]
  action: string
  // Returns a message to show, or nothing when it moves to another page.
  onSubmit: (values: Record<string, string>) => Promise<string | void>
  children: ReactNode
}

function AuthForm({ title, text, fields, action, onSubmit, children }: FormProps) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ error: boolean; text: string }>()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setBusy(true)
    setResult(undefined)
    try {
      const message = await onSubmit(values)
      if (message) setResult({ error: false, text: message })
    } catch (error) {
      setResult({ error: true, text: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title={title} text={text}>
      <form onSubmit={submit}>
        {fields.map((f) => (
          <label className="form-row" key={f.name}>
            {f.label}
            <input
              name={f.name}
              type={f.type}
              required
              minLength={f.isNew ? 8 : undefined}
              maxLength={f.type === 'password' ? 128 : 254}
              autoComplete={f.type === 'email' ? 'email' : f.isNew ? 'new-password' : 'current-password'}
            />
          </label>
        ))}
        <button className="btn-primary" disabled={busy}>{action}</button>
      </form>
      {result && <p className={result.error ? 'hint err' : 'hint'} role={result.error ? 'alert' : 'status'}>{result.text}</p>}
      <p className="hint">{children}</p>
    </Card>
  )
}

export function Login() {
  const navigate = useNavigate()
  return (
    <AuthForm key="login" title="Log in" text="Sign in to see your monitors." fields={[email, password]} action="Log in"
      onSubmit={async (values) => { await auth.login(values); navigate('/') }}>
      <Link to="/register">Create an account</Link> · <Link to="/forgot-password">Forgot password?</Link>
    </AuthForm>
  )
}

export function Register() {
  const navigate = useNavigate()
  return (
    <AuthForm key="register" title="Create account" text="Get an email when your site goes down." fields={[email, newPassword]} action="Register"
      onSubmit={async (values) => { await auth.register(values); navigate('/check-email') }}>
      Already registered? <Link to="/login">Log in</Link>
    </AuthForm>
  )
}

export const CheckEmail = () => (
  <AuthForm key="resend" title="Check your email" text="Open the link we sent you. Nothing arrived? Enter your address to send it again." fields={[email]} action="Resend email"
    onSubmit={async (values) => (await auth.resend(values)).message}>
    <Link to="/login">Back to log in</Link>
  </AuthForm>
)

export function Verify() {
  const [params] = useSearchParams()
  return (
    <AuthForm key="verify" title="Verify your email" text="Confirm that this address is yours." fields={[]} action="Verify"
      onSubmit={async () => { await auth.verify({ token: params.get('token') ?? '' }); return 'Your email is verified.' }}>
      <Link to="/">Continue</Link> · <Link to="/check-email">Send a new link</Link>
    </AuthForm>
  )
}

export const ForgotPassword = () => (
  <AuthForm key="forgot" title="Forgot password" text="We will email you a reset link." fields={[email]} action="Send link"
    onSubmit={async (values) => (await auth.forgotPassword(values)).message}>
    <Link to="/login">Back to log in</Link>
  </AuthForm>
)

export function ResetPassword() {
  const [params] = useSearchParams()
  return (
    <AuthForm key="reset" title="Reset password" text="Choose a new password." fields={[{ ...newPassword, label: 'New password' }]} action="Save password"
      onSubmit={async (values) => { await auth.resetPassword({ ...values, token: params.get('token') ?? '' }); return 'Password saved. You can log in with it now.' }}>
      <Link to="/login">Back to log in</Link>
    </AuthForm>
  )
}
