const API = (import.meta.env.DEV ? 'http://127.0.0.1:8788' : window.location.origin) + '/api'

export interface CloudBoard<T = unknown> {
    role?: 'owner' | 'editor' | 'viewer'
    id: string
    name: string
    content: T
    createdAt: string
    updatedAt: string
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await fetch(`${API}${path}`, {
        credentials: 'include',
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(10000)
    })
    if (!response.ok) throw new Error(`SyncSpace API: ${response.status}`)
    if (response.status === 204) return undefined as T
    return await response.json() as T
}

export const cloudBoards = {
    list: () => request<CloudBoard[]>('/boards'),
    get: <T = unknown>(id: string) => request<CloudBoard<T>>(`/boards/${encodeURIComponent(id)}`),
    create: <T>(name: string, content: T) => request<CloudBoard<T>>('/boards', 'POST', { name, content }),
    update: <T>(id: string, changes: { name?: string; content?: T }) => request<CloudBoard<T>>(`/boards/${encodeURIComponent(id)}`, 'PUT', changes),
    remove: (id: string) => request<void>(`/boards/${encodeURIComponent(id)}`, 'DELETE')
}

export function connectBoard(
    id: string,
    onMessage: (message: unknown) => void,
    onStatus: (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void,
    getPendingIds: () => string[] = () => []
) {
    const url = new URL(`${API}/boards/${encodeURIComponent(id)}/ws`)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'

    let socket: WebSocket | null = null
    let stopped = false
    let attempts = 0
    let retry: ReturnType<typeof setTimeout> | undefined
    let heartbeat: ReturnType<typeof setInterval> | undefined
    let lastPong = Date.now()

    function connect() {
        if (stopped) return

        onStatus('connecting')

        const recoveryUrl = new URL(url.toString())

        for (const id of getPendingIds().slice(0, 98)) {
            recoveryUrl.searchParams.append('pending', id)
        }

        const ws = new WebSocket(recoveryUrl)
        socket = ws

        if (import.meta.env.DEV) {
            Object.assign(window, {
                syncspaceDisconnect: () => {
                    ws.close(4001, 'Manual disconnect test')
                }
            })
        }

        ws.onopen = () => {
            if (stopped || socket !== ws) return

            lastPong = Date.now()
            // Wait for the server snapshot.

            heartbeat = setInterval(() => {
                if (ws.readyState !== WebSocket.OPEN) return

                if (document.visibilityState === 'hidden') {
                    lastPong = Date.now()
                    return
                }

                if (Date.now() - lastPong > 45000) {
                    ws.close(4000, 'Heartbeat timeout')
                    return
                }

                ws.send(JSON.stringify({ type: 'ping' }))
            }, 15000)
        }

        ws.onmessage = event => {
            if (stopped || socket !== ws) return
            if (typeof event.data !== 'string') return

            try {
                const message = JSON.parse(event.data)

                if (message?.type === 'permission-changed') {
                    stopped = true
                    clearInterval(heartbeat)
                    window.location.reload()
                    return
                }

                if (message?.type === 'pong') {
                    lastPong = Date.now()
                    return
                }

                onMessage(message)

                if (message?.type === 'board-snapshot') {
                    attempts = 0
                    onStatus('connected')
                    console.log('[SYNC] Snapshot received', {
                        revision: message.revision,
                        shapes: message.shapes?.length
                    })
                }
            } catch (error) {
                console.error('WebSocket message error:', error)
            }
        }

        ws.onerror = () => {
            if (!stopped && socket === ws) {
                onStatus('error')
            }
        }

        ws.onclose = event => {
            if (socket === ws && !stopped && [1008, 1009].includes(event.code)) {
                stopped = true
                clearTimeout(retry)
                clearInterval(heartbeat)

                console.warn('[SYNC] Connection rejected:', event.reason)
                onStatus('error')
                return
            }
            if (socket === ws && !stopped && event.code === 4003) {
                stopped = true
                clearInterval(heartbeat)
                window.location.reload()
                return
            }
            if (socket !== ws) return

            clearInterval(heartbeat)

            if (stopped) return

            console.warn('WebSocket closed:', event.code, event.reason)
            onStatus('disconnected')

            const MAX_RECONNECT_ATTEMPTS = 10

            if (attempts >= MAX_RECONNECT_ATTEMPTS) {
                stopped = true
                onStatus('error')
                console.warn('[SYNC] Reconnection limit reached')
                return
            }

            const delay = import.meta.env.DEV && event.code === 4001
                ? 20000
                : Math.min(1000 * 2 ** attempts++, 10000)
            retry = setTimeout(connect, delay)
        }
    }

    connect()

    return {
        send(message: unknown) {
            if (!socket || socket.readyState !== WebSocket.OPEN) {
                throw new Error('WebSocket not connected')
            }

            const data = JSON.stringify(message)

            if (new TextEncoder().encode(data).length > 4194304) {
                throw new Error('Message too large')
            }

            socket.send(data)
        },

        reconnect() {
            if (stopped || !socket) return

            if (socket.readyState === WebSocket.OPEN) {
                socket.close(4002, 'Synchronization recovery')
            }
        },

        close() {
            stopped = true
            clearTimeout(retry)
            clearInterval(heartbeat)
            socket?.close()
        }
    }
}











