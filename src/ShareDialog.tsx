import './Sharing.css'
import { useEffect, useRef, useState } from 'react'
import { X, Lock, Link2, UserPlus, Trash2 } from 'lucide-react'
import { sharing } from './Sharing'
import type { BoardMember, InviteRole, BoardRole } from './Sharing'
import { cloudBoards } from './Collaboration'

function avatarColor(id: string) {
    const palette = [
        '#FCE7F3:#BE185D',
        '#DBEAFE:#1D4ED8',
        '#DCFCE7:#15803D',
        '#FEF3C7:#B45309',
        '#EDE9FE:#6D28D9',
        '#FFEDD5:#C2410C'
    ]

    let hash = 0

    for (const char of id) {
        hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
    }

    const [background, color] =
        palette[hash % palette.length].split(':')

    return { background, color }
}

export default function ShareDialog({
    onClose,
    onShare
}: {
    onClose: () => void
    onShare: () => Promise<string>
}) {
    const dialog = useRef<HTMLDialogElement>(null)

    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [link, setLink] = useState('')
    const [inviteLink, setInviteLink] = useState('')
    const [boardId, setBoardId] = useState('')
    const [email, setEmail] = useState('')
    const [inviteRole, setInviteRole] =
        useState<InviteRole>('editor')
    const [myRole, setMyRole] =
        useState<BoardRole | null>(null)
    const [members, setMembers] =
        useState<BoardMember[]>([])

    const owner = myRole === 'owner'

    async function refreshMembers(id: string) {
        const people = await sharing.members(id)
        setMembers(people)
    }

    async function initialize() {
        setBusy(true)
        setError('')

        try {
            const url = await onShare()
            const id = new URL(
                url, window.location.origin
            ).searchParams.get('board')

            if (!id) {
                throw new Error('Invalid board link')
            }

            const board = await cloudBoards.get(id) as {
                role?: BoardRole
            }

            setBoardId(id)
            setLink(url)
            setMyRole(board.role ?? null)

            await refreshMembers(id)
        } catch (e) {
            setError(
                e instanceof Error ? e.message : String(e)
            )
        } finally {
            setBusy(false)
        }
    }

    useEffect(() => {
        const node = dialog.current
        node?.showModal()
        return () => node?.close()
    }, [])

    async function copy(value: string) {
        setError('')

        try {
            await navigator.clipboard.writeText(value)
            setNotice('Link copied to clipboard.')
        } catch {
            setError('Unable to copy. Select the link manually.')
        }
    }

    async function createInvite() {
        if (!boardId || !owner || !email.trim()) return

        setBusy(true)
        setError('')
        setNotice('')
        setInviteLink('')

        try {
            const invite = await sharing.invite(
                boardId,
                email.trim(),
                inviteRole
            )

            const url = sharing.invitationLink(invite.token)

            setInviteLink(url)
            setEmail('')
            const status = (invite as {
                emailStatus?: 'sent' | 'failed' | 'not_configured'
            }).emailStatus

            setNotice(
                status === 'sent'
                    ? 'Invitation submitted for email delivery. Valid for 7 days.'
                    : status === 'failed'
                    ? 'Email delivery failed. Copy the invitation link below.'
                    : 'Invitation created. Copy the link below.'
            )
        } catch (e) {
            setError(
                e instanceof Error ? e.message : String(e)
            )
        } finally {
            setBusy(false)
        }
    }

    async function changeRole(
        member: BoardMember,
        role: InviteRole
    ) {
        setBusy(true)
        setError('')
        setNotice('')

        try {
            await sharing.updateRole(boardId, member.id, role)
            await refreshMembers(boardId)
            setNotice('Permissions updated.')
        } catch (e) {
            setError(
                e instanceof Error ? e.message : String(e)
            )
        } finally {
            setBusy(false)
        }
    }

    async function removeMember(member: BoardMember) {
        if (!window.confirm(`Remove ${member.name}'s access?`)) {
            return
        }

        setBusy(true)
        setError('')
        setNotice('')

        try {
            await sharing.remove(boardId, member.id)
            await refreshMembers(boardId)
            setNotice('Member removed.')
        } catch (e) {
            setError(
                e instanceof Error ? e.message : String(e)
            )
        } finally {
            setBusy(false)
        }
    }

    return (
        <dialog
            ref={dialog}
            className="ss-share-dialog"
            onCancel={e => {
                e.preventDefault()
                onClose()
            }}
            onClick={e => {
                if (e.target === e.currentTarget) onClose()
            }}
        >
            <div className="ss-share-body">
                <header>
                    <h2>Share this board</h2>
                    <button
                        className="ss-share-close"
                        aria-label="Close"
                        onClick={onClose}
                    >
                        <X size={20}/>
                    </button>
                </header>

                <p>Collaborate with others in real time.</p>

                {!boardId && (
                    <button
                        className="ss-share-copy"
                        disabled={busy}
                        onClick={() => void initialize()}
                    >
                        <UserPlus size={18}/>
                        {busy ? 'Connecting...' : 'Manage sharing'}
                    </button>
                )}

                {boardId && (
                    <>
                        {owner && (
                            <>
                                <form
                                    className="ss-share-invite"
                                    onSubmit={e => {
                                        e.preventDefault()
                                        void createInvite()
                                    }}
                                >
                                    <input
                                        type="email"
                                        placeholder="Enter email address"
                                        aria-label="Email address"
                                        value={email}
                                        required
                                        disabled={busy}
                                        onChange={e => setEmail(e.target.value)}
                                    />

                                    <select
                                        className="ss-share-select"
                                        aria-label="Invitation role"
                                        value={inviteRole}
                                        disabled={busy}
                                        onChange={e =>
                                            setInviteRole(
                                                e.target.value as InviteRole
                                            )
                                        }
                                    >
                                        <option value="editor">Editor</option>
                                        <option value="viewer">Viewer</option>
                                    </select>

                                    <button
                                        type="submit"
                                        disabled={busy || !email.trim()}
                                    >
                                        Invite
                                    </button>
                                </form>

                                <small>
                                    Create a private invitation link.
                                </small>

                                {inviteLink && (
                                    <div className="ss-invite-result">
                                        <strong>Invitation ready</strong>
                                        <input
                                            className="ss-sharing-link"
                                            value={inviteLink}
                                            readOnly
                                            aria-label="Private invitation link"
                                            onFocus={e => e.target.select()}
                                        />
                                        <button
                                            className="ss-share-copy"
                                            onClick={() => void copy(inviteLink)}
                                        >
                                            <Link2 size={16}/>
                                            Copy invitation
                                        </button>
                                    </div>
                                )}
                            </>
                        )}

                        <hr/>

                        <h3>People with access</h3>

                        <div className="ss-members-list">
                            {members.map(member => (
                                <div
                                    className="ss-share-person"
                                    key={member.id}
                                >
                                    <span
                                        className="ss-share-avatar"
                                        style={avatarColor(member.id)}
                                    >
                                        {member.name.slice(0, 2).toUpperCase()}
                                    </span>

                                    <strong>{member.name}</strong>

                                    <div className="ss-member-actions">
                                        {owner && member.role !== 'owner' ? (
                                            <>
                                                <select
                                                    className="ss-share-select"
                                                    value={member.role}
                                                    disabled={busy}
                                                    aria-label={`Role of ${member.name}`}
                                                    onChange={e =>
                                                        void changeRole(
                                                            member,
                                                            e.target.value as InviteRole
                                                        )
                                                    }
                                                >
                                                    <option value="editor">Editor</option>
                                                    <option value="viewer">Viewer</option>
                                                </select>

                                                <button
                                                    className="ss-member-remove"
                                                    title="Remove access"
                                                    aria-label={`Remove ${member.name}`}
                                                    disabled={busy}
                                                    onClick={() => void removeMember(member)}
                                                >
                                                    <Trash2 size={16}/>
                                                </button>
                                            </>
                                        ) : (
                                            <span className="ss-share-role">
                                                {member.role}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <hr/>

                        <h3>General access</h3>

                        <div className="ss-share-person">
                            <Lock size={20}/>
                            <div>
                                <strong>Restricted</strong>
                                <p>Only authorized people can access.</p>
                            </div>
                        </div>

                        <button
                            className="ss-share-copy"
                            onClick={() => void copy(link)}
                        >
                            <Link2 size={18}/>
                            Copy board link
                        </button>

                        <input
                            className="ss-sharing-link"
                            readOnly
                            value={link}
                            aria-label="Board link"
                            onFocus={e => e.target.select()}
                        />
                    </>
                )}

                {notice && (
                    <small role="status">{notice}</small>
                )}

                {error && (
                    <small role="alert" style={{ color: '#dc2626' }}>
                        {error}
                    </small>
                )}
            </div>
        </dialog>
    )
}


