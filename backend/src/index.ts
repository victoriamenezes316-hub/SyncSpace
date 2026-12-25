import { listMembers, updateMember, removeMember } from "./MemberRoutes";
import { createInvite, acceptInvite } from "./InviteRoutes";
import { getSessionUser } from './AuthRoutes';
import { unauthorized, forbidden, boardNotFound, getBoardRole, canView, canEdit, canManage } from './Permissions';
import { register, login, me, logout } from './AuthRoutes';
export { BoardRoom } from "./BoardRoom";

interface RateLimiter {
    limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface Env {
    RESEND_API_KEY?: string;
    APP_URL?: string;
    RESEND_FROM?: string;
    LOGIN_LIMITER: RateLimiter;
    REGISTER_LIMITER: RateLimiter;
    INVITE_LIMITER: RateLimiter;
    API_LIMITER: RateLimiter;
    syncspace_db: D1Database;
    BOARD_ROOM: DurableObjectNamespace;
}

interface BoardRow {
    id: string;
    name: string;
    content: string;
    created_at: string;
    updated_at: string;
}

function formatBoard(row: BoardRow) {
    return {
        id: row.id,
        name: row.name,
        content: JSON.parse(row.content),
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

const api = {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const path = url.pathname;
        const method = request.method;
        const db = env.syncspace_db;

        const membersMatch = path.match(
            /^\/api\/boards\/([^/]+)\/members$/
        );

        if (membersMatch && method === "GET") {
            return await listMembers(
                request, db, membersMatch[1]
            );
        }

        const memberMatch = path.match(
            /^\/api\/boards\/([^/]+)\/members\/([^/]+)$/
        );

        if (memberMatch && method === "PUT") {
            return await updateMember(
                request,
                db,
                memberMatch[1],
                memberMatch[2]
            );
        }

        if (memberMatch && method === "DELETE") {
            return await removeMember(
                request,
                db,
                memberMatch[1],
                memberMatch[2]
            );
        }


        if (
            path === "/api/invites/accept" &&
            method === "POST"
        ) {
            return await acceptInvite(request, db);
        }

        const inviteMatch = path.match(
            /^\/api\/boards\/([^/]+)\/invites$/
        );

        if (inviteMatch && method === "POST") {
            return await createInvite(
                request,
                db,
                inviteMatch[1],
                {
                    apiKey: env.RESEND_API_KEY,
                    appUrl: env.APP_URL,
                    from: env.RESEND_FROM
                }
            );
        }


        const isBoardRoute =
            path === "/api/boards" ||
            path.startsWith("/api/boards/");

        const user = isBoardRoute
            ? await getSessionUser(request, db)
            : null;

        if (isBoardRoute && !user) {
            return unauthorized();
        }

        if (path === "/api/auth/me" && method === "GET") {
            return await me(request, db);
        }

        if (path === "/api/auth/logout" && method === "POST") {
            return await logout(request, db);
        }

        if (path === "/api/auth/login" && method === "POST") {
            try {
                return await login(request, db);
            } catch (error) {
                console.error("[LOGIN ERROR]", error);

                return Response.json({
                    error: "Login failed"
                }, { status: 500 });
            }
        }

        if (path === "/api/auth/register" && method === "POST") {
            try {
                return await register(request, db);
            } catch (error) {
                console.error("[REGISTER ERROR]", error);

                return Response.json({
                    error: "Registration failed"
                }, { status: 500 });
            }
        }

        try {const wsMatch = path.match(/^\/api\/boards\/([^/]+)\/ws$/);

if (wsMatch && method === "GET") {
    const boardId = wsMatch[1];

    if (!user) return unauthorized();

    const role = await getBoardRole(db, boardId, user.id);

    if (!canView(role)) {
        return boardNotFound();
    }

    const board = await db.prepare(
        "SELECT id FROM boards WHERE id = ?"
    ).bind(boardId).first();

    if (!board) {
        return Response.json(
            { error: "Board not found" },
            { status: 404 }
        );
    }

    const roomId = env.BOARD_ROOM.idFromName(boardId);
    const room = env.BOARD_ROOM.get(roomId);

    return room.fetch(request);
}
            if (path === "/api/health" && method === "GET") {
                await db.prepare("SELECT 1").first();

                return Response.json({
                    status: "online",
                    service: "SyncSpace API",
                    version: "24.3",
                    database: "connected",
                    timestamp: new Date().toISOString()
                });
            }

            if (path === "/api/boards") {
                if (method === "GET") {
                    if (!user) return unauthorized();

                    const result = await db.prepare(`
                        SELECT b.*, m.role
                        FROM boards b
                        INNER JOIN board_members m
                            ON m.board_id = b.id
                        WHERE m.user_id = ?
                        ORDER BY b.updated_at DESC
                    `).bind(user.id).all<BoardRow & {
                        role: "owner" | "editor" | "viewer"
                    }>();

                    return Response.json(
                        result.results.map(row => ({ ...formatBoard(row), role: row.role }))
                    );
                }

                if (method === "POST") {
                    if (!user) return unauthorized();
                    const body = await request.json()
                        .catch(() => null) as {
                            name?: unknown;
                            content?: unknown;
                        } | null;

                    if (
                        typeof body?.name !== "string" ||
                        !body.name.trim() ||
                        body.name.length > 200
                    ) {
                        return Response.json(
                            { error: "Invalid board name" },
                            { status: 400 }
                        );
                    }

                    const now = new Date().toISOString();

                    if (new TextEncoder().encode(JSON.stringify(body.content ?? {})).byteLength > 1500000) {
                        return Response.json(
                            { error: "Board content too large" },
                            { status: 413 }
                        );
                    }

                    if (!validBoardContent(body.content)) {
                        return Response.json(
                            { error: "Invalid board content" },
                            { status: 400 }
                        );
                    }

                    const board: BoardRow = {
                        id: crypto.randomUUID(),
                        name: body.name.trim(),
                        content: JSON.stringify(body.content ?? {}),
                        created_at: now,
                        updated_at: now
                    };

                    await db.batch([
                        db.prepare(`
                            INSERT INTO boards
                            (id, name, content, created_at, updated_at)
                            VALUES (?, ?, ?, ?, ?)
                        `).bind(
                            board.id,
                            board.name,
                            board.content,
                            board.created_at,
                            board.updated_at
                        ),
                        db.prepare(`
                            INSERT INTO board_members
                            (board_id, user_id, role, created_at)
                            VALUES (?, ?, 'owner', ?)
                        `).bind(
                            board.id,
                            user.id,
                            now
                        )
                    ]);

                    return Response.json(
                        { ...formatBoard(board), role: "owner" },
                        { status: 201 }
                    );
                }

                return Response.json(
                    { error: "Method not allowed" },
                    { status: 405 }
                );
            }

            const match = path.match(/^\/api\/boards\/([^/]+)$/);

            if (match) {
                const id = match[1];

                if (!user) return unauthorized();

                const role = await getBoardRole(db, id, user.id);

                if (!canView(role)) return boardNotFound();

                if (method === "PUT" && !canEdit(role)) {
                    return forbidden();
                }

                if (method === "DELETE" && !canManage(role)) {
                    return forbidden();
                }

                const board = await db.prepare(
                    "SELECT * FROM boards WHERE id = ?"
                ).bind(id).first<BoardRow>();

                if (!board) {
                    return Response.json(
                        { error: "Board not found" },
                        { status: 404 }
                    );
                }

                if (method === "GET") {
                    const result = formatBoard(board);

                    const sync = await db.batch<{ content?: string; revision?: number }>([
                        db.prepare(`
                            SELECT revision
                            FROM board_sync_state
                            WHERE board_id = ?
                        `).bind(id),

                        db.prepare(`
                            SELECT content
                            FROM board_shapes
                            WHERE board_id = ?
                            ORDER BY rowid
                        `).bind(id)
                    ]);

                    if (sync[0].results.length > 0) {
                        result.content = {
                            ...result.content,
                            shapes: sync[1].results.map(row =>
                                JSON.parse(String(row.content))
                            )
                        };
                    }

                    return Response.json({ ...result, role });
                }

                if (method === "PUT") {
                    const body = await request.json()
                        .catch(() => null) as {
                            name?: unknown;
                            content?: unknown;
                        } | null;

                    if (!body || typeof body !== "object" || Array.isArray(body)) {
                        return Response.json(
                            { error: "Invalid request" },
                            { status: 400 }
                        );
                    }

                    if (
                        body.name !== undefined &&
                        (
                            typeof body.name !== "string" ||
                            !body.name.trim() ||
                            body.name.length > 200
                        )
                    ) {
                        return Response.json(
                            { error: "Invalid board name" },
                            { status: 400 }
                        );
                    }

                    const name = typeof body.name === "string"
                        ? body.name.trim()
                        : board.name;

                    if (
                        body.content !== undefined &&
                        !validBoardContent(body.content)
                    ) {
                        return Response.json(
                            { error: "Invalid board content" },
                            { status: 400 }
                        );
                    }

                    const content = body.content !== undefined
                        ? JSON.stringify(body.content)
                        : board.content;

                    if (new TextEncoder().encode(content).byteLength > 1500000) {
                        return Response.json(
                            { error: "Board content too large" },
                            { status: 413 }
                        );
                    }

                    const updatedAt = new Date().toISOString();

                    await db.prepare(`
                        UPDATE boards
                        SET name = ?, content = ?, updated_at = ?
                        WHERE id = ?
                    `).bind(
                        name,
                        content,
                        updatedAt,
                        id
                    ).run();

                    return Response.json(formatBoard({
                        ...board,
                        name,
                        content,
                        updated_at: updatedAt
                    }));
                }

                if (method === "DELETE") {
                    await db.prepare(
                        "DELETE FROM boards WHERE id = ?"
                    ).bind(id).run();

                    return new Response(null, { status: 204 });
                }

                return Response.json(
                    { error: "Method not allowed" },
                    { status: 405 }
                );
            }

            return Response.json(
                { error: "Route not found" },
                { status: 404 }
            );

        } catch (error) {
            console.error(error);

            return Response.json(
                { error: "Internal server error" },
                { status: 500 }
            );
        }
    }
};


function validBoardContent(value: unknown): boolean {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }

    const b = value as Record<string, any>;

    if (
        b.format !== "syncspace" ||
        b.version !== 1 ||
        typeof b.name !== "string" ||
        !Array.isArray(b.shapes) ||
        b.shapes.length > 10000 ||
        !Number.isFinite(b.zoom) ||
        b.zoom <= 0 ||
        !Number.isFinite(b.offset?.x) ||
        !Number.isFinite(b.offset?.y)
    ) return false;

    const ids = new Set<string>();

    for (const shape of b.shapes) {
        if (
            !shape ||
            typeof shape !== "object" ||
            typeof shape.id !== "string" ||
            !shape.id.trim() ||
            shape.id.length > 128 ||
            ids.has(shape.id) ||
            typeof shape.type !== "string" ||
            !shape.type.trim() ||
            shape.type.length > 64 ||
            typeof shape.color !== "string"
        ) return false;

        for (const key of ["x", "y", "width", "height", "size", "opacity"]) {
            if (
                !Number.isFinite(shape[key]) ||
                Math.abs(shape[key]) > 10000000
            ) return false;
        }

        if (shape.opacity < 0 || shape.opacity > 1) return false;

        if (
            !Array.isArray(shape.points) ||
            !shape.points.every((p: unknown) =>
                typeof p === "number" &&
                Number.isFinite(p) &&
                Math.abs(p) <= 10000000
            ) ||
            !Array.isArray(shape.particles)
        ) return false;

        if (
            shape.text !== undefined &&
            (typeof shape.text !== "string" ||
             shape.text.length > 100000)
        ) return false;

        if (
            shape.type === "image" &&
            (typeof shape.imageSrc !== "string" ||
             !shape.imageSrc.startsWith("data:image/"))
        ) return false;

        ids.add(shape.id);
    }

    return true;
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const origin = request.headers.get("Origin");

        const requestUrl = new URL(request.url);

        const isLocal =
            requestUrl.hostname === "127.0.0.1" ||
            requestUrl.hostname === "localhost";

        const allowedOrigins = [requestUrl.origin];

        if (isLocal) {
            allowedOrigins.push(
                "http://127.0.0.1:3000",
                "http://localhost:3000"
            );
        }

        const headers = new Headers({
            "Vary": "Origin",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Credentials": "true"
        });

        if (origin && allowedOrigins.includes(origin)) {
            headers.set("Access-Control-Allow-Origin", origin);
        }

        if (origin && !allowedOrigins.includes(origin)) {
            return Response.json(
                { error: "Origin not allowed" },
                { status: 403 }
            );
        }

        if (request.method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers
            });
        }

        const path = new URL(request.url).pathname;
        const ip = request.headers.get("CF-Connecting-IP") || "local";

        let limiter = env.API_LIMITER;

        if (request.method === "POST") {
            if (path === "/api/auth/login") {
                limiter = env.LOGIN_LIMITER;
            } else if (path === "/api/auth/register") {
                limiter = env.REGISTER_LIMITER;
            } else if (/^\/api\/boards\/[^/]+\/invites$/.test(path)) {
                limiter = env.INVITE_LIMITER;
            }
        }

        const allowed = await limiter.limit({ key: ip });

        if (!allowed.success) {
            headers.set("Retry-After", "60");
            headers.set("Cache-Control", "no-store");

            return Response.json(
                { error: "Too many requests. Please try again later." },
                { status: 429, headers }
            );
        }

        const isSmallRequest =
            path.startsWith("/api/auth/") ||
            /^\/api\/boards\/[^/]+\/invites(?:\/|$)/.test(path);

        const MAX_REQUEST_BYTES = isSmallRequest
            ? 16 * 1024
            : 4 * 1024 * 1024;

        const isMutation = ["POST", "PUT", "PATCH", "DELETE"]
            .includes(request.method);

        if (isMutation) {
            if (!isLocal && (!origin || !allowedOrigins.includes(origin))) {
                return Response.json(
                    { error: "Trusted origin required" },
                    { status: 403, headers }
                );
            }
            const fetchSite = request.headers.get("Sec-Fetch-Site");

            if (fetchSite === "cross-site") {
                return Response.json(
                    { error: "Cross-site request blocked" },
                    { status: 403, headers }
                );
            }

            const length = Number(
                request.headers.get("Content-Length") || "0"
            );

            if (length > MAX_REQUEST_BYTES) {
                return Response.json(
                    { error: "Request too large" },
                    { status: 413, headers }
                );
            }

            if (request.body !== null) {
                const contentType = (
                    request.headers.get("Content-Type") || ""
                ).split(";")[0].trim().toLowerCase();

                if (contentType !== "application/json") {
                    return Response.json(
                        { error: "JSON content required" },
                        { status: 415, headers }
                    );
                }

                const reader = request.clone().body!.getReader();
                let received = 0;

                try {
                    while (true) {
                        const { done, value } = await reader.read();

                        if (done) break;

                        received += value.byteLength;

                        if (received > MAX_REQUEST_BYTES) {
                            void reader.cancel();

                            return Response.json(
                                { error: "Request too large" },
                                { status: 413, headers }
                            );
                        }
                    }
                } finally {
                    reader.releaseLock();
                }
            }
        }
        const response = await api.fetch(request, env);

        if (response.status === 101) {
            return response;
        }

        const responseHeaders = new Headers(response.headers);

        headers.forEach((value, key) => {
            responseHeaders.set(key, value);
        });

        return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: responseHeaders
        });
    }
};




















