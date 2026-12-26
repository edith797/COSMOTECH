const MAX_MATCHES = 50;
const MAX_REMEMBERED = 500;
const indexes = new WeakMap();

function getIndex(items) {
  let index = indexes.get(items);
  if (!index) {
    index = {
      codes: items.map((item) => (item.item_code || "").toLowerCase()),
      names: items.map((item) => (item.item_name || "").toLowerCase()),
      results: new Map(),
    };
    indexes.set(items, index);
  }
  return index;
}

// First 50 items whose code or name contains the text. Results are remembered
// per item list, so rows that did not change are not searched again on every
// keystroke. The list must not be modified in place.
export function findMatchingItems(items, text) {
  if (!text) return items.slice(0, MAX_MATCHES);

  const { codes, names, results } = getIndex(items);
  const search = text.toLowerCase();
  const remembered = results.get(search);
  if (remembered) return remembered;

  const matches = [];
  for (let i = 0; i < items.length && matches.length < MAX_MATCHES; i += 1) {
    if (codes[i].includes(search) || names[i].includes(search)) {
      matches.push(items[i]);
    }
  }
  if (results.size >= MAX_REMEMBERED) results.clear();
  results.set(search, matches);
  return matches;
}
