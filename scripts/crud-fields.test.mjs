// @vitest-environment node
import { expect, it } from 'vitest';

import { fieldTokens, parseFields } from './crud-fields.mjs';

it('defaults to a single name', () => {
  expect(parseFields([])).toMatchObject([{ name: 'name', type: 'string', optional: false }]);
});

it('renders types, optional fields and translations', () => {
  const tokens = fieldTokens(parseFields(['price:float?', 'title:string', 'active:boolean']));
  expect(tokens.main).toBe('title');
  expect(tokens.prismaFields).toBe(
    '  price Float?\n  title String\n  active Boolean @default(false)',
  );
  expect(tokens.zodFields).toContain('price: z.number().nullish(),');
  expect(tokens.labelsFr).toContain("price: 'Prix'");
});

it.each([
  [['name'], /Invalid field/],
  [['name:money'], /Invalid field/],
  [['name:constructor'], /Invalid field/],
  [['userId:string'], /Reserved/],
  [['constructor:string'], /Reserved/],
  [['name:string', 'Name:string'], /Invalid field/],
  [['name:string', 'name:int'], /Duplicate/],
  [['name:string', 'active:boolean?'], /cannot be optional/],
  [['price:float'], /required string/],
  [['name:string?'], /required string/],
])('refuses %j', (args, message) => {
  expect(() => parseFields(args)).toThrow(message);
});
