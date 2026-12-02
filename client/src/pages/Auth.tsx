import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Field = { name: string; label: string; type: 'email' | 'password' }
const email: Field = { name: 'email', label: 'Email', type: 'email' }
const password: Field = { name: 'password', label: 'Password', type: 'password' }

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

// The auth endpoints do not exist yet, so submitting only says so.
function AuthForm({ title, text, fields, action, children }: { title: string; text: string; fields: Field[]; action: string; children: ReactNode }) {
  const [sent, setSent] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSent(true)
  }

  return (
    <Card title={title} text={text}>
      <form onSubmit={submit}>
        {fields.map((f) => (
          <label className="form-row" key={f.name}>
            {f.label}
            <input name={f.name} type={f.type} required minLength={f.type === 'password' ? 8 : undefined} />
          </label>
        ))}
        <button className="btn-primary">{action}</button>
      </form>
      {sent && <p className="hint err" role="alert">Not connected yet. <Link to="/">View the sample dashboard</Link></p>}
      <p className="hint">{children}</p>
    </Card>
  )
}

export const Login = () => (
  <AuthForm key="login" title="Log in" text="Sign in to see your monitors." fields={[email, password]} action="Log in">
    <Link to="/register">Create an account</Link> · <Link to="/forgot-password">Forgot password?</Link>
  </AuthForm>
)

export const Register = () => (
  <AuthForm key="register" title="Create account" text="Get an email when your site goes down." fields={[email, password]} action="Register">
    Already registered? <Link to="/login">Log in</Link>
  </AuthForm>
)

export const ForgotPassword = () => (
  <AuthForm key="forgot" title="Forgot password" text="We will email you a reset link." fields={[email]} action="Send link">
    <Link to="/login">Back to log in</Link>
  </AuthForm>
)

export const ResetPassword = () => (
  <AuthForm key="reset" title="Reset password" text="Choose a new password." fields={[{ ...password, label: 'New password' }]} action="Save password">
    <Link to="/login">Back to log in</Link>
  </AuthForm>
)

export const CheckEmail = () => (
  <Card title="Check your email" text="We will send a verification link to your address.">
    <p className="hint"><Link to="/login">Back to log in</Link></p>
  </Card>
)

export const Verify = () => (
  <AuthForm key="verify" title="Verify your email" text="Confirm that this address is yours." fields={[]} action="Verify">
    <Link to="/login">Back to log in</Link>
  </AuthForm>
)
