import { environment } from '../environments/environment';

export function buildImageUrl(path: string | undefined): string {
  if (!path) {
    return environment.apiUrl + '/images/placeHolder.jpg';
  }

  return environment.apiUrl + path;
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
