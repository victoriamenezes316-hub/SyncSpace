export interface RemoteCursor {
    participantId: string
    name: string
    color: string
    x: number
    y: number
}

interface Props {
    cursors: RemoteCursor[]
    zoom: number
    offset: { x: number; y: number }
}

export default function LiveCursors({
    cursors,
    zoom,
    offset
}: Props) {
    return (
        <div
            aria-hidden="true"
            style={{
                position: 'absolute',
                inset: 0,
                overflow: 'hidden',
                pointerEvents: 'none',
                zIndex: 30
            }}
        >
            {cursors.map(cursor => (
                <div
                    key={cursor.participantId}
                    style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        transform: `translate3d(${offset.x + cursor.x * zoom}px, ${offset.y + cursor.y * zoom}px, 0)`,
                        transition: 'transform 45ms linear',
                        willChange: 'transform'
                    }}
                >
                    <svg width="24" height="28" viewBox="0 0 24 28">
                        <path
                            d="M2 2 L21 14 L12 16 L8 25 Z"
                            fill={cursor.color}
                            stroke="white"
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                        />
                    </svg>

                    <span style={{
                        position: 'absolute',
                        top: 23,
                        left: 15,
                        background: cursor.color,
                        color: 'white',
                        padding: '4px 9px',
                        borderRadius: 7,
                        fontSize: 11,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        boxShadow: '0 3px 8px #0002'
                    }}>
                        {cursor.name}
                    </span>
                </div>
            ))}
        </div>
    )
}
