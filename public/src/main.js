import { loadSave } from './storage.js';

const status = document.querySelector('#status');

async function initialize() {
  try {
    const response = await fetch(new URL('../data/game.json', import.meta.url));
    if (!response.ok) throw new Error(`Data: ${response.status}`);
    const config = await response.json();
    document.title = config.title;
    loadSave();
    status.textContent = 'Дані гри завантажено. Готуємо першу версію.';
  } catch {
    status.textContent = 'Не вдалося завантажити дані гри. Оновіть сторінку.';
  }
}

initialize();
