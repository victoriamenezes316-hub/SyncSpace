import InvitationScreen from './InvitationScreen'
import { AuthContext } from './AuthContext'
import { useEffect, useState, type ReactNode } from 'react'
import { auth, type AuthUser } from './Auth'
import AuthScreen from './AuthScreen'

interface Props {
    children: ReactNode
}

const PUBLIC_DEMO = import.meta.env.VITE_PUBLIC_DEMO === 'true'

const DEMO_USER: AuthUser = {
    id: 'local-demo-workspace',
    name: 'Demo Guest',
    email: 'guest@example.invalid'
}

export default function AuthGate({ children }: Props) {
    const [user, setUser] = useState<AuthUser | null>(
        PUBLIC_DEMO ? DEMO_USER : null
    )

    const [loading, setLoading] = useState(!PUBLIC_DEMO)
    const [isDemo, setIsDemo] = useState(PUBLIC_DEMO)

    useEffect(() => {
        if (PUBLIC_DEMO) return

        let cancelled = false

        auth.me()
            .then(user => {
                if (!cancelled) setUser(user)
            })
            .catch(() => {
                if (!cancelled) setUser(null)
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [])

    if (loading) {
        return (
            <div style={{
                position: 'fixed',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                background: '#FDF2F8',
                color: '#DB2777',
                fontFamily: 'Inter, Arial, sans-serif'
            }}>
                <h1 style={{ margin: 0 }}>SyncSpace</h1>
                <span>Loading your workspace...</span>
            </div>
        )
    }

    if (!user) {
        return (
            <AuthScreen
                onAuthenticated={setUser}
                onDemo={() => {
                    window.history.replaceState(
                        null, '', window.location.pathname
                    )
                    setIsDemo(true)
                    setUser(DEMO_USER)
                }}
            />
        )
    }

    const invitationToken = isDemo
        ? null
        : new URLSearchParams(
            window.location.hash.slice(1)
        ).get('invite')

    async function logout() {
        if (PUBLIC_DEMO) {
            window.location.assign(window.location.pathname)
            return
        }

        if (!isDemo) await auth.logout()

        setIsDemo(false)

        window.history.replaceState(
            null, '', window.location.pathname
        )

        setUser(null)
    }

    return (
        <AuthContext.Provider value={{ user, logout, isDemo }}>
            {invitationToken ? (
                <InvitationScreen token={invitationToken} />
            ) : children}
        </AuthContext.Provider>
    )
}
