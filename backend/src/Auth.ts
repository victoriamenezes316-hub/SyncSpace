const encoder = new TextEncoder();
const ITERATIONS = 100000;

function toHex(bytes: Uint8Array): string {
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, "0"))
        .join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(hex.length / 2);

    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }

    return bytes;
}

async function derivePassword(
    password: string,
    salt: Uint8Array<ArrayBuffer>,
    iterations: number
): Promise<Uint8Array> {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );

    const bits = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            hash: "SHA-256",
            salt,
            iterations
        },
        key,
        256
    );

    return new Uint8Array(bits);
}

export async function hashPassword(
    password: string
): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(16));

    const hash = await derivePassword(
        password,
        salt,
        ITERATIONS
    );

    return [
        "pbkdf2-sha256",
        ITERATIONS,
        toHex(salt),
        toHex(hash)
    ].join("$");
}

export async function verifyPassword(
    password: string,
    stored: string
): Promise<boolean> {
    const [algorithm, rounds, salt, expected] = stored.split("$");

    if (
        algorithm !== "pbkdf2-sha256" ||
        rounds !== String(ITERATIONS) ||
        !/^[a-f0-9]{32}$/.test(salt ?? "") ||
        !/^[a-f0-9]{64}$/.test(expected ?? "")
    ) {
        return false;
    }

    const actual = await derivePassword(
        password,
        fromHex(salt),
        Number(rounds)
    );

    const target = fromHex(expected);

    let difference = 0;

    for (let i = 0; i < target.length; i++) {
        difference |= actual[i] ^ target[i];
    }

    return difference === 0;
}

export function generateToken(): string {
    return toHex(
        crypto.getRandomValues(new Uint8Array(32))
    );
}

export async function hashToken(
    token: string
): Promise<string> {
    const hash = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode(token)
    );

    return toHex(new Uint8Array(hash));
}

