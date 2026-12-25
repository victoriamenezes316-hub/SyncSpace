import { hashToken } from "./Auth";
import { readSessionToken, getSessionUserByHash } from "./AuthRoutes";
import { getBoardRole, canView, canEdit, unauthorized, boardNotFound } from "./Permissions";


export class BoardRoom {
    private operationQueue: Promise<void> = Promise.resolve();

    private messageLimits = new WeakMap<
        WebSocket,
        { startedAt: number; count: number }
    >();

    private allowMessage(socket: WebSocket): boolean {
        const now = Date.now();
        const current = this.messageLimits.get(socket);

        if (!current || now - current.startedAt >= 1000) {
            this.messageLimits.set(socket, {
                startedAt: now,
                count: 1
            });

            return true;
        }

        current.count++;

        return current.count <= 120;
    }

    private enqueue<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.operationQueue.then(operation);

        this.operationQueue = result.then(
            () => undefined,
            () => undefined
        );

        return result;
    }

    async fetch(request: Request): Promise<Response> {
        return this.enqueue(() => this.handleFetch(request));
    }

    async webSocketMessage(
        sender: WebSocket,
        message: string | ArrayBuffer
    ): Promise<void> {
        if (sender.readyState !== 1) return;

        if (!this.allowMessage(sender)) {
            sender.close(1008, "Message rate exceeded");
            return;
        }

        return this.enqueue(
            () => this.handleMessage(sender, message)
        );
    }
    private async broadcastPresence(
        excluded?: WebSocket
    ): Promise<void> {
        const candidates = this.state.getWebSockets().filter(
            socket => socket !== excluded && socket.readyState === 1
        );

        const sockets: WebSocket[] = [];

        for (const socket of candidates) {
            if (await this.authorizeSocket(socket)) {
                sockets.push(socket);
            }
        }

        const participants = sockets
            .map(socket => socket.deserializeAttachment() as {
                participantId?: string;
                name?: string;
                color?: string;
            } | null)
            .filter(p => p?.participantId)
            .map(p => ({
                participantId: p!.participantId,
                name: p!.name,
                color: p!.color
            }));

        const message = JSON.stringify({
            type: "presence-list",
            participants
        });

        for (const socket of sockets) {
            try {
                socket.send(message);
            } catch (error) {
                console.error("[PRESENCE ERROR]", error);
            }
        }
    }

    private cursorTimes = new WeakMap<WebSocket, number>();

    private state: DurableObjectState;

    constructor(state: DurableObjectState, private env: { syncspace_db: D1Database }) {
        this.state = state;
    }

    private async handleFetch(request: Request): Promise<Response> {
        if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
            return new Response("WebSocket required", {
                status: 426
            });
        }

        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);

        const match = new URL(request.url).pathname.match(
            /^\/api\/boards\/([^/]+)\/ws$/
        );

        if (!match) {
            return new Response("Invalid board", { status: 400 });
        }

        const boardId = decodeURIComponent(match[1]);

        const token = readSessionToken(request);

        if (!token) {
            return unauthorized();
        }

        const sessionHash = await hashToken(token);

        const user = await getSessionUserByHash(
            this.env.syncspace_db,
            sessionHash
        );

        if (!user) {
            return unauthorized();
        }

        const role = await getBoardRole(
            this.env.syncspace_db,
            boardId,
            user.id
        );

        if (!canView(role)) {
            return boardNotFound();
        }

        const db = this.env.syncspace_db;

        await db.batch([
            db.prepare(`
                INSERT OR IGNORE INTO board_shapes
                (board_id, shape_id, content, updated_at)
                SELECT
                    b.id,
                    json_extract(s.value, '$.id'),
                    s.value,
                    b.updated_at
                FROM boards b,
                     json_each(b.content, '$.shapes') s
                WHERE b.id = ?
                AND json_type(s.value, '$.id') = 'text'
                AND NOT EXISTS (
                    SELECT 1
                    FROM board_sync_state r
                    WHERE r.board_id = b.id
                )
            `).bind(boardId),

            db.prepare(`
                INSERT OR IGNORE INTO board_sync_state
                (board_id, revision)
                VALUES (?, 0)
            `).bind(boardId)
        ]);

        const snapshot = await db.batch<{
            content?: string;
            revision?: number;
        }>([
            db.prepare(`
                SELECT revision FROM board_sync_state
                WHERE board_id = ?
            `).bind(boardId),

            db.prepare(`
                SELECT content FROM board_shapes
                WHERE board_id = ?
                ORDER BY rowid
            `).bind(boardId)
        ]);

        const recoveryIds = new URL(request.url)
            .searchParams.getAll("pending");

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
            recoveryIds.length > 98 ||
            !recoveryIds.every(id => uuidPattern.test(id))
        ) {
            return new Response("Invalid recovery IDs", {
                status: 400
            });
        }

        let processedIds: string[] = [];

        if (recoveryIds.length > 0) {
            const placeholders = recoveryIds.map(() => "?").join(",");

            const result = await db.prepare(`
                SELECT patch_id
                FROM processed_patches
                WHERE board_id = ?
                AND user_id = ?
                AND patch_id IN (${placeholders})
            `).bind(
                boardId,
                user.id,
                ...recoveryIds
            ).all<{ patch_id: string }>();

            processedIds = result.results.map(row => row.patch_id);
        }

        this.state.acceptWebSocket(server);

        server.send(JSON.stringify({
            type: "board-snapshot",
            processedIds,
            revision: snapshot[0].results[0]?.revision ?? 0,
            shapes: snapshot[1].results.map(
                row => JSON.parse(String(row.content))
            )
        }));

        const colors = [
            "#DB2777",
            "#2563EB",
            "#059669",
            "#D97706",
            "#7C3AED",
            "#0891B2",
            "#DC2626",
            "#4F46E5"
        ];

        const active = this.state.getWebSockets()
            .filter(socket => socket !== server && socket.readyState === 1)
            .map(socket => socket.deserializeAttachment() as {
                name?: string;
                color?: string;
            } | null);

        let colorHash = 0;

        for (const char of user.id) {
            colorHash = (Math.imul(colorHash, 31) + char.charCodeAt(0)) >>> 0;
        }

        const participant = {
            boardId,
            participantId: crypto.randomUUID(),
            name: user.name,
            color: colors[colorHash % colors.length]
        };

        server.serializeAttachment({
            ...participant,
            userId: user.id,
            sessionHash,
            role
        });

        server.send(JSON.stringify({
            type: "presence-self",
            participantId: participant.participantId,
            name: participant.name,
            color: participant.color
        }));

        server.send(JSON.stringify({
            type: "connected",
            message: "Connected to SyncSpace BoardRoom"
        }));

        await this.broadcastPresence();

        return new Response(null, {
            status: 101,
            webSocket: client
        });
    }

    private async authorizeSocket(socket: WebSocket) {
        if (socket.readyState !== 1) return null;
        const attachment = socket.deserializeAttachment() as {
            boardId?: string;
            userId?: string;
            sessionHash?: string;
        } | null;

        if (
            !attachment?.boardId ||
            !attachment.userId ||
            !attachment.sessionHash
        ) {
            socket.close(1008, "Authentication required");
            return null;
        }

        const user = await getSessionUserByHash(
            this.env.syncspace_db,
            attachment.sessionHash
        );

        if (!user || user.id !== attachment.userId) {
            socket.close(1008, "Session expired or revoked");
            return null;
        }

        const role = await getBoardRole(
            this.env.syncspace_db,
            attachment.boardId,
            user.id
        );

        if (!canView(role)) {
            socket.close(1008, "Access revoked");
            return null;
        }

        const previous = socket.deserializeAttachment() as {
            role?: string
        } | null;

        if (previous?.role !== role) {
            socket.send(JSON.stringify({
                type: "permission-changed",
                role
            }));

            socket.close(4003, "Board permissions changed");
            return null;
        }

        return { user, role };
    }

private async handleMessage(
        sender: WebSocket,
        message: string | ArrayBuffer
    ): Promise<void> {
        if (sender.readyState !== 1) return;

        const authorization = await this.authorizeSocket(sender);

        if (!authorization) return;

if (typeof message !== "string") {
            return;
        }

        if (new TextEncoder().encode(message).length > 4194304) {
            sender.close(1009, "Message too large");
            return;
        }

        try {
            const data = JSON.parse(message);

            const allowedTypes = [
                "shape-patch",
                "cursor-move",
                "patch-status-request",
                "ping"
            ];

            if (!allowedTypes.includes(data?.type)) {
                sender.send(JSON.stringify({
                    type: "error",
                    message: "Unsupported message type"
                }));

                return;
            }

            if (data.type === "patch-status-request") {
                const attachment = sender.deserializeAttachment() as {
                    boardId?: string;
                };

                const boardId = attachment?.boardId;
                const patchIds = data.patchIds;
                const requestId = data.requestId;

                const uuidPattern =
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

                if (
                    !boardId ||
                    typeof requestId !== "string" ||
                    !uuidPattern.test(requestId) ||
                    !Array.isArray(patchIds) ||
                    patchIds.length === 0 ||
                    patchIds.length > 98 ||
                    !patchIds.every(
                        (id: unknown) =>
                            typeof id === "string" &&
                            uuidPattern.test(id)
                    )
                ) {
                    throw new Error("Invalid patch status request");
                }

                const ids = [...new Set<string>(patchIds)];
                const placeholders = ids.map(() => "?").join(",");

                const result = await this.env.syncspace_db.prepare(`
                    SELECT patch_id
                    FROM processed_patches
                    WHERE board_id = ?
                    AND user_id = ?
                    AND patch_id IN (${placeholders})
                `).bind(
                    boardId,
                    authorization.user.id,
                    ...ids
                ).all<{ patch_id: string }>();

                if (sender.readyState === 1) {
                    sender.send(JSON.stringify({
                        type: "patch-status-response",
                        requestId,
                        processed: result.results.map(
                            row => row.patch_id
                        )
                    }));
                }

                return;
            }

            if (data.type === "shape-patch") {
                console.log("[SYNC] Received:", data.type);
            }

            if (data?.type === "cursor-move") {
                const participant = sender.deserializeAttachment() as {
                    participantId?: string;
                    name?: string;
                    color?: string;
                } | null;

                if (!participant?.participantId) return;

                if (
                    typeof data.x !== "number" ||
                    typeof data.y !== "number" ||
                    !Number.isFinite(data.x) ||
                    !Number.isFinite(data.y) ||
                    Math.abs(data.x) > 10000000 ||
                    Math.abs(data.y) > 10000000
                ) return;

                const now = Date.now();
                const last = this.cursorTimes.get(sender) ?? 0;

                if (now - last < 33) return;

                this.cursorTimes.set(sender, now);

                const cursor = JSON.stringify({
                    type: "cursor-move",
                    participantId: participant.participantId,
                    name: participant.name,
                    color: participant.color,
                    x: data.x,
                    y: data.y
                });

                for (const socket of this.state.getWebSockets()) {
                    if (socket !== sender && socket.readyState === 1 && await this.authorizeSocket(socket)) {
                        try {
                            socket.send(cursor);
                        } catch (error) {
                            console.error("[CURSOR ERROR]", error);
                        }
                    }
                }

                return;
            }

            if (data?.type === "shape-patch") {

                if (!canEdit(authorization.role)) {
                    sender.send(JSON.stringify({
                        type: "error",
                        code: "PERMISSION_DENIED",
                        message: "You do not have permission to edit this board."
                    }));

                    return;
                }
                const attachment = sender.deserializeAttachment() as {
                    boardId: string
                } | null;

                if (!attachment?.boardId) {
                    throw new Error("Missing board ID");
                }

                if (
                    !Array.isArray(data.upserts) ||
                    !Array.isArray(data.deleted) ||
                    !data.upserts.every((s: any) =>
                        s && typeof s.id === "string"
                    ) ||
                    !data.deleted.every((id: unknown) =>
                        typeof id === "string"
                    )
                ) {
                    throw new Error("Invalid shape patch");
                }

                const MAX_SHAPE_BYTES = 1500000;
                const MAX_COORDINATE = 10000000;
                const MAX_TEXT_LENGTH = 100000;

                for (const shape of data.upserts) {
                    if (
                        !shape ||
                        typeof shape !== "object" ||
                        Array.isArray(shape) ||
                        typeof shape.type !== "string" ||
                        !shape.type.trim() ||
                        shape.type.length > 64
                    ) {
                        throw new Error("Invalid shape");
                    }

                    for (const key of [
                        "x", "y", "width", "height",
                        "size", "opacity"
                    ]) {
                        if (
                            typeof shape[key] !== "number" ||
                            !Number.isFinite(shape[key]) ||
                            Math.abs(shape[key]) > MAX_COORDINATE
                        ) {
                            throw new Error("Invalid numeric property");
                        }
                    }

                    if (shape.opacity < 0 || shape.opacity > 1) {
                        throw new Error("Invalid opacity");
                    }

                    if (
                        !Array.isArray(shape.points) ||
                        !shape.points.every((p: unknown) =>
                            typeof p === "number" &&
                            Number.isFinite(p) &&
                            Math.abs(p) <= MAX_COORDINATE
                        ) ||
                        !Array.isArray(shape.particles)
                    ) {
                        throw new Error("Invalid drawing data");
                    }

                    if (
                        shape.text !== undefined &&
                        (
                            typeof shape.text !== "string" ||
                            shape.text.length > MAX_TEXT_LENGTH
                        )
                    ) {
                        throw new Error("Invalid text");
                    }

                    if (
                        shape.imageSrc !== undefined &&
                        typeof shape.imageSrc !== "string"
                    ) {
                        throw new Error("Invalid image source");
                    }

                    const bytes = new TextEncoder()
                        .encode(JSON.stringify(shape)).length;

                    if (bytes > MAX_SHAPE_BYTES) {
                        throw new Error("Shape too large");
                    }
                }

                const MAX_PATCH_OPERATIONS = 200;

                if (data.upserts.length + data.deleted.length > MAX_PATCH_OPERATIONS) {
                    throw new Error("Too many patch operations");
                }

                const ids: string[] = [
                    ...data.upserts.map((s: any) => s.id),
                    ...data.deleted
                ];

                if (ids.some(id => !id.trim() || id.length > 128)) {
                    throw new Error("Invalid shape ID");
                }

                if (new Set(ids).size !== ids.length) {
                    throw new Error("Duplicate shape IDs");
                }

                const boardId = attachment.boardId;

                const patchId = data.patchId;

                if (
                    typeof patchId !== "string" ||
                    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(patchId)
                ) {
                    throw new Error("Invalid patch ID");
                }

                const userId = authorization.user.id;

                const payload = JSON.stringify({
                    upserts: data.upserts,
                    deleted: data.deleted
                });

                const digest = await crypto.subtle.digest(
                    "SHA-256",
                    new TextEncoder().encode(payload)
                );

                const payloadHash = Array.from(new Uint8Array(digest))
                    .map(byte => byte.toString(16).padStart(2, "0"))
                    .join("");

                const existing = await this.env.syncspace_db.prepare(`
                    SELECT user_id, payload_hash
                    FROM processed_patches
                    WHERE board_id = ? AND patch_id = ?
                `).bind(boardId, patchId).first<{
                    user_id: string;
                    payload_hash: string;
                }>();

                if (existing) {
                    if (
                        existing.user_id !== userId ||
                        existing.payload_hash !== payloadHash
                    ) {
                        throw new Error("Patch ID conflict");
                    }

                    sender.send(JSON.stringify({
                        type: "shape-ack",
                        patchId
                    }));

                    console.log("[SYNC] Duplicate patch ignored:", patchId);
                    return;
                }
                const db = this.env.syncspace_db;
                const now = new Date().toISOString();
                const statements: D1PreparedStatement[] = [];

                for (const id of data.deleted) {
                    statements.push(
                        db.prepare(`
                            DELETE FROM board_shapes
                            WHERE board_id = ? AND shape_id = ?
                        `).bind(boardId, id)
                    );
                }

                for (const shape of data.upserts) {
                    statements.push(
                        db.prepare(`
                            INSERT INTO board_shapes
                            (board_id, shape_id, content, updated_at)
                            VALUES (?, ?, ?, ?)
                            ON CONFLICT(board_id, shape_id)
                            DO UPDATE SET
                                content = excluded.content,
                                updated_at = excluded.updated_at
                        `).bind(
                            boardId,
                            shape.id,
                            JSON.stringify(shape),
                            now
                        )
                    );
                }

                statements.push(
                    db.prepare(`
                        INSERT INTO board_sync_state
                        (board_id, revision)
                        VALUES (?, 1)
                        ON CONFLICT(board_id)
                        DO UPDATE SET revision = revision + 1
                    `).bind(boardId)
                );

                statements.push(
                    db.prepare(`
                        UPDATE boards
                        SET updated_at = ?
                        WHERE id = ?
                    `).bind(now, boardId)
                );

                console.log("[D1] Saving:", boardId, statements.length); statements.unshift(
                    db.prepare(`
                        INSERT INTO processed_patches
                        (board_id, patch_id, user_id, payload_hash, created_at)
                        VALUES (?, ?, ?, ?, ?)
                    `).bind(
                        boardId,
                        patchId,
                        userId,
                        payloadHash,
                        now
                    )
                );

                await db.batch(statements); console.log("[D1] Saved successfully");

                sender.send(JSON.stringify({
                    type: "shape-ack",
                    patchId: data.patchId ?? null
                }));
            }

            if (data?.type === "ping") {
                sender.send(JSON.stringify({
                    type: "pong"
                }));
                return;
            }
        } catch (error) { console.error("[SYNC ERROR]", error);
            sender.send(JSON.stringify({
                type: "error",
                code: "SYNC_FAILED", message: "Unable to process message"
            }));

            return;
        }

        for (const socket of this.state.getWebSockets()) {
            if (socket !== sender && socket.readyState === 1 && await this.authorizeSocket(socket)) {
                try {
                    socket.send(message);
                } catch (error) { console.error("[SYNC ERROR]", error);
                    socket.close(1011, "Connection error");
                }
            }
        }
    }

    async webSocketClose(
        socket: WebSocket,
        code: number,
        reason: string
    ): Promise<void> {
        await this.broadcastPresence(socket);
        if (code !== 1006 && code !== 1005 && code !== 1015) socket.close(code, reason);
    }

    async webSocketError(socket: WebSocket): Promise<void> {
        await this.broadcastPresence(socket);
        socket.close(1011, "Connection error");
    }
}


























