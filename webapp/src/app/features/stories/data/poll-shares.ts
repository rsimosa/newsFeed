import { PollOption } from './stories.models';

/**
 * Gives the share of each option in percent, rounded to a whole number. The base is the sum of the
 * votes of the options. A sum of 0 gives 0 for each option.
 */
export function pollShares(options: PollOption[]): number[] {
  const total = options.reduce((sum, option) => sum + option.votes, 0);
  if (total === 0) {
    return options.map(() => 0);
  }
  return options.map((option) => Math.round((option.votes * 100) / total));
}
