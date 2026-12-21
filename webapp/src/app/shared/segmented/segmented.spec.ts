import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonToggleHarness } from '@angular/material/button-toggle/testing';
import { provideIcons } from '@ng-icons/core';
import { phosphorStar } from '@ng-icons/phosphor-icons/regular';
import { Segmented, SegmentedOption } from './segmented';

const ICON = 'phosphorStar';
const PICKED_LEFT = 40;
const PICKED_WIDTH = 80;

class FakeObserver {
  static instances: FakeObserver[] = [];
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();
  readonly unobserve = vi.fn();

  constructor(readonly callback: () => void) {
    FakeObserver.instances.push(this);
  }
}

function option(id: string, overrides: Partial<SegmentedOption> = {}): SegmentedOption {
  return { id, label: id, icon: ICON, selected: false, ...overrides };
}

function setup(options: SegmentedOption[], multiple = false) {
  TestBed.configureTestingModule({ providers: [provideIcons({ phosphorStar })] });
  const fixture = TestBed.createComponent(Segmented);
  fixture.componentRef.setInput('options', options);
  fixture.componentRef.setInput('label', 'Feeds');
  fixture.componentRef.setInput('multiple', multiple);
  const element = fixture.nativeElement as HTMLElement;
  const group = (): HTMLElement => {
    const found = element.querySelector<HTMLElement>('mat-button-toggle-group');
    if (found === null) {
      throw new Error('The group is missing');
    }
    return found;
  };
  const texts = (selector: string): (string | null)[] =>
    Array.from(element.querySelectorAll(selector)).map((node) => node.textContent);
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const toggles = () => loader.getAllHarnesses(MatButtonToggleHarness);
  const picks = vi.fn();
  fixture.componentInstance.pick.subscribe(picks);
  return { fixture, element, group, texts, toggles, picks };
}

describe('Segmented', () => {
  beforeEach(() => {
    FakeObserver.instances = [];
    vi.stubGlobal('ResizeObserver', FakeObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the label and the short text of each part', async () => {
    const { fixture, texts } = setup([
      option('all', { label: 'All stories', shortLabel: 'All', showLabel: true }),
      option('new', { label: 'New', showLabel: true }),
    ]);
    await fixture.whenStable();
    expect(texts('.segmented-label')).toEqual(['All stories', 'New']);
    expect(texts('.segmented-short')).toEqual(['All', 'New']);
  });

  it('shows only the icon when the label is off', async () => {
    const { fixture, element, toggles } = setup([option('top', { label: 'Top' })]);
    await fixture.whenStable();
    expect(element.querySelector('.segmented-label')).toBeNull();
    expect(element.querySelector('.segmented-short')).toBeNull();
    const [toggle] = await toggles();
    expect(await toggle.getAriaLabel()).toBe('Top');
  });

  it('shows the count and adds it to the accessible name', async () => {
    const { fixture, texts, toggles } = setup([option('saved', { label: 'Saved', count: 3 })]);
    await fixture.whenStable();
    expect(texts('.segmented-count')).toEqual(['3']);
    const [toggle] = await toggles();
    expect(await toggle.getAriaLabel()).toBe('Saved 3');
  });

  it('gives the group its accessible name', async () => {
    const { fixture, group } = setup([option('top')]);
    await fixture.whenStable();
    expect(group().getAttribute('aria-label')).toBe('Feeds');
  });

  it('emits the pick with the id and the new state', async () => {
    const { fixture, toggles, picks } = setup([option('top', { selected: true }), option('new')]);
    await fixture.whenStable();
    const [, second] = await toggles();
    await second.toggle();
    expect(picks).toHaveBeenCalledWith({ id: 'new', selected: true });
  });

  it('turns a part off when more than one can be on', async () => {
    const { fixture, group, toggles, picks } = setup(
      [option('trending', { selected: true })],
      true,
    );
    await fixture.whenStable();
    const [toggle] = await toggles();
    await toggle.toggle();
    expect(picks).toHaveBeenCalledWith({ id: 'trending', selected: false });
    expect(group().classList.contains('multiple')).toBe(true);
    expect(group().classList.contains('single')).toBe(false);
  });

  it('does not let the reader pick a disabled part', async () => {
    const { fixture, toggles } = setup([option('saved', { disabled: true })]);
    await fixture.whenStable();
    const [toggle] = await toggles();
    expect(await toggle.isDisabled()).toBe(true);
  });

  it('puts the highlight under the picked part', async () => {
    const { fixture, element, group } = setup([option('top'), option('new', { selected: true })]);
    await fixture.whenStable();
    const picked = element.querySelector<HTMLElement>('.mat-button-toggle-checked');
    if (picked === null) {
      throw new Error('No part is picked');
    }
    Object.defineProperty(picked, 'offsetLeft', { configurable: true, value: PICKED_LEFT });
    Object.defineProperty(picked, 'offsetWidth', { configurable: true, value: PICKED_WIDTH });
    FakeObserver.instances[0].callback();
    expect(group().style.getPropertyValue('--slide-x')).toBe(PICKED_LEFT + 'px');
    expect(group().style.getPropertyValue('--slide-width')).toBe(PICKED_WIDTH + 'px');
    expect(group().style.getPropertyValue('--slide-opacity')).toBe('1');
    await vi.waitFor(() => expect(group().classList.contains('slide-ready')).toBe(true));
  });

  it('hides the highlight when no part is picked', async () => {
    const { fixture, group } = setup([option('top'), option('new')]);
    await fixture.whenStable();
    expect(group().style.getPropertyValue('--slide-opacity')).toBe('0');
  });

  it('hides the highlight when more than one part can be on', async () => {
    const { fixture, group } = setup([option('top', { selected: true }), option('new')], true);
    await fixture.whenStable();
    expect(group().style.getPropertyValue('--slide-opacity')).toBe('0');
  });

  it('stops watching the size when it is destroyed', async () => {
    const { fixture, group } = setup([option('top')]);
    await fixture.whenStable();
    expect(FakeObserver.instances[0].observe).toHaveBeenCalledWith(group());
    fixture.destroy();
    expect(FakeObserver.instances[0].disconnect).toHaveBeenCalledTimes(1);
  });
});
