import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { DEFAULT_QUERY } from '../data/stories.models';
import { StoriesStore } from '../data/stories.store';
import { SortSelect } from './sort-select';
import { Select } from '../../../shared/select/select';

function setup() {
  const store = { query: signal(DEFAULT_QUERY), setSort: vi.fn() };
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: StoriesStore, useValue: store }],
  });
  const fixture = TestBed.createComponent(SortSelect);
  fixture.detectChanges();
  const select = fixture.debugElement.children[0].componentInstance as Select;
  return { store, select };
}

describe('SortSelect', () => {
  it('lists the four orders', () => {
    const { select } = setup();
    expect(select.options().map((option) => option.value)).toEqual([
      'rank',
      'points',
      'comments',
      'newest',
    ]);
  });

  it('sets the picked order in the store', () => {
    const { store, select } = setup();
    select.valueChange.emit('points');
    expect(store.setSort).toHaveBeenCalledWith('points');
  });

  it('ignores a value that is not an order', () => {
    const { store, select } = setup();
    select.valueChange.emit('oldest');
    expect(store.setSort).not.toHaveBeenCalled();
  });
});
