import { Routes } from '@angular/router';
import { Stories } from './features/stories/stories';

/** The author page, and a catch-all route for the stories page. The stories page reads the query string from every path. */
export const routes: Routes = [
  {
    path: 'authors/:id',
    loadComponent: () => import('./features/authors/author-page').then((m) => m.AuthorPage),
  },
  { path: '**', component: Stories },
];
