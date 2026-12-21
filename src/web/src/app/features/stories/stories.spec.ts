import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../testing/transloco-testing';
import { StoriesStore } from './data/stories.store';
import { StoriesStatus } from './data/stories.models';
import { Stories } from './stories';

function setup(status: StoriesStatus) {
  const store = { status: signal<StoriesStatus>(status) } satisfies Partial<StoriesStore>;
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: StoriesStore, useValue: store }],
  });
  const fixture = TestBed.createComponent(Stories);
  return { fixture, store, element: fixture.nativeElement as HTMLElement };
}

describe('Stories', () => {
  it('shows the skeleton in the list container while the status is loading', async () => {
    const { fixture, element } = setup('loading');
    await fixture.whenStable();
    expect(element.querySelector('#stories-list app-story-table-skeleton')).not.toBeNull();
  });

  it('removes the skeleton when the status is loaded', async () => {
    const { fixture, store, element } = setup('loading');
    await fixture.whenStable();
    store.status.set('loaded');
    await fixture.whenStable();
    expect(element.querySelector('app-story-table-skeleton')).toBeNull();
  });
});
