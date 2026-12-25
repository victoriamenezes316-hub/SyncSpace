interface Participant {
    participantId: string
    name: string
    color: string
}

interface Props {
    participants: Participant[]
}

export default function LivePresence({ participants }: Props) {
    if (!participants.length) return null

    return (
        <div className="ss-live-presence">
            <div className="ss-live-avatars">
                {participants.slice(0, 4).map(p => (
                    <div
                        key={p.participantId}
                        className="ss-live-avatar"
                        title={p.name}
                        style={{
                            color: p.color,
                            background: `${p.color}20`,
                            borderColor: p.color
                        }}
                    >
                        {p.name.replace('Guest ', 'G')}
                    </div>
                ))}

                {participants.length > 4 && (
                    <div className="ss-live-avatar ss-live-extra">
                        +{participants.length - 4}
                    </div>
                )}
            </div>

            <span className="ss-live-count">
                <span className="ss-live-dot" />
                {participants.length} online
            </span>
        </div>
    )
}
