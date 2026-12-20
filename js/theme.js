import { icon } from './ui.js';
import { S } from './store.js';

const mq = matchMedia('(prefers-color-scheme: dark)');
export function theme() {
  const dark = S.set.theme === 'dark' || (S.set.theme === 'auto' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#10171f' : '#eef2f6';
  const b = document.getElementById('theme');
  if (!b) return;
  b.replaceChildren(icon(dark ? 'sun' : 'moon'));
  b.setAttribute('aria-label', dark ? 'Світла тема' : 'Темна тема');
}
mq.addEventListener('change', theme);
