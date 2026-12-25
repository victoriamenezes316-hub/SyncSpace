import { test, expect } from '@playwright/test';

test('Frontend loads successfully', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('#root')).not.toBeEmpty();
});

test('Backend and database are online', async ({ request }) => {
    const response = await request.get(
        'http://127.0.0.1:8788/api/health'
    );
    expect(response.status()).toBe(200);
});

test('Anonymous users cannot access private boards', async ({ request }) => {
    const response = await request.get(
        'http://127.0.0.1:8788/api/boards'
    );
    expect(response.status()).toBe(401);
});

test('Untrusted origins are rejected', async ({ request }) => {
    const response = await request.get(
        'http://127.0.0.1:8788/api/boards',
        {
            headers: {
                Origin: 'https://untrusted.example'
            }
        }
    );
    expect(response.status()).toBe(403);
});
