// Automatic filing for a new impression. It only tags what it is confident
// about and leaves the rest blank, so Brandon can file it himself later.
// Pure function: the same code runs in the app and in node tests.

const RULES = [
  {pattern: /child|kids|parent|son|daughter|family|lorenzo/, themes: ['Family', 'Parenting']},
  {pattern: /pray|prayer/, themes: ['Prayer']},
  {pattern: /scripture|mosiah|alma|nephi/, themes: ['Scripture']},
  {pattern: /work|career|job/, themes: ['Work']},
];
const MAX_THEMES = 3;
const REFERENCE = /(Mosiah|Alma|Nephi)\s+(?:chapter\s+)?\d+/i;

export function classify(text) {
  const lower = text.toLowerCase();
  const themes = RULES.filter(rule => rule.pattern.test(lower)).flatMap(rule => rule.themes);
  const people = /lorenzo/.test(lower) ? ['Lorenzo'] : [];
  const match = text.match(REFERENCE);
  const reference = match ? match[0].replace(/chapter\s+/i, '') : '';
  return {themes: [...new Set(themes)].slice(0, MAX_THEMES), people, reference};
}
