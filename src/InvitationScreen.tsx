import { useState } from 'react'
import { Mail, Users, ShieldCheck } from 'lucide-react'
import { sharing } from './Sharing'
import './Invitation.css'

export default function InvitationScreen({
    token
}: {
    token: string
}) {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    async function accept() {
        setBusy(true)
        setError('')

        try {
            const result = await sharing.accept(token)

            const url = new URL(window.location.href)

            url.hash = ''
            url.search = ''
            url.searchParams.set('board', result.boardId)

            window.location.replace(url.toString())
        } catch (e) {
            setError(
                e instanceof Error ? e.message : String(e)
            )
        } finally {
            setBusy(false)
        }
    }

    function decline() {
        const url = new URL(window.location.href)

        url.hash = ''
        url.search = ''

        window.location.replace(url.toString())
    }

    return (
        <main className="ss-invitation-screen">
            <section className="ss-invitation-card">
                <div className="ss-invitation-icon">
                    <Mail size={32}/>
                </div>

                <span className="ss-invitation-brand">
                    SyncSpace
                </span>

                <h1>You're invited!</h1>

                <p>
                    Someone has invited you to collaborate
                    on a SyncSpace board.
                </p>

                <div className="ss-invitation-feature">
                    <Users size={20}/>
                    <span>Collaborate in real time</span>
                </div>

                <div className="ss-invitation-feature">
                    <ShieldCheck size={20}/>
                    <span>Private and permission-based access</span>
                </div>

                {error && (
                    <div className="ss-invitation-error" role="alert">
                        {error}
                        <small>
                            Make sure you are signed in with
                            the invited email address.
                        </small>
                    </div>
                )}

                <button
                    className="ss-invitation-accept"
                    disabled={busy}
                    onClick={() => void accept()}
                >
                    {busy ? 'Accepting...' : 'Accept invitation'}
                </button>

                <button
                    className="ss-invitation-decline"
                    disabled={busy}
                    onClick={decline}
                >
                    Back to dashboard
                </button>
            </section>
        </main>
    )
}
