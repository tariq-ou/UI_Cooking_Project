import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {Header} from './components/header/header';
import { SavedCopyNotice } from './components/saved-copy-notice/saved-copy-notice';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, SavedCopyNotice],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('cooking-frontend');
}
