const $ = (id) => document.getElementById(id);
const zl = (n) => n.toFixed(2).replace('.', ',') + ' zł';
const cena = (id, n = 1) => C.koszulki[id][1] == null ? 'do wyceny' : zl(C.koszulki[id][1] * n);
const razem = (l, x) => l.some((p) => C.koszulki[p.id][1] == null) ? x === 0 ? 'do wyceny' : `${zl(x)} + wycena` : zl(x);
const el = (t, p = {}, ...d) => { const e = Object.assign(document.createElement(t), p); e.append(...d); return e; };
let C;

function row(id, first) {
  const r = el('div', { className: 'item' });
  const opt = (v, t, s) => el('option', { value: v, textContent: t, selected: s });
  const a = el('select', { className: 'i-id' }, ...Object.entries(C.koszulki).map(([k, v]) => opt(k, `${v[0]}, ${cena(k)}`, k === id)));
  const b = el('select', { className: 'i-size' }, opt('', 'wybierz', true), ...C.rozmiary.map((x) => opt(x, x)));
  const c = el('select', { className: 'i-qty' }, ...Array.from({ length: 10 }, (_, i) => opt(i + 1, i + 1)));
  r.append(el('label', { className: 'field' }, 'Koszulka', a), el('label', { className: 'field' }, 'Rozmiar', b), el('label', { className: 'field' }, 'Sztuk', c));
  if (!first) r.append(el('button', { type: 'button', className: 'textlink plain', textContent: 'Usuń', onclick: () => { r.remove(); sum(); } }));
  $('items').append(r);
}
const items = () => [...document.querySelectorAll('.item')].map((r) => ({ id: r.querySelector('.i-id').value, rozmiar: r.querySelector('.i-size').value, ile: +r.querySelector('.i-qty').value }));
const ship = () => document.querySelector('[name=dostawa]:checked').value;
function total(l) {
  const t = l.reduce((s, p) => s + C.koszulki[p.id][1] * p.ile, 0);
  return [t, ship() === 'paczkomat' && t < C.dostawa.gratisOd ? C.dostawa.paczkomat : 0];
}
function sum() {
  $('locker').hidden = ship() !== 'paczkomat';
  const l = items(); const [t, d] = total(l);
  const w = (a, b, c = '') => el('div', { className: 'line ' + c }, el('span', { textContent: a }), el('b', { textContent: b }));
  $('sum').replaceChildren(...l.map((p) => w(`${C.koszulki[p.id][0]}${p.rozmiar ? ', ' + p.rozmiar : ''}, ${p.ile} szt.`, cena(p.id, p.ile))), w(ship() === 'paczkomat' ? 'Paczkomat' : 'Odbiór osobisty', zl(d)), w('Razem', razem(l, t + d), 'total'));
}
async function find() {
  const z = $('zip').value.replace(/\D/g, '').replace(/^(\d{2})(\d{3})$/, '$1-$2');
  $('lockers').replaceChildren();
  if (!/^\d{2}-\d{3}$/.test(z)) { $('lockmsg').textContent = 'Wpisz kod pocztowy w formacie 50-001.'; return; }
  $('lockmsg').textContent = 'Szukam…';
  try {
    const r = await fetch(`https://api-pl-points.easypack24.net/v1/points?type=parcel_locker&status=Operating&relative_post_code=${z}&limit=20&per_page=20`);
    if (!r.ok) throw 0;
    const p = (await r.json()).items.filter((i) => !i.name.startsWith('POP-')).slice(0, 10);
    $('lockmsg').textContent = p.length ? 'Wybierz z listy:' : 'Nic nie znaleźliśmy. Wpisz numer Paczkomatu poniżej.';
    $('lockers').append(...p.map((i) => {
      const a = `${i.address.line1}, ${i.address.line2}`;
      const n = el('input', { type: 'radio', name: 'lock', onchange: () => { $('punkt').value = `${i.name}, ${a}`; } });
      const km = i.distance == null ? '' : i.distance < 1000 ? `, ${i.distance} m` : `, ${(i.distance / 1000).toFixed(1).replace('.', ',')} km`;
      return el('label', { className: 'pick' }, n, el('span', {}, el('b', { textContent: i.name + km }), el('br'), a, el('br'), el('small', { textContent: i.location_description || '' })));
    }));
  } catch { $('lockmsg').textContent = 'Lista Paczkomatów chwilowo nie działa. Wpisz numer Paczkomatu poniżej.'; }
}
function send(e) {
  e.preventDefault(); $('err').textContent = '';
  const l = items(); const b = [];
  if (l.some((p) => !p.rozmiar)) b.push('Wybierz rozmiar każdej koszulki.');
  if (ship() === 'paczkomat' && !/^[a-z]{3}[a-z0-9-]{2,}/i.test($('punkt').value.trim())) b.push('Wybierz Paczkomat.');
  if ($('imie').value.trim().length < 3) b.push('Podaj imię i nazwisko.');
  if (!/^\S+@\S+\.\S{2,}$/.test($('email').value.trim())) b.push('Sprawdź adres e-mail.');
  if ($('telefon').value.replace(/\D/g, '').length < 9) b.push('Podaj numer telefonu.');
  if (l.some((p) => p.id === 'wlasny') && $('uwagi').value.trim().length < 5) b.push('Opisz w uwagach swój pomysł.');
  if (b.length) { $('err').textContent = b.join(' '); return; }
  const v = (i) => $(i).value.trim();
  const [t, d] = total(l);
  const m = ['Hej, chcę zamówić:', ...l.map((p) => `- ${C.koszulki[p.id][0]}, rozmiar ${p.rozmiar}, ${p.ile} szt., ${cena(p.id, p.ile)}`), '',
    ship() === 'paczkomat' ? `Dostawa: Paczkomat ${v('punkt').replace(/^[^,\s]+/, (x) => x.toUpperCase())}, ${zl(d)}` : 'Dostawa: odbiór osobisty we Wrocławiu, 0 zł',
    `Razem: ${razem(l, t + d)}`, '', `Imię i nazwisko: ${v('imie')}`, `E-mail: ${v('email')}`, `Telefon: ${v('telefon')}`];
  if (l.some((p) => p.id === 'wlasny')) m.push('Zdjęcie lub grafikę wyślę razem z tą wiadomością.');
  if (v('uwagi')) m.push(`Uwagi: ${v('uwagi')}`);
  $('msg').value = m.join('\n'); $('copied').textContent = '';
  $('mail').href = `mailto:classics97@gmail.com?subject=${encodeURIComponent('Zamówienie: ' + l.map((p) => C.koszulki[p.id][0]).join(', '))}&body=${encodeURIComponent(m.join('\r\n'))}`;
  $('order').hidden = true; $('done').hidden = false; $('done').focus({ preventScroll: true }); $('done').scrollIntoView();
}
function instagram() {
  const ok = () => { $('copied').textContent = 'Skopiowane. Wklej wiadomość w rozmowie na Instagramie i wyślij.'; };
  const nie = () => { $('msg').focus(); $('msg').select(); $('copied').textContent = document.execCommand('copy') ? 'Skopiowane. Wklej wiadomość w rozmowie na Instagramie i wyślij.' : 'Zaznacz i skopiuj wiadomość, a potem wklej ją na Instagramie.'; };
  if (navigator.clipboard) navigator.clipboard.writeText($('msg').value).then(ok, nie); else nie();
  window.open('https://ig.me/m/classics97.pl', '_blank', 'noopener');
}
fetch('/zamowienie/cennik.json?v=2').then((r) => r.json()).then((c) => {
  C = c; const k = new URLSearchParams(location.search).get('k');
  row(Object.hasOwn(C.koszulki, k) ? k : 'granat', true); sum();
  $('add').onclick = () => { row('granat'); sum(); }; $('find').onclick = find;
  $('zip').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); find(); } };
  $('order').addEventListener('change', sum); $('order').addEventListener('submit', send);
  $('ig').onclick = instagram;
  $('back').onclick = () => { $('done').hidden = true; $('order').hidden = false; $('order').scrollIntoView(); };
});
