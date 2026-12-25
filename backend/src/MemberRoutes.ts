import { getSessionUser } from "./AuthRoutes";
import {
    getBoardRole,
    canView,
    canManage,
    unauthorized,
    forbidden,
    boardNotFound
} from "./Permissions";

export async function listMembers(
    request: Request,
    db: D1Database,
    boardId: string
): Promise<Response> {
    const user = await getSessionUser(request, db);

    if (!user) return unauthorized();

    const role = await getBoardRole(
        db, boardId, user.id
    );

    if (!canView(role)) return boardNotFound();

    const result = await db.prepare(`
        SELECT
            u.id,
            u.display_name AS name,
            m.role,
            m.created_at AS joinedAt
        FROM board_members m
        INNER JOIN users u ON u.id = m.user_id
        WHERE m.board_id = ?
        ORDER BY
            CASE m.role
                WHEN 'owner' THEN 0
                WHEN 'editor' THEN 1
                ELSE 2
            END,
            u.display_name
    `).bind(boardId).all();

    return Response.json(result.results, {
        headers: {
            "Cache-Control": "no-store"
        }
    });
}

export async function updateMember(
    request: Request,
    db: D1Database,
    boardId: string,
    memberId: string
): Promise<Response> {
    const user = await getSessionUser(request, db);

    if (!user) return unauthorized();

    const role = await getBoardRole(db, boardId, user.id);

    if (!role) return boardNotFound();
    if (!canManage(role)) return forbidden();

    const body = await request.json()
        .catch(() => null) as {
            role?: unknown;
        } | null;

    if (
        body?.role !== "editor" &&
        body?.role !== "viewer"
    ) {
        return Response.json(
            { error: "Invalid member role" },
            { status: 400 }
        );
    }

    const target = await getBoardRole(
        db, boardId, memberId
    );

    if (!target) {
        return Response.json(
            { error: "Member not found" },
            { status: 404 }
        );
    }

    if (target === "owner") {
        return forbidden();
    }

    const result = await db.prepare(`
        UPDATE board_members
        SET role = ?
        WHERE board_id = ?
        AND user_id = ?
        AND role != 'owner'
        AND EXISTS (
            SELECT 1 FROM board_members
            WHERE board_id = ?
            AND user_id = ?
            AND role = 'owner'
        )
    `).bind(
        body.role,
        boardId,
        memberId,
        boardId,
        user.id
    ).run();

    if (result.meta.changes !== 1) {
        return Response.json(
            { error: "Member update failed" },
            { status: 409 }
        );
    }

    return Response.json({
        success: true,
        userId: memberId,
        role: body.role
    });
}

export async function removeMember(
    request: Request,
    db: D1Database,
    boardId: string,
    memberId: string
): Promise<Response> {
    const user = await getSessionUser(request, db);

    if (!user) return unauthorized();

    const role = await getBoardRole(db, boardId, user.id);

    if (!role) return boardNotFound();
    if (!canManage(role)) return forbidden();

    const target = await getBoardRole(
        db, boardId, memberId
    );

    if (!target) {
        return Response.json(
            { error: "Member not found" },
            { status: 404 }
        );
    }

    if (target === "owner") {
        return forbidden();
    }

    const results = await db.batch([
        db.prepare(`
            DELETE FROM board_invites
            WHERE board_id = ?
            AND accepted_at IS NULL
            AND email = (
                SELECT email FROM users WHERE id = ?
            )
            AND EXISTS (
                SELECT 1 FROM board_members
                WHERE board_id = ?
                AND user_id = ?
                AND role = 'owner'
            )
            AND EXISTS (
                SELECT 1 FROM board_members
                WHERE board_id = ?
                AND user_id = ?
                AND role != 'owner'
            )
        `).bind(
            boardId,
            memberId,
            boardId,
            user.id,
            boardId,
            memberId
        ),

        db.prepare(`
            DELETE FROM board_members
            WHERE board_id = ?
            AND user_id = ?
            AND role != 'owner'
            AND EXISTS (
                SELECT 1 FROM board_members
                WHERE board_id = ?
                AND user_id = ?
                AND role = 'owner'
            )
        `).bind(
            boardId,
            memberId,
            boardId,
            user.id
        )
    ]);

    const result = results[1];

    if (result.meta.changes !== 1) {
        return Response.json(
            { error: "Member removal failed" },
            { status: 409 }
        );
    }

    return Response.json({ success: true });
}

