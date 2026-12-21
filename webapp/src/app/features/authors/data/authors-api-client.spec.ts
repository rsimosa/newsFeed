import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthorProfile } from './author.models';
import { AuthorsApiClient } from './authors-api-client';

const QUERY = { page: 1, pageSize: 10, search: '' };
const PROFILE: AuthorProfile = {
  id: 'pg',
  created: '2006-01-01T00:00:00Z',
  karma: 5,
  submittedCount: 2,
  updatedAt: '2026-06-01T12:00:00Z',
  isStale: false,
};

describe('AuthorsApiClient', () => {
  let api: AuthorsApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AuthorsApiClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gets the profile from /api/v1/authors/{id}', () => {
    let result: AuthorProfile | undefined;
    api.profile('pg').subscribe((value) => (result = value));
    const req = http.expectOne('/api/v1/authors/pg');
    expect(req.request.method).toBe('GET');
    req.flush(PROFILE);
    expect(result).toEqual(PROFILE);
  });

  it('keeps a-b_c as it is in the path', () => {
    api.profile('a-b_c').subscribe();
    http.expectOne('/api/v1/authors/a-b_c').flush(PROFILE);
  });

  it('encodes a reserved character in the path', () => {
    api.profile('a/b c').subscribe();
    http.expectOne('/api/v1/authors/a%2Fb%20c').flush(PROFILE);
    api.stories('a/b c', QUERY).subscribe();
    http.expectOne((r) => r.url === '/api/v1/authors/a%2Fb%20c/stories').flush({});
  });

  it('gets the stories with page and pageSize', () => {
    api.stories('a-b_c', { page: 3, pageSize: 10, search: '' }).subscribe();
    const req = http.expectOne('/api/v1/authors/a-b_c/stories?page=3&pageSize=10');
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('sends search only when it is not empty', () => {
    api.stories('pg', { ...QUERY, search: 'rust' }).subscribe();
    http.expectOne('/api/v1/authors/pg/stories?page=1&pageSize=10&search=rust').flush({});
  });

  it('makes a request for each call', () => {
    api.profile('pg').subscribe();
    api.profile('pg').subscribe();
    http.match('/api/v1/authors/pg').forEach((req) => req.flush(PROFILE));
    api.stories('pg', QUERY).subscribe();
    api.stories('pg', QUERY).subscribe();
    const calls = http.match((r) => r.url === '/api/v1/authors/pg/stories');
    expect(calls).toHaveLength(2);
    calls.forEach((req) => req.flush({}));
  });
});
