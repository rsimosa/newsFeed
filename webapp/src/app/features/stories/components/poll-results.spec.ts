import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { PollResults } from '../data/stories.models';
import { PollResultsPanel } from './poll-results';

async function render(poll: PollResults): Promise<HTMLElement> {
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const fixture = TestBed.createComponent(PollResultsPanel);
  fixture.componentRef.setInput('poll', poll);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

function option(id: string, text: string, votes: number) {
  return { id, text, votes };
}

const full: PollResults = {
  optionCount: 3,
  options: [option('1', 'Yes', 15), option('2', 'No', 5), option('3', 'Maybe', 0)],
};

describe('PollResultsPanel', () => {
  it('shows the text, the votes, and the percent of each option', async () => {
    const element = await render(full);
    const items = [...element.querySelectorAll('li')];
    expect(items.map((item) => item.querySelector('.text')!.textContent)).toEqual([
      'Yes',
      'No',
      'Maybe',
    ]);
    expect(items.map((item) => item.querySelector('.votes')!.textContent)).toEqual([
      '75% (15)',
      '25% (5)',
      '0% (0)',
    ]);
    expect(items.map((item) => item.querySelector('.visually-hidden')!.textContent)).toEqual([
      '15 votes, 75%',
      '5 votes, 25%',
      '0 votes, 0%',
    ]);
  });

  it('shows the title and the total of the votes above the options', async () => {
    const element = await render(full);
    expect(element.querySelector('.title')!.textContent).toBe('Poll results');
    expect(element.querySelector('.total')!.textContent).toBe('20 total votes');
  });

  it('uses the singular text for one vote in total', async () => {
    const element = await render({ optionCount: 1, options: [option('1', 'Only', 1)] });
    expect(element.querySelector('.total')!.textContent).toBe('1 total vote');
  });

  it('names the list and sets the width of each bar to the share', async () => {
    const element = await render(full);
    expect(element.querySelector('ol')!.getAttribute('aria-label')).toBe('Poll results');
    const fills = [...element.querySelectorAll<HTMLElement>('.fill')];
    expect(fills.map((fill) => fill.style.width)).toEqual(['75%', '25%', '0%']);
  });

  it('hides the bars from a screen reader', async () => {
    const element = await render(full);
    const bars = element.querySelectorAll('.track');
    expect(bars).toHaveLength(3);
    bars.forEach((bar) => expect(bar.getAttribute('aria-hidden')).toBe('true'));
  });

  it('uses the singular text for 1 vote', async () => {
    const element = await render({ optionCount: 1, options: [option('1', 'Only', 1)] });
    expect(element.querySelector('.visually-hidden')!.textContent).toBe('1 vote, 100%');
    expect(element.querySelector('.votes')!.textContent).toBe('100% (1)');
  });

  it('shows the empty text and no list when the poll has no options', async () => {
    const element = await render({ optionCount: 0, options: [] });
    expect(element.textContent).toContain('This poll has no options to show.');
    expect(element.querySelector('ol')).toBeNull();
  });

  it('shows the partial text when the poll has more options than shown', async () => {
    const element = await render({ ...full, optionCount: 40 });
    expect(element.querySelector('.note')!.textContent).toBe('Showing 3 of 40 options');
  });

  it('shows no partial text when every option shows', async () => {
    const element = await render(full);
    expect(element.querySelector('.note')).toBeNull();
  });

  it('shows the HTML in an option as plain text', async () => {
    const element = await render({
      optionCount: 1,
      options: [option('1', '<img src=x onerror=alert(1)><b>bold</b>', 2)],
    });
    expect(element.querySelector('.text')!.textContent).toBe(
      '<img src=x onerror=alert(1)><b>bold</b>',
    );
    expect(element.querySelector('img, b')).toBeNull();
  });
});
