const $ = (id) => document.getElementById(id);
const zl = (n) => n.toFixed(2).replace('.', ',') + ' zł';
const el = (t, p = {}, ...d) => { const e = Object.assign(document.createElement(t), p); e.append(...d); return e; };
let C;

function row(id, first) {
  const r = el('div', { className: 'item' });
  const opt = (v, t, s) => el('option', { value: v, textContent: t, selected: s });
  const a = el('select', { className: 'i-id' }, ...Object.entries(C.koszulki).map(([k, v]) => opt(k, `${v[0]}, ${zl(v[1])}`, k === id)));
  const b = el('select', { className: 'i-size' }, opt('', 'wybierz', true), ...C.rozmiary.map((x) => opt(x, x)));
  const c = el('select', { className: 'i-qty' }, ...Array.from({ length: 10 }, (_, i) => opt(i + 1, i + 1)));
  r.append(el('label', { className: 'field' }, 'Koszulka', a), el('label', { className: 'field' }, 'Rozmiar', b), el('label', { className: 'field' }, 'Sztuk', c));
  if (!first) r.append(el('button', { type: 'button', className: 'textlink plain', textContent: 'Usuń', onclick: () => { r.remove(); sum(); } }));
  $('items').append(r);
}
const items = () => [...document.querySelectorAll('.item')].map((r) => ({ id: r.querySelector('.i-id').value, rozmiar: r.querySelector('.i-size').value, ile: +r.querySelector('.i-qty').value }));
const ship = () => document.querySelector('[name=dostawa]:checked').value;
function sum() {
  $('locker').hidden = ship() !== 'paczkomat';
  const l = items(); const t = l.reduce((s, p) => s + C.koszulki[p.id][1] * p.ile, 0);
  const d = ship() === 'paczkomat' && t < C.dostawa.gratisOd ? C.dostawa.paczkomat : 0;
  const w = (a, b, c = '') => el('div', { className: 'line ' + c }, el('span', { textContent: a }), el('b', { textContent: b }));
  $('sum').replaceChildren(...l.map((p) => w(`${C.koszulki[p.id][0]}${p.rozmiar ? ', ' + p.rozmiar : ''}, ${p.ile} szt.`, zl(C.koszulki[p.id][1] * p.ile))), w(ship() === 'paczkomat' ? 'Paczkomat' : 'Odbiór osobisty', zl(d)), w('Razem', zl(t + d), 'total'));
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
async function send(e) {
  e.preventDefault(); $('err').textContent = '';
  const l = items(); const b = [];
  if (l.some((p) => !p.rozmiar)) b.push('Wybierz rozmiar każdej koszulki.');
  if (ship() === 'paczkomat' && !/^[a-z]{3}[a-z0-9-]{2,}/i.test($('punkt').value.trim())) b.push('Wybierz Paczkomat.');
  if ($('imie').value.trim().length < 3) b.push('Podaj imię i nazwisko.');
  if (!/^\S+@\S+\.\S{2,}$/.test($('email').value.trim())) b.push('Sprawdź adres e-mail.');
  if ($('telefon').value.replace(/\D/g, '').length < 9) b.push('Podaj numer telefonu.');
  if (!$('zgoda').checked) b.push('Zaakceptuj regulamin.');
  if (b.length) { $('err').textContent = b.join(' '); return; }
  $('send').disabled = true; $('send').textContent = 'Wysyłam…';
  try {
    const p = $('punkt').value.trim();
    const r = await fetch('/api/zamowienie', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pozycje: l, dostawa: ship(), punkt: p.replace(/^[^,\s]+/, (x) => x.toUpperCase()), imie: $('imie').value, email: $('email').value.trim(), telefon: $('telefon').value, uwagi: $('uwagi').value, zgoda: true, strona: $('strona').value }) });
    const o = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(o.blad || 'Zamówienie nie zostało wysłane. Spróbuj jeszcze raz albo napisz na Instagramie.');
    $('order').hidden = true; $('done').hidden = false;
    $('donetext').textContent = `Numer: ${o.nr}. Do zapłaty: ${o.razem}. ` + (o.potwierdzenie ? `Dane do płatności wysłaliśmy na ${$('email').value.trim()}.` : 'Nie udało się wysłać potwierdzenia, więc odezwiemy się do Ciebie z danymi do płatności.');
    $('done').focus(); $('done').scrollIntoView();
  } catch (x) { $('err').textContent = x instanceof TypeError ? 'Brak połączenia. Spróbuj jeszcze raz.' : x.message; }
  $('send').disabled = false; $('send').textContent = 'Zamawiam z obowiązkiem zapłaty';
}
fetch('/zamowienie/cennik.json').then((r) => r.json()).then((c) => {
  C = c; const k = new URLSearchParams(location.search).get('k');
  row(Object.hasOwn(C.koszulki, k) ? k : 'granat', true); sum();
  $('add').onclick = () => { row('granat'); sum(); }; $('find').onclick = find;
  $('zip').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); find(); } };
  $('order').addEventListener('change', sum); $('order').addEventListener('submit', send);
});
