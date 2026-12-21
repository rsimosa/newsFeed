/** A feed of Hacker News. */
export type Feed = 'Top' | 'New' | 'Best' | 'Ask' | 'Show' | 'Job';

/** The feeds, in the order of the chips. */
export const FEEDS: Feed[] = ['Top', 'New', 'Best', 'Ask', 'Show', 'Job'];

/** The feed that the page starts with. */
export const DEFAULT_FEED: Feed = 'Top';

/** The Hacker News type of a story. */
export type StoryType = 'Story' | 'Job' | 'Poll';

/** One option of a poll, with its votes. */
export interface PollOption {
  /** The Hacker News id of the option, as a string. */
  id: string;
  /** The text of the option. */
  text: string;
  /** The votes of the option. */
  votes: number;
}

/** The options of a poll. */
export interface PollResults {
  /** The options of the poll, in display order. */
  options: PollOption[];
  /** The number of options that the poll has, also when the API sends fewer. */
  optionCount: number;
}

/** One story in an API response. */
export interface StoryItem {
  /** The Hacker News id of the story, as a string. */
  id: string;
  /** The place of the story in the result, starting at 1. */
  rank: number;
  /** The title of the story. */
  title: string;
  /** The address of the article, or null when the story has no link. */
  url: string | null;
  /** The name of the user who posted the story. */
  author: string;
  /** The time of posting, as an ISO 8601 string. */
  time: string;
  /** The points of the story. */
  points: number;
  /** The number of comments of the story. */
  commentCount: number;
  /** The address of the Hacker News discussion of the story. */
  discussionUrl: string;
  /** The text of the story, or null when the story has none. */
  text: string | null;
  /** True when the story gains points fast. */
  isTrending: boolean;
  /** The Hacker News type of the story. */
  type: StoryType;
  /** The options of the poll, or null when the story is not a poll. */
  poll: PollResults | null;
}

/** One comment of a story, as plain text. */
export interface Comment {
  /** The Hacker News id of the comment, as a string. */
  id: string;
  /** The name of the user who wrote the comment. */
  author: string;
  /** The time of posting, as an ISO 8601 string. */
  time: string;
  /** The text of the comment, without markup. */
  text: string;
}

/** The first comments of a story in an API response. It has at most three items. */
export interface CommentsResponse {
  /** The comments, in the order of the discussion. */
  items: Comment[];
}

/** One page of stories in an API response. */
export interface StoriesResponse {
  /** The stories of the page. */
  items: StoryItem[];
  /** The number of stories that match the request, over all pages. */
  total: number;
  /** The number of this page, starting at 1. */
  page: number;
  /** The number of stories on a full page. */
  pageSize: number;
  /** The number of pages. */
  pageCount: number;
  /** The time of the last update of the data, as an ISO 8601 string. */
  updatedAt: string;
  /** True when Hacker News did not answer and the page comes from the last good snapshot. */
  isStale: boolean;
}

/** The number of stories on one page. The skeleton shows this many rows. */
export const PAGE_SIZE = 10;

/** The state of a stories request: waiting, done, or failed. */
export type StoriesStatus = 'loading' | 'loaded' | 'error';

/** The orders that the user can pick, in the order of the sort menu. */
export const SORTS = ['rank', 'points', 'comments', 'newest'] as const;

/** The order of the stories. */
export type SortOrder = (typeof SORTS)[number];

/** What the user asks for: one page of stories from a feed, with search, order, and filters. */
export interface StoriesQuery {
  /** The number of the page, starting at 1. */
  page: number;
  /** The number of stories on a full page. The URL cannot set it. */
  pageSize: number;
  /** The text to search for. Empty means no search. */
  search: string;
  /** The order of the stories. */
  sort: SortOrder;
  /** True to keep only the stories that have a link. */
  hasLink: boolean;
  /** The feed to read. */
  feed: Feed;
  /** True to keep only the stories that gain points fast. */
  trending: boolean;
  /** The type to keep, or null for every type. Only polls have a filter. A Job feed has none. */
  type: 'Poll' | null;
}

/** The query that the page uses when the URL has no query string. */
export const DEFAULT_QUERY: StoriesQuery = {
  page: 1,
  pageSize: PAGE_SIZE,
  search: '',
  sort: 'rank',
  hasLink: false,
  feed: DEFAULT_FEED,
  trending: false,
  type: null,
};
