import { PollOption } from './stories.models';
import { pollShares } from './poll-shares';

function options(...votes: number[]): PollOption[] {
  return votes.map((count, index) => ({ id: String(index), text: 'Option', votes: count }));
}

describe('pollShares', () => {
  it.each([
    [
      [15, 5, 0],
      [75, 25, 0],
    ],
    [
      [0, 0],
      [0, 0],
    ],
    [[], []],
    [
      [1, 1, 1],
      [33, 33, 33],
    ],
    [
      [2, 1],
      [67, 33],
    ],
  ])('gives the shares of %j as %j', (votes, shares) => {
    expect(pollShares(options(...votes))).toEqual(shares);
  });
});
