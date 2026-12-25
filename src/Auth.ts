const API = (import.meta.env.DEV ? 'http://127.0.0.1:8788' : window.location.origin) + '/api/auth'

export interface AuthUser {
    id: string
    email: string
    name: string
    expiresAt?: string
}

async function request<T>(
    path: string,
    method = 'GET',
    body?: unknown
): Promise<T> {

    const response = await fetch(`${API}${path}`, {
        method,
        credentials: 'include',
        headers: (body === undefined && method !== 'POST')
            ? undefined
            : { 'Content-Type': 'application/json' },
        body: (body === undefined && method !== 'POST')
            ? undefined
            : JSON.stringify(body ?? {}),
        signal: AbortSignal.timeout(15000)
    })

    const data = await response.json()

    if (!response.ok) {
        throw new Error(
            data.error || 'Authentication failed'
        )
    }

    return data as T
}

export const auth = {
    register: (
        name: string,
        email: string,
        password: string
    ) => request<AuthUser>('/register', 'POST', {
        name,
        email,
        password
    }),

    login: (
        email: string,
        password: string
    ) => request<AuthUser>('/login', 'POST', {
        email,
        password
    }),

    me: () => request<AuthUser>('/me'),

    logout: () => request<{ success: boolean }>(
        '/logout',
        'POST'
    )
}


