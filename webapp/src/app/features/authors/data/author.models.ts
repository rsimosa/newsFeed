/** The profile of a Hacker News author in an API response. */
export interface AuthorProfile {
  /** The Hacker News user name. The case is kept. */
  id: string;
  /** The time that the account was created, as an ISO 8601 string. */
  created: string;
  /** The karma of the author. */
  karma: number;
  /** The about text as plain text, or undefined when the author wrote none. */
  about?: string;
  /** The number of items that the author submitted, stories and comments. */
  submittedCount: number;
  /** The time of the last update of the data, as an ISO 8601 string. */
  updatedAt: string;
  /** True when Hacker News did not answer and the profile comes from the last good data. */
  isStale: boolean;
}

/** What the user asks for: one page of the stories of an author, with a search. */
export interface AuthorQuery {
  /** The number of the page, starting at 1. */
  page: number;
  /** The number of stories on a full page. The URL cannot set it. */
  pageSize: number;
  /** The text to search for. Empty means no search. */
  search: string;
}
