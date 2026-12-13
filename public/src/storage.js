const KEY = 'forestdefender.save.v1';

export function loadSave(storage) {
  try {
    storage ??= globalThis.localStorage;
    const data = JSON.parse(storage.getItem(KEY));
    return data?.version === 1 && data.progress && typeof data.progress === 'object'
      ? data : { version: 1, progress: {}, settings: { sound: true } };
  } catch {
    return { version: 1, progress: {}, settings: { sound: true } };
  }
}

export function saveProgress(data, storage) {
  try {
    storage ??= globalThis.localStorage;
    storage.setItem(KEY, JSON.stringify({ ...data, version: 1 }));
    return true;
  } catch {
    return false;
  }
}
