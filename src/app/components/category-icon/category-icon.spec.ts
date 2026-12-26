import { TestBed } from '@angular/core/testing';

import { RECIPE_TYPES, UNSORTED } from '../../utils/recipe-categories';
import { CategoryIcon } from './category-icon';

describe('CategoryIcon', () => {
  async function shapes(type: string) {
    const fixture = TestBed.createComponent(CategoryIcon);
    fixture.componentRef.setInput('type', type);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('svg')!.innerHTML.replace(/<!--.*?-->/g, '').trim();
  }

  it('should have a different drawing for every chapter', async () => {
    const drawings = await Promise.all([...RECIPE_TYPES, UNSORTED].map(shapes));

    expect(drawings).not.toContain('');
    expect(new Set(drawings).size).toBe(RECIPE_TYPES.length + 1);
  });

  it('should draw nothing for an unknown type', async () => {
    expect(await shapes('Pudding')).toBe('');
  });
});
