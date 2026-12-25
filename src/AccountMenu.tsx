import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react'
import type { AuthUser } from './Auth'
import './AccountMenu.css'

interface Props {
    user: AuthUser
    onLogout: () => Promise<void>
}

export default function AccountMenu({ user, onLogout }: Props) {
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const menuRef = useRef<HTMLDivElement>(null)

    const initials = user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join('') || 'U'

    useEffect(() => {
        function outside(event: PointerEvent) {
            if (!menuRef.current?.contains(event.target as Node)) {
                setOpen(false)
            }
        }

        function keyboard(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setOpen(false)
            }
        }

        document.addEventListener('pointerdown', outside)
        document.addEventListener('keydown', keyboard)

        return () => {
            document.removeEventListener('pointerdown', outside)
            document.removeEventListener('keydown', keyboard)
        }
    }, [])

    async function signOut() {
        if (busy) return

        setBusy(true)
        setError('')

        try {
            await onLogout()
        } catch {
            setError('Unable to sign out. Please try again.')
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="ss-account" ref={menuRef}>
            <button
                type="button"
                className="ss-account-trigger"
                onClick={() => setOpen(!open)}
                aria-label="Account options"
                aria-expanded={open}
            >
                <span className="ss-account-avatar">
                    {initials}
                </span>

                <ChevronDown size={15} />
            </button>

            {open && (
                <div className="ss-account-dropdown">
                    <div className="ss-account-profile">
                        <span className="ss-account-avatar large">
                            {initials}
                        </span>

                        <div className="ss-account-details">
                            <strong>{user.name}</strong>
                            <small>{user.email}</small>
                        </div>
                    </div>

                    <div className="ss-account-divider" />

                    <div className="ss-account-status">
                        <ShieldCheck size={17} />
                        Authenticated account
                    </div>

                    <div className="ss-account-divider" />

                    {error && (
                        <p className="ss-account-error" role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        type="button"
                        className="ss-account-logout"
                        onClick={signOut}
                        disabled={busy}
                    >
                        <LogOut size={18} />
                        {busy ? 'Signing out...' : 'Sign out'}
                    </button>
                </div>
            )}
        </div>
    )
}
