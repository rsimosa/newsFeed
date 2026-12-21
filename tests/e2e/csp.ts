import type { Page } from '@playwright/test';

/**
 * Starts to collect Content Security Policy violations of a page, as console messages and as
 * securitypolicyviolation events. Returns the list, which fills while the page runs.
 */
export async function watchCsp(page: Page): Promise<string[]> {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content-Security-Policy')) {
      violations.push(`console: ${message.text()}`);
    }
  });
  await page.exposeFunction('reportSecurityPolicyViolation', (report: string) => {
    violations.push(`event: ${report}`);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = `${event.violatedDirective} blocked ${event.blockedURI} at ${event.sourceFile}:${event.lineNumber} ${event.sample}`;
      (window as unknown as Record<string, (r: string) => void>)['reportSecurityPolicyViolation'](
        report,
      );
    });
  });
  return violations;
}
