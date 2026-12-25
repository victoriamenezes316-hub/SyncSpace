import { hashPassword, verifyPassword, generateToken, hashToken } from "./Auth";

export async function register(
    request: Request,
    db: D1Database
): Promise<Response> {

    const body = await request.json().catch(() => null) as {
        email?: unknown;
        name?: unknown;
        password?: unknown;
    } | null;

    if (
        !body ||
        typeof body.email !== "string" ||
        typeof body.name !== "string" ||
        typeof body.password !== "string"
    ) {
        return Response.json({
            error: "Invalid registration data"
        }, { status: 400 });
    }

    const email = body.email.trim().toLowerCase();
    const name = body.name.trim();
    const password = body.password;

    if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        return Response.json({
            error: "Invalid email address"
        }, { status: 400 });
    }

    if (name.length < 2 || name.length > 80) {
        return Response.json({
            error: "Name must contain 2 to 80 characters"
        }, { status: 400 });
    }

    if (password.length < 12 || password.length > 128) {
        return Response.json({
            error: "Password must contain 12 to 128 characters"
        }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    const result = await db.prepare(`
        INSERT INTO users
        (id, email, display_name, password_hash, created_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(email) DO NOTHING
    `).bind(
        id,
        email,
        name,
        passwordHash,
        createdAt
    ).run();

    if (result.meta.changes !== 1) {
        return Response.json({
            error: "Unable to register with these details"
        }, { status: 409 });
    }

    return Response.json({
        id,
        email,
        name,
        createdAt
    }, { status: 201 });
}


interface UserRow {
    id: string;
    email: string;
    display_name: string;
    password_hash: string;
}

export async function login(
    request: Request,
    db: D1Database
): Promise<Response> {

    const body = await request.json().catch(() => null) as {
        email?: unknown;
        password?: unknown;
    } | null;

    if (
        !body ||
        typeof body.email !== "string" ||
        typeof body.password !== "string" ||
        body.email.length > 254 ||
        body.password.length > 128
    ) {
        return Response.json({
            error: "Invalid login data"
        }, { status: 400 });
    }

    const email = body.email.trim().toLowerCase();

    const user = await db.prepare(`
        SELECT id, email, display_name, password_hash
        FROM users
        WHERE email = ?
    `).bind(email).first<UserRow>();

    const dummyHash =
        "pbkdf2-sha256$100000$" +
        "0".repeat(32) + "$" +
        "0".repeat(64);

    const valid = await verifyPassword(
        body.password,
        user?.password_hash ?? dummyHash
    );

    if (!user || !valid) {
        return Response.json({
            error: "Invalid email or password"
        }, { status: 401 });
    }

    const token = generateToken();
    const tokenHash = await hashToken(token);

    const now = new Date();
    const duration = 7 * 24 * 60 * 60;
    const expires = new Date(
        now.getTime() + duration * 1000
    );

    await db.prepare(`
        INSERT INTO sessions
        (token_hash, user_id, created_at, expires_at)
        VALUES (?, ?, ?, ?)
    `).bind(
        tokenHash,
        user.id,
        now.toISOString(),
        expires.toISOString()
    ).run();

    const secure = new URL(request.url).protocol === "https:"
        ? "; Secure"
        : "";

    const cookie =
        `syncspace_session=${token}` +
        `; HttpOnly; SameSite=Lax; Path=/` +
        `; Max-Age=${duration}${secure}`;

    return Response.json({
        id: user.id,
        email: user.email,
        name: user.display_name,
        expiresAt: expires.toISOString()
    }, {
        status: 200,
        headers: {
            "Set-Cookie": cookie,
            "Cache-Control": "no-store"
        }
    });
}

export function readSessionToken(
    request: Request
): string | null {

    const cookies = request.headers.get("Cookie") ?? "";

    const match = cookies.match(
        /(?:^|;\s*)syncspace_session=([a-f0-9]{64})(?:;|$)/
    );

    return match?.[1] ?? null;
}

export async function getSessionUser(
    request: Request,
    db: D1Database
) {
    const token = readSessionToken(request);

    if (!token) return null;

    const tokenHash = await hashToken(token);

    return await db.prepare(`
        SELECT
            u.id,
            u.email,
            u.display_name AS name,
            s.expires_at AS expiresAt
        FROM sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
        AND s.expires_at > ?
    `).bind(
        tokenHash,
        new Date().toISOString()
    ).first<{
        id: string;
        email: string;
        name: string;
        expiresAt: string;
    }>();
}

export async function me(
    request: Request,
    db: D1Database
): Promise<Response> {

    const user = await getSessionUser(request, db);

    if (!user) {
        return Response.json({
            error: "Not authenticated"
        }, {
            status: 401,
            headers: {
                "Cache-Control": "no-store"
            }
        });
    }

    return Response.json(user, {
        headers: {
            "Cache-Control": "no-store"
        }
    });
}

export async function logout(
    request: Request,
    db: D1Database
): Promise<Response> {

    const token = readSessionToken(request);

    if (token) {
        const tokenHash = await hashToken(token);

        await db.prepare(`
            DELETE FROM sessions
            WHERE token_hash = ?
        `).bind(tokenHash).run();
    }

    const secure = new URL(request.url).protocol === "https:"
        ? "; Secure"
        : "";

    return Response.json({
        success: true
    }, {
        headers: {
            "Set-Cookie":
                "syncspace_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" +
                secure,
            "Cache-Control": "no-store"
        }
    });
}


export async function getSessionUserByHash(
    db: D1Database,
    tokenHash: string
) {
    if (!/^[a-f0-9]{64}$/.test(tokenHash)) {
        return null;
    }

    return await db.prepare(`
        SELECT
            u.id,
            u.email,
            u.display_name AS name,
            s.expires_at AS expiresAt
        FROM sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
        AND s.expires_at > ?
    `)
        .bind(tokenHash, new Date().toISOString())
        .first<{
            id: string;
            email: string;
            name: string;
            expiresAt: string;
        }>();
}

