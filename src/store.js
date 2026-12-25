// Small values kept in this browser between visits. Private windows and embedded previews can refuse storage:
// then everything still works and lasts until the page closes. Safe to load under node.

const memory = new Map();

function local() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function read(key) {
  if (memory.has(key)) return memory.get(key);   // newer than anything stored: the last write was refused
  try {
    const value = local()?.getItem(key);
    if (value !== null && value !== undefined) return value;
  } catch { /* refused */ }
  return null;
}

// Whether it will still be there on the next visit.
export function write(key, value) {
  try {
    const store = local();
    if (store) {
      store.setItem(key, value);
      memory.delete(key);
      return true;
    }
  } catch { /* full or refused */ }
  memory.set(key, value);
  return false;
}

export function remove(key) {
  memory.delete(key);
  try { local()?.removeItem(key); } catch { /* refused */ }
}
