// All sprites live in one sheet. A PNG with the same name in public/override wins over the sheet.
const urls = {};
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('cannot load ' + src)); i.src = src; });
function cut(source, x, y, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(source, x, y, w, h, 0, 0, w, h); return c;
}
export async function loadSprites() {
  const [sheet, spots, own] = await Promise.all([image('sheet.png'), fetch('sheet.json').then(r => r.json()), fetch('override.json').then(r => r.json())]);
  const out = {};
  for (const [name, spot] of Object.entries(spots)) out[name] = cut(sheet, ...spot);
  await Promise.all(own.map(async name => { try { const i = await image(`override/${name}.png`); out[name] = cut(i, 0, 0, i.width, i.height); } catch (e) { console.warn(e.message); } }));
  for (const name in out) urls[name] = out[name].toDataURL();
  const root = document.documentElement.style; // the two pictures the style sheet needs
  root.setProperty('--ui-money', `url(${urls.ui_money})`); root.setProperty('--ui-panel', `url(${urls.ui_panel})`);
  return out;
}
export const url = name => urls[name] || '';
