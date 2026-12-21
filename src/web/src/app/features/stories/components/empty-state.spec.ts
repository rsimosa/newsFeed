import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SavedStore } from '../data/saved.store';
import { StoriesStore } from '../data/stories.store';
import { fakeStorage } from '../../../testing/fake-storage';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoriesResponse } from '../data/stories.models';
import { EmptyState } from './empty-state';

const NO_STORIES: StoriesResponse = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  pageCount: 0,
  updatedAt: '2026-01-01T00:00:00Z',
  isStale: false,
};

describe('EmptyState', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<EmptyState>;
  let element: HTMLElement;

  async function open(response: StoriesResponse, url = '/'): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture = TestBed.createComponent(EmptyState);
    element = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne(() => true).flush(response);
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.stubGlobal('sessionStorage', fakeStorage());
    vi.stubGlobal('localStorage', fakeStorage());
    TestBed.configureTestingModule({
      imports: [translocoTesting],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const input = document.createElement('input');
    input.id = 'search-input';
    document.body.append(input);
  });

  afterEach(() => {
    http.verify();
    document.getElementById('search-input')?.remove();
  });

  it('shows nothing while the page has stories', async () => {
    await open({
      ...NO_STORIES,
      items: [
        {
          id: '1',
          rank: 1,
          title: 't',
          url: null,
          author: 'a',
          time: '2026-01-01T00:00:00Z',
          points: 1,
          commentCount: 0,
          discussionUrl: 'd',
          text: null,
          isTrending: false,
          type: 'Story',
          poll: null,
        },
      ],
    });
    expect(element.querySelector('.state')).toBeNull();
    expect(element.querySelector('[role=status]')).not.toBeNull();
  });

  it.each([
    ['nothing is saved yet', false, 'Nothing saved yet. Use the bookmark on a story.'],
    ['no saved story matches the filters', true, 'No saved stories match these filters.'],
  ])('says that %s', async (_name, hasSaved, message) => {
    await open(NO_STORIES);
    if (hasSaved) {
      TestBed.inject(SavedStore).toggle({
        id: 's1',
        rank: 1,
        title: 't',
        url: null,
        author: 'a',
        time: '2026-01-01T00:00:00Z',
        points: 1,
        commentCount: 0,
        discussionUrl: 'd',
        text: null,
        isTrending: false,
        type: 'Story',
        poll: null,
      });
    }
    fixture.componentRef.setInput('savedEmpty', true);
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.state')?.textContent).toContain(message);
    expect(element.querySelector('button')).toBeNull();
  });

  it('shows a plain message without a button when the page has no stories', async () => {
    await open(NO_STORIES);
    expect(element.querySelector('.state')?.textContent).toContain('No stories yet.');
    expect(element.querySelector('button')).toBeNull();
  });

  it('names the search text and clears the search with the focus back in the input', async () => {
    await open(NO_STORIES, '/?search=zzzzqq');
    expect(element.querySelector('.state')?.textContent).toContain('No stories match "zzzzqq"');
    const button = element.querySelector('button')!;
    expect(button.textContent?.trim()).toBe('Clear search');
    const store = TestBed.inject(StoriesStore);
    expect(store.searchText()).toBe('zzzzqq');
    button.focus();
    button.click();
    expect(store.searchText()).toBe('');
    expect(document.activeElement).toBe(document.getElementById('search-input'));
  });

  it('offers Show all stories when the link filter is on', async () => {
    await open(NO_STORIES, '/?hasLink=true');
    expect(element.querySelector('.state')?.textContent).toContain('No stories with a link.');
    const button = element.querySelector('button')!;
    expect(button.textContent!.trim()).toBe('Show all stories');
    button.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).not.toContain('hasLink'));
    TestBed.tick();
    http.expectOne(() => true).flush(NO_STORIES);
    await TestBed.inject(ApplicationRef).whenStable();
  });

  it('offers Show all types when only the Polls filter is on and turns it off', async () => {
    await open(NO_STORIES, '/?type=poll');
    expect(element.querySelector('.state')?.textContent).toContain('No polls in this feed.');
    const button = element.querySelector('button')!;
    expect(button.textContent!.trim()).toBe('Show all types');
    button.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).not.toContain('type'));
    TestBed.tick();
    http.expectOne(() => true).flush(NO_STORIES);
    await TestBed.inject(ApplicationRef).whenStable();
  });

  it('offers Turn off Trending when only the Trending filter is on and turns it off', async () => {
    await open(NO_STORIES, '/?feed=job&trending=true');
    expect(element.querySelector('.state')?.textContent).toContain(
      'No trending stories in this feed.',
    );
    const button = element.querySelector('button')!;
    expect(button.textContent!.trim()).toBe('Turn off Trending');
    button.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).not.toContain('trending'));
    TestBed.tick();
    http.expectOne(() => true).flush(NO_STORIES);
    await TestBed.inject(ApplicationRef).whenStable();
  });

  it('names the search before the Trending filter', async () => {
    await open(NO_STORIES, '/?trending=true&search=zzzzqq');
    expect(element.querySelector('.state')?.textContent).toContain('No stories match "zzzzqq"');
    expect(element.querySelector('.state')?.textContent).not.toContain('Turn off Trending');
  });

  it('names the search before the Polls filter', async () => {
    await open(NO_STORIES, '/?type=poll&search=zzzzqq');
    expect(element.querySelector('.state')?.textContent).toContain('No stories match "zzzzqq"');
    expect(element.querySelector('.state')?.textContent).not.toContain('Show all types');
  });
});
