import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** The root component of the app. */
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styles: [],
  template: `
    <h1>Hello, {{ title() }}</h1>

    <router-outlet />
  `,
})
export class App {
  protected readonly title = signal('web');
}
