const API = (import.meta.env.DEV ? 'http://127.0.0.1:8788' : window.location.origin) + '/api'

export type BoardRole = 'owner' | 'editor' | 'viewer'
export type InviteRole = 'editor' | 'viewer'

export interface BoardMember {
    id: string
    name: string
    role: BoardRole
    joinedAt: string
}

export interface BoardInvite {
    id: string
    boardId: string
    email: string
    role: InviteRole
    token: string
    expiresAt: string
}

export interface AcceptedInvite {
    success: boolean
    boardId: string
    role: BoardRole
}

async function request<T>(
    path: string,
    method = 'GET',
    body?: unknown
): Promise<T> {
    const response = await fetch(`${API}${path}`, {
        method,
        credentials: 'include',
        headers: body === undefined
            ? undefined
            : { 'Content-Type': 'application/json' },
        body: body === undefined
            ? undefined
            : JSON.stringify(body),
        signal: AbortSignal.timeout(10000)
    })

    const data = await response.json().catch(() => null)

    if (!response.ok) {
        throw new Error(
            data?.error || `Request failed: ${response.status}`
        )
    }

    return data as T
}

export const sharing = {
    members: (boardId: string) =>
        request<BoardMember[]>(
            `/boards/${encodeURIComponent(boardId)}/members`
        ),

    invite: (
        boardId: string,
        email: string,
        role: InviteRole
    ) =>
        request<BoardInvite>(
            `/boards/${encodeURIComponent(boardId)}/invites`,
            'POST',
            { email, role }
        ),

    accept: (token: string) =>
        request<AcceptedInvite>(
            '/invites/accept',
            'POST',
            { token }
        ),

    updateRole: (
        boardId: string,
        userId: string,
        role: InviteRole
    ) =>
        request<{ success: boolean; role: BoardRole }>(
            `/boards/${encodeURIComponent(boardId)}/members/${encodeURIComponent(userId)}`,
            'PUT',
            { role }
        ),

    remove: (boardId: string, userId: string) =>
        request<{ success: boolean }>(
            `/boards/${encodeURIComponent(boardId)}/members/${encodeURIComponent(userId)}`,
            'DELETE'
        ),

    invitationLink: (token: string) =>
        `${window.location.origin}/#invite=${encodeURIComponent(token)}`
}

