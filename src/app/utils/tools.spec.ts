import { environment } from '../environments/environment';
import { recipePhotoUrl } from './tools';

describe('recipePhotoUrl', () => {
  it('should use the photo when there is one', () => {
    expect(recipePhotoUrl({ id: 3, imagePath: '/images/soup.jpg' })).toBe(environment.apiUrl + '/images/soup.jpg');
  });

  it.each([undefined, '', '/images/placeHolder.jpg'])('should use a drawing when the photo is "%s"', imagePath => {
    expect(recipePhotoUrl({ id: 3, imagePath })).toBe('/assets/no-photo/6.svg');
  });

  it('should use all 16 drawings before repeating one', () => {
    const urls = Array.from({ length: 17 }, (_, i) => recipePhotoUrl({ id: 35 + i }));
    const all = Array.from({ length: 16 }, (_, i) => `/assets/no-photo/${i + 1}.svg`);

    expect(new Set(urls.slice(0, 16))).toEqual(new Set(all));
    expect(urls[16]).toBe(urls[0]);
  });
});
