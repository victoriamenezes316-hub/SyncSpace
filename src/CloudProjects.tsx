import { useEffect, useState } from 'react'
import { Cloud, RefreshCw, ChevronRight } from 'lucide-react'
import { cloudBoards, type CloudBoard } from './Collaboration'
import './CloudProjects.css'

export default function CloudProjects({ search = '' }: { search?: string }) {
    const [boards, setBoards] = useState<CloudBoard[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refresh, setRefresh] = useState(0)

    useEffect(() => {
        let cancelled = false

        setLoading(true)
        setError('')

        cloudBoards.list()
            .then(result => {
                if (!cancelled) setBoards(result)
            })
            .catch(() => {
                if (!cancelled) setError('Unable to load cloud projects.')
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [refresh])

    const filtered = boards.filter(board =>
        board.name.toLowerCase().includes(search.toLowerCase())
    )

    return (
        <section className="ss-cloud-projects">
            <div className="ss-cloud-heading">
                <Cloud size={23} />
                <h2>Cloud projects</h2>
                <span>{boards.length}</span>

                <button
                    title="Refresh cloud projects"
                    aria-label="Refresh cloud projects"
                    disabled={loading}
                    onClick={() => setRefresh(value => value + 1)}
                >
                    <RefreshCw size={17} />
                </button>
            </div>

            <p>Access your shared and collaborative boards.</p>

            {loading && <p role="status">Loading cloud projects...</p>}
            {error && <p role="alert">{error}</p>}

            {!loading && !error && !filtered.length && (
                <div className="ss-cloud-empty">
                    <Cloud size={32} />
                    <strong>No cloud projects found</strong>
                    <span>Shared boards will appear here.</span>
                </div>
            )}

            {!loading && !error && (
                <div className="ss-cloud-grid">
                    {filtered.map(board => (
                        <button
                            key={board.id}
                            className="ss-cloud-card"
                            onClick={() => {
                                window.location.assign(
                                    '?board=' + encodeURIComponent(board.id)
                                )
                            }}
                        >
                            <div className="ss-cloud-icon">
                                <Cloud size={23} />
                            </div>

                            <div className="ss-cloud-info">
                                <strong>{board.name}</strong>
                                <small>
                                    {board.role || 'Member'} · Cloud project
                                </small>
                                <small>
                                    {new Date(board.updatedAt).toLocaleDateString()}
                                </small>
                            </div>

                            <ChevronRight size={18} />
                        </button>
                    ))}
                </div>
            )}
        </section>
    )
}
