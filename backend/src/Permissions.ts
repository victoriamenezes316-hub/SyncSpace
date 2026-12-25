export type BoardRole = "owner" | "editor" | "viewer";

export async function getBoardRole(
    db: D1Database,
    boardId: string,
    userId: string
): Promise<BoardRole | null> {
    const member = await db.prepare(`
        SELECT role
        FROM board_members
        WHERE board_id = ?
        AND user_id = ?
    `)
        .bind(boardId, userId)
        .first<{ role: BoardRole }>();

    return member?.role ?? null;
}

export function canView(role: BoardRole | null): boolean {
    return role === "owner"
        || role === "editor"
        || role === "viewer";
}

export function canEdit(role: BoardRole | null): boolean {
    return role === "owner"
        || role === "editor";
}

export function canManage(role: BoardRole | null): boolean {
    return role === "owner";
}

export function unauthorized(): Response {
    return Response.json(
        { error: "Authentication required" },
        { status: 401 }
    );
}

export function forbidden(): Response {
    return Response.json(
        { error: "Permission denied" },
        { status: 403 }
    );
}

export function boardNotFound(): Response {
    return Response.json(
        { error: "Board not found" },
        { status: 404 }
    );
}
