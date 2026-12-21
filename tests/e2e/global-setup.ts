import { expect } from '@playwright/test';

/** Waits until the API cache holds the whole default story set of the fake server. */
export default async function globalSetup(): Promise<void> {
  const apiPort = Number(process.env.E2E_API_PORT ?? 4311);
  await expect
    .poll(
      async () => {
        const response = await fetch(`http://127.0.0.1:${apiPort}/api/v1/stories`);
        if (!response.ok) {
          return -1;
        }
        return ((await response.json()) as { total: number }).total;
      },
      { timeout: 60_000, message: 'the API cache holds the 47 fake top items' },
    )
    .toBe(47);
}
