import { Routes } from '@angular/router';
import { Stories } from './features/stories/stories';

/** One catch-all route. The page reads the query string from every path. */
export const routes: Routes = [{ path: '**', component: Stories }];
