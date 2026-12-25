import { sendInvitationEmail } from "./EmailService";
import { generateToken, hashToken } from "./Auth";
import { getSessionUser } from "./AuthRoutes";
import {
    getBoardRole,
    canManage,
    unauthorized,
    forbidden,
    boardNotFound
} from "./Permissions";

export async function createInvite(
    request: Request,
    db: D1Database,
    boardId: string, emailConfig?: { apiKey?: string; appUrl?: string; from?: string }
): Promise<Response> {
    const user = await getSessionUser(request, db);

    if (!user) return unauthorized();

    const role = await getBoardRole(
        db, boardId, user.id
    );

    if (!role) return boardNotFound();
    if (!canManage(role)) return forbidden();

    const body = await request.json()
        .catch(() => null) as {
            email?: unknown;
            role?: unknown;
        } | null;

    if (
        !body ||
        typeof body.email !== "string" ||
        (body.role !== "editor" && body.role !== "viewer")
    ) {
        return Response.json(
            { error: "Invalid invitation data" },
            { status: 400 }
        );
    }

    const email = body.email.trim().toLowerCase();

    if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        return Response.json(
            { error: "Invalid email address" },
            { status: 400 }
        );
    }

    const existing = await db.prepare(`
        SELECT m.role
        FROM board_members m
        INNER JOIN users u ON u.id = m.user_id
        WHERE m.board_id = ? AND u.email = ?
    `).bind(boardId, email).first();

    if (existing) {
        return Response.json(
            { error: "User already has access" },
            { status: 409 }
        );
    }

    const id = crypto.randomUUID();
    const token = generateToken();
    const tokenHash = await hashToken(token);

    const now = new Date();
    const expiresAt = new Date(
        now.getTime() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    await db.prepare(`
        INSERT INTO board_invites (
            id, board_id, email, role,
            token_hash, invited_by,
            created_at, expires_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
        id,
        boardId,
        email,
        body.role,
        tokenHash,
        user.id,
        now.toISOString(),
        expiresAt
    ).run();

    let emailStatus: "sent" | "failed" | "not_configured" = "not_configured";

    if (emailConfig?.apiKey && emailConfig.appUrl) {
        try {
            const url = new URL("/", emailConfig.appUrl);
            url.hash = `invite=${encodeURIComponent(token)}`;

            await sendInvitationEmail(
                emailConfig.apiKey,
                {
                    email,
                    invitationUrl: url.href
                },
                emailConfig.from
            );

            emailStatus = "sent";
        } catch {
            emailStatus = "failed";
            console.warn("Invitation email request failed");
        }
    }

    return Response.json({
        id,
        boardId,
        email,
        role: body.role,
        token,
        expiresAt,
        emailStatus
    }, {
        status: 201,
        headers: {
            "Cache-Control": "no-store"
        }
    });
}

export async function acceptInvite(
    request: Request,
    db: D1Database
): Promise<Response> {
    const user = await getSessionUser(request, db);

    if (!user) return unauthorized();

    const body = await request.json()
        .catch(() => null) as {
            token?: unknown;
        } | null;

    if (
        typeof body?.token !== "string" ||
        !/^[a-f0-9]{64}$/.test(body.token)
    ) {
        return Response.json(
            { error: "Invalid invitation" },
            { status: 400 }
        );
    }

    const tokenHash = await hashToken(body.token);
    const now = new Date().toISOString();

    const invite = await db.prepare(`
        SELECT id, board_id, email, role
        FROM board_invites
        WHERE token_hash = ?
        AND accepted_at IS NULL
        AND expires_at > ?
    `).bind(tokenHash, now).first<{
        id: string;
        board_id: string;
        email: string;
        role: "editor" | "viewer";
    }>();

    if (!invite) {
        return Response.json(
            { error: "Invitation invalid or expired" },
            { status: 404 }
        );
    }

    if (
        invite.email.toLowerCase() !==
        user.email.toLowerCase()
    ) {
        return forbidden();
    }

    const result = await db.batch([
        db.prepare(`
            INSERT INTO board_members (
                board_id, user_id, role, created_at
            )
            SELECT board_id, ?, role, ?
            FROM board_invites
            WHERE id = ?
            AND accepted_at IS NULL
            AND expires_at > ?
            AND email = ?
            ON CONFLICT(board_id, user_id) DO NOTHING
        `).bind(
            user.id,
            now,
            invite.id,
            now,
            user.email
        ),

        db.prepare(`
            UPDATE board_invites
            SET accepted_at = ?
            WHERE id = ?
            AND accepted_at IS NULL
            AND expires_at > ?
            AND email = ?
            AND EXISTS (
                SELECT 1
                FROM board_members
                WHERE board_id = board_invites.board_id
                AND user_id = ?
            )
        `).bind(
            now,
            invite.id,
            now,
            user.email,
            user.id
        )
    ]);

    if (result[1].meta.changes !== 1) {
        return Response.json(
            { error: "Invitation no longer available" },
            { status: 409 }
        );
    }

    const role = await getBoardRole(
        db, invite.board_id, user.id
    );

    return Response.json({
        success: true,
        boardId: invite.board_id,
        role
    }, {
        headers: {
            "Cache-Control": "no-store"
        }
    });
}

