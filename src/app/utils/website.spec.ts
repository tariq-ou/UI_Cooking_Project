import { isSamePage, toWebsite, websiteName } from './website';

it.each([
  ['https://example.com/soup', 'https://example.com/soup'],
  [' www.example.com/soup ', 'https://www.example.com/soup'],
  ['example.com:8080/soup', 'https://example.com:8080/soup'],
  ['javascript:alert(1)', 'javascript:alert(1)'],
  ['  ', null],
  [null, null],
])('should turn "%s" into %s', (typed, website) => {
  expect(toWebsite(typed)).toBe(website);
});

it.each([
  ['https://www.example.com/soup?a=1', 'example.com'],
  ['http://food.example.com', 'food.example.com'],
  ['javascript:alert(1)', null],
  ['https://', null],
  [undefined, null],
])('should name the website of "%s" as %s', (address, name) => {
  expect(websiteName(address)).toBe(name);
});

it.each([
  ['https://www.example.com/soup/?utm_source=x#steps', 'http://example.com/Soup', true],
  ['https://example.com/soup', 'https://example.com/stew', false],
  ['https://example.com/soup', 'https://example.org/soup', false],
  ['https://example.com/recipe?id=1&fbclid=x', 'https://example.com/recipe?id=1', true],
  ['https://example.com/recipe?id=1', 'https://example.com/recipe?id=2', false],
  [null, null, false],
])('should compare the pages "%s" and "%s"', (one, other, same) => {
  expect(isSamePage(one, other)).toBe(same);
});
