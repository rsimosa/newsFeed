import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoryTableSkeleton } from './story-table-skeleton';

describe('StoryTableSkeleton', () => {
  async function render() {
    TestBed.configureTestingModule({ imports: [translocoTesting] });
    const fixture = TestBed.createComponent(StoryTableSkeleton);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders 10 rows', async () => {
    const element = await render();
    expect(element.querySelectorAll('.row')).toHaveLength(10);
  });

  it('is a status region with the loading label', async () => {
    const element = await render();
    expect(element.getAttribute('role')).toBe('status');
    expect(element.getAttribute('aria-label')).toBe('Loading stories');
  });

  it('hides every bar from assistive technology', async () => {
    const element = await render();
    const bars = element.querySelectorAll('.bar');
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) {
      expect(bar.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });
});
