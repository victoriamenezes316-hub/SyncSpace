import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, ArrowRight, Layers, Users, Sparkles, ShieldCheck } from 'lucide-react'
import { auth, type AuthUser } from './Auth'
import './AuthScreen.css'

interface Props {
    onAuthenticated: (user: AuthUser) => void
    onDemo?: () => void
}

export default function AuthScreen({ onAuthenticated, onDemo }: Props) {
    const [mode, setMode] = useState<'login' | 'register'>('login')
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const registering = mode === 'register'

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (busy) return

        setBusy(true)
        setError('')

        try {
            if (registering) {
                await auth.register(name, email, password)
                setMode('login')
            }

            const user = await auth.login(email, password)

            setPassword('')
            onAuthenticated(user)

        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Something went wrong. Please try again.'
            )
        } finally {
            setBusy(false)
        }
    }

    function changeMode() {
        setMode(registering ? 'login' : 'register')
        setError('')
        setPassword('')
        setShowPassword(false)
    }

    return (
        <main className="ss-auth">
            <section className="ss-auth-hero">

                <div className="ss-auth-brand">
                    <Layers size={30} />
                    <span>SyncSpace</span>
                </div>

                <div className="ss-auth-illustration" aria-hidden="true">
                    <div className="ss-auth-board">
                        <div className="ss-auth-board-toolbar">
                            <span />
                            <span />
                            <span />
                        </div>

                        <div className="ss-auth-sticky sticky-yellow">
                            Big ideas start here.
                        </div>

                        <div className="ss-auth-sticky sticky-blue">
                            Create together.
                        </div>

                        <div className="ss-auth-sticky sticky-green">
                            Make it happen!
                        </div>

                        <div className="ss-auth-cursor cursor-pink">
                            &#9650; Alex
                        </div>

                        <div className="ss-auth-cursor cursor-purple">
                            &#9650; Sam
                        </div>
                    </div>
                </div>

                <div className="ss-auth-message">
                    <h1>Great ideas<br />grow together.</h1>

                    <p>
                        Your creative workspace for brainstorming,
                        designing and collaborating in real time.
                    </p>
                </div>

                <div className="ss-auth-features">
                    <span><Users size={17} /> Collaborate</span>
                    <span><Sparkles size={17} /> Create</span>
                    <span><ShieldCheck size={17} /> Stay connected</span>
                </div>
            </section>

            <section className="ss-auth-main">
                <div className="ss-auth-form-wrapper">

                    <div className="ss-auth-heading">
                        <h2>
                            {registering
                                ? 'Create your account'
                                : 'Welcome back'}
                        </h2>

                        <p>
                            {registering
                                ? 'Start bringing your ideas to life.'
                                : 'Sign in to your creative workspace.'}
                        </p>
                    </div>

                    <form onSubmit={submit} className="ss-auth-form">

                        {registering && (
                            <label>
                                Full name
                                <input
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    placeholder="Your name"
                                    autoComplete="name"
                                    minLength={2}
                                    maxLength={80}
                                    disabled={busy}
                                    required
                                />
                            </label>
                        )}

                        <label>
                            Email address
                            <input
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                autoComplete="email"
                                maxLength={254}
                                disabled={busy}
                                required
                            />
                        </label>

                        <label>
                            Password

                            <div className="ss-auth-password">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    autoComplete={
                                        registering
                                            ? 'new-password'
                                            : 'current-password'
                                    }
                                    minLength={registering ? 12 : undefined}
                                    maxLength={128}
                                    disabled={busy}
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={
                                        showPassword
                                            ? 'Hide password'
                                            : 'Show password'
                                    }
                                >
                                    {showPassword
                                        ? <EyeOff size={19} />
                                        : <Eye size={19} />}
                                </button>
                            </div>
                        </label>

                        {registering && (
                            <small className="ss-auth-hint">
                                Use at least 12 characters.
                            </small>
                        )}

                        {error && (
                            <div className="ss-auth-error" role="alert">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="ss-auth-submit"
                            disabled={busy}
                        >
                            {busy
                                ? 'Please wait...'
                                : registering
                                    ? 'Create account'
                                    : 'Sign in'}

                            {!busy && <ArrowRight size={19} />}
                        </button>

                    </form>

                    <div className="ss-auth-switch">
                        {registering
                            ? 'Already have an account?'
                            : 'New to SyncSpace?'}

                        <button
                            type="button"
                            onClick={changeMode}
                            disabled={busy}
                        >
                            {registering
                                ? 'Sign in'
                                : 'Create an account'}
                        </button>
                    </div>

                    {onDemo && (
    <div className="ss-demo-access">
        <button type="button" disabled={busy} onClick={onDemo}>
            <Sparkles size={18} />
            Try without an account
            <ArrowRight size={17} />
        </button>
        <small>Explore SyncSpace for free. No registration required.</small>
    </div>
)}
<footer className="ss-auth-footer">
                        SyncSpace &copy; {new Date().getFullYear()}
                    </footer>

                </div>
            </section>
        </main>
    )
}

