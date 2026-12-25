import { createContext, useContext } from 'react'
import type { AuthUser } from './Auth'

interface AuthContextValue {
    user: AuthUser
    isDemo?: boolean
    logout: () => Promise<void>
}

export const AuthContext =
    createContext<AuthContextValue | null>(null)

export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('Authentication context unavailable')
    }

    return context
}

