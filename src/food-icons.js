// Ordnet einem Essensnamen eines von zwölf Symbolen zu. Reihenfolge = Priorität.
export const ICON_IDS = ['onigiri', 'ramyun', 'milk', 'drumstick', 'rice', 'bread', 'egg', 'broccoli', 'apple', 'candy', 'avocado', 'plate'];

const KEYWORDS = {
  onigiri: ['kimbap', 'gimbap', '삼각김밥', '김밥', 'onigiri', 'sushi'],
  ramyun: ['ramyun', 'ramen', '라면', 'nudel', 'noodle', 'instant', 'pasta', 'spaghetti'],
  milk: ['milk', 'milch', '우유', 'joghurt', 'yogurt', 'latte'],
  drumstick: ['hähnchen', 'chicken', 'huhn', '치킨', 'fleisch', 'rind', 'schwein', 'bulgogi', 'döner', 'meat', 'beef', 'pork', 'ham', 'steak', 'turkey', 'kebab', 'sausage', 'bacon'],
  rice: ['reis', 'rice', 'bibimbap', '밥', 'curry'],
  bread: ['brot', 'bread', 'toast', 'sandwich', 'wrap', 'burger', 'brötchen', 'croissant', '빵', 'bagel'],
  egg: ['ei', 'egg', 'eggs', 'omelet', 'eier', '계란'],
  broccoli: ['salat', 'salad', 'gemüse', 'brokkoli', 'broccoli', 'vegetable', 'veggie', 'spinach', 'lettuce'],
  apple: ['apfel', 'apple', 'banane', 'banana', 'obst', 'frucht', 'orange', 'fruit', 'strawberr', 'blueberr', 'grape', 'mango', '사과'],
  candy: ['schoko', 'chocolate', 'bonbon', 'keks', 'cookie', 'kuchen', 'cake', 'eis', 'riegel', 'candy', 'donut', 'muffin', 'brownie', 'ice'],
  avocado: ['avocado', 'nuss', 'nut', 'nuts', 'mandel', 'almond', 'peanut', 'walnut', 'cashew'],
};

const matches = (word, kw) => ([...kw].length >= 4 ? word.startsWith(kw) : word === kw);

export function foodIconFor(name) {
  const words = String(name ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  for (const id of ICON_IDS) {
    if (KEYWORDS[id]?.some((kw) => words.some((w) => matches(w, kw)))) return id;
  }
  return 'plate';
}
