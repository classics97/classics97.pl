// Przyjmuje zamówienie, liczy cenę po stronie serwera i wysyła dwa e-maile: do sprzedawczyni i do klienta.
// Ustawienia wpisuje właścicielka w panelu Netlify (Environment variables), nigdy w tym pliku:
//   GMAIL_USER, GMAIL_APP_PASSWORD, KONTO, KONTO_NAZWA, BLIK_TEL, ADRES
import nodemailer from 'nodemailer';
import { randomInt } from 'node:crypto';
import cennik from '../../zamowienie/cennik.json' with { type: 'json' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const txt = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');
const zl = (gr) => (gr / 100).toFixed(2).replace('.', ',') + ' zł';
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export function sprawdz(d) {
  const bledy = [];
  const pozycje = [];
  const lista = Array.isArray(d?.pozycje) ? d.pozycje.slice(0, 20) : [];
  for (const p of lista) {
    const k = Object.hasOwn(cennik.koszulki, p?.id) ? cennik.koszulki[p.id] : null;
    const ile = Number(p?.ile);
    if (!k || !cennik.rozmiary.includes(p?.rozmiar) || !Number.isInteger(ile) || ile < 1 || ile > 10) { bledy.push('Sprawdź koszulki i rozmiary.'); break; }
    pozycje.push({ nazwa: k[0], rozmiar: p.rozmiar, ile, kwota: Math.round(k[1] * 100) * ile });
  }
  if (!lista.length) bledy.push('Dodaj przynajmniej jedną koszulkę.');
  const k = { imie: txt(d?.imie, 80), email: txt(d?.email, 120), telefon: txt(d?.telefon, 20), uwagi: txt(d?.uwagi, 500) };
  if (k.imie.length < 3) bledy.push('Podaj imię i nazwisko.');
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(k.email)) bledy.push('Sprawdź adres e-mail.');
  if (k.telefon.replace(/\D/g, '').length < 9) bledy.push('Podaj numer telefonu.');
  const dostawa = ['paczkomat', 'odbior'].includes(d?.dostawa) ? d.dostawa : null;
  const punkt = txt(d?.punkt, 160);
  if (!dostawa) bledy.push('Wybierz dostawę.');
  if (dostawa === 'paczkomat' && !/^[A-Z]{3}[A-Z0-9-]{2,12}/.test(punkt)) bledy.push('Wybierz Paczkomat.');
  if (d?.zgoda !== true) bledy.push('Zaakceptuj regulamin.');
  const towar = pozycje.reduce((s, p) => s + p.kwota, 0);
  const koszt = dostawa === 'paczkomat' && towar < cennik.dostawa.gratisOd * 100 ? Math.round(cennik.dostawa.paczkomat * 100) : 0;
  return { bledy, z: { pozycje, ...k, dostawa, punkt, towar, koszt, razem: towar + koszt } };
}

export function listy(z, nr, env) {
  const jak = z.dostawa === 'paczkomat' ? `Paczkomat ${z.punkt}` : 'Odbiór osobisty we Wrocławiu';
  const wiersze = [...z.pozycje.map((p) => [`${p.nazwa}, rozmiar ${p.rozmiar}, ${p.ile} szt.`, zl(p.kwota)]), [jak, z.koszt ? zl(z.koszt) : '0 zł'], ['Razem do zapłaty', zl(z.razem)]];
  const tabela = wiersze.map((w) => `<tr><td style="padding:6px 16px 6px 0">${esc(w[0])}</td><td style="padding:6px 0;text-align:right;white-space:nowrap"><b>${esc(w[1])}</b></td></tr>`).join('');
  const plac = [];
  if (env.BLIK_TEL) plac.push(`BLIK na telefon: ${env.BLIK_TEL}`);
  if (env.KONTO) plac.push(`Przelew na konto: ${env.KONTO}${env.KONTO_NAZWA ? ` (${env.KONTO_NAZWA})` : ''}`);
  const platnosc = plac.length ? [...plac, `Tytuł: ${nr}`] : ['Dane do płatności wyślemy w osobnej wiadomości.'];
  const sprzedawca = `Sprzedawca: Anna Kasyk, ${env.ADRES}, classics97@gmail.com`;
  const o = (h, body) => `<div style="font:16px/1.5 Arial,sans-serif;color:#211819;max-width:560px"><h1 style="font:28px Georgia,serif">${h}</h1>${body}</div>`;
  const tekst = wiersze.map((w) => `${w[0]}: ${w[1]}`).join('\n');
  const klient = {
    subject: `Classics97: zamówienie ${nr}`,
    text: `Hej ${z.imie}, mamy Twoje zamówienie ${nr}.\n\n${tekst}\n\nJak zapłacić (masz 24 godziny):\n${platnosc.join('\n')}\n\nWyślemy w ciągu 24 godzin od wpłaty, w dni robocze.\n\nMasz 14 dni na zwrot od otrzymania paczki, bez podawania przyczyny. Wzór i zasady: https://classics97.pl/zwroty/\nRegulamin: https://classics97.pl/regulamin/\n\n${sprzedawca}`,
    html: o('Mamy Twoje zamówienie', `<p>Hej ${esc(z.imie)}, dzięki! Numer zamówienia: <b>${nr}</b></p><table style="border-collapse:collapse;width:100%">${tabela}</table><h2 style="font:22px Georgia,serif">Jak zapłacić</h2><p>${platnosc.map(esc).join('<br>')}</p><p>Na wpłatę czekamy 24 godziny. Wyślemy w ciągu 24 godzin od wpłaty, w dni robocze.</p><p>Masz 14 dni na zwrot od otrzymania paczki, bez podawania przyczyny. <a href="https://classics97.pl/zwroty/">Wzór i zasady zwrotu</a>, <a href="https://classics97.pl/regulamin/">regulamin</a>.</p><p style="font-size:13px">${esc(sprzedawca)}</p>`),
  };
  const dane = [z.imie, z.email, `tel. ${z.telefon}`, jak, z.uwagi && `Uwagi: ${z.uwagi}`].filter(Boolean);
  const ania = {
    subject: `Nowe zamówienie ${nr}: ${zl(z.razem)}`,
    text: `${tekst}\n\n${dane.join('\n')}\n\nCzekaj na wpłatę z tytułem ${nr}, potem spakuj i wyślij.`,
    html: o(`Nowe zamówienie ${nr}`, `<table style="border-collapse:collapse;width:100%">${tabela}</table><p>${dane.map(esc).join('<br>')}</p><p>Czekaj na wpłatę z tytułem <b>${nr}</b>, potem spakuj i wyślij. Odpowiedz na ten e-mail, żeby napisać do klienta.</p>`),
  };
  return { klient, ania };
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { blad: 'Niedozwolona metoda.' });
  const env = process.env;
  if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD || !env.ADRES) return json(503, { blad: 'Zamówienia przez stronę jeszcze nie działają. Napisz do nas na Instagramie.' });
  const surowe = await req.text();
  if (surowe.length > 10000) return json(413, { blad: 'Zamówienie jest za długie.' });
  let d;
  try { d = JSON.parse(surowe); } catch { return json(400, { blad: 'Nie udało się odczytać zamówienia.' }); }
  if (d?.strona) return json(200, { nr: 'OK' }); // pułapka na boty
  const { bledy, z } = sprawdz(d);
  if (bledy.length) return json(400, { blad: bledy.join(' ') });
  const nr = 'C97-' + new Date().toISOString().slice(2, 10).replaceAll('-', '') + '-' + String(randomInt(1000, 10000));
  const poczta = nodemailer.createTransport({
    host: env.SMTP_HOST || 'smtp.gmail.com', port: Number(env.SMTP_PORT || 465), secure: env.SMTP_SECURE !== 'nie',
    auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD }, connectionTimeout: 6000,
  });
  const { klient, ania } = listy(z, nr, env);
  const from = { name: 'Classics97', address: env.GMAIL_USER };
  try { await poczta.sendMail({ from, to: env.GMAIL_USER, replyTo: { name: z.imie, address: z.email }, ...ania }); }
  catch (e) { console.error('Nie wysłano zamówienia', nr, e.code); return json(502, { blad: 'Zamówienie nie zostało wysłane. Spróbuj jeszcze raz albo napisz na Instagramie.' }); }
  let potwierdzenie = true;
  try { await poczta.sendMail({ from, to: { name: z.imie, address: z.email }, ...klient }); } catch (e) { potwierdzenie = false; console.error('Bez potwierdzenia', nr, e.code); }
  return json(200, { nr, razem: zl(z.razem), potwierdzenie });
};

export const config = { path: '/api/zamowienie', rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
