import fs from 'fs'; import zlib from 'zlib';
const FROM = 2027; // chỉ lấy minifigure xuất hiện lần đầu từ năm này
async function csv(name) {
  let buf;
  if (process.env.DIR) buf = fs.readFileSync(`${process.env.DIR}/${name}.csv.gz`);
  else {
    const r = await fetch(`https://cdn.rebrickable.com/media/downloads/${name}.csv.gz`);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    buf = Buffer.from(await r.arrayBuffer());
  }
  const rows = []; let row = [], v = '', q = false;
  const t = zlib.gunzipSync(buf).toString();
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c !== '"') v += c; else if (t[i+1] === '"') { v += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(v); v = ''; }
    else if (c === '\n') { row.push(v.replace(/\r$/, '')); rows.push(row); row = []; v = ''; }
    else v += c;
  }
  if (v || row.length) { row.push(v); rows.push(row); }
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const [themes, sets, inv, im, figs] = await Promise.all(['themes','sets','inventories','inventory_minifigs','minifigs'].map(csv));
const T = new Map(themes.map(t => [t.id, t]));
const chain = id => { const a = []; for (let t = T.get(id); t; t = T.get(t.parent_id)) a.push(t.name); return a.join(' '); };
const S = new Map(sets.map(s => [s.set_num, s]));
const I = new Map(inv.map(i => [i.id, S.get(i.set_num)]));
const old = new Set(), fresh = new Set();
for (const x of im) {
  const s = I.get(x.inventory_id); if (!s) continue;
  if (+s.year < FROM) { old.add(x.fig_num); continue; }
  const th = chain(s.theme_id);
  if (!/duplo/i.test(th) && /marvel|spider-?man|spider-verse|avengers/i.test(th + ' ' + s.name)) fresh.add(x.fig_num);
}
const out = figs.filter(f => fresh.has(f.fig_num) && !old.has(f.fig_num))
  .map(f => ({ id: f.fig_num, name: f.name, img: f.img_url }));
fs.writeFileSync('new.json', JSON.stringify(out, null, 1));
console.log(`${out.length} minifigure mới`);
