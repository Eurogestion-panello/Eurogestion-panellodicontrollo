/* Pannello di controllo Eurogestion: tutti i saloni in una pagina.
   - si collega al progetto Firebase di ogni salone (config.js → SALONI) con lo stesso account Eurogestion;
   - mostra stato, numeri essenziali e il tasto per aprire il gestionale del salone;
   - "Servizio attivo / sospeso": scrive saloni/<salone>/servizio/stato (lo può fare solo chi ha eurogestion/<UID>).
     La sospensione ferma SOLO il gestionale del salone, non l'app dei clienti;
   - registro abbonamenti (solo promemoria dei pagamenti, che avvengono fuori dal pannello) nel progetto di Eurogestion. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, collection, query, where, orderBy, limit, getDocs, getCountFromServer } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const oggi = () => iso(new Date());
const dataIt = k => { if (!k) return '–'; const [y, m, d] = String(k).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const quando = ms => ms ? new Date(ms).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' }) : '–';
const euro = n => (Number(n) || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
const piuPeriodo = (k, piano) => { const d = new Date(k + 'T12:00:00'); if (piano === 'annuale') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return iso(d); };
const giorniA = k => Math.round((new Date(k + 'T12:00:00') - new Date(oggi() + 'T12:00:00')) / 864e5);

/* ---------- collegamenti Firebase ---------- */
const centraleOk = window.CENTRALE && !String(window.CENTRALE.apiKey).startsWith('DA-');
const C = centraleOk ? (() => { const a = initializeApp(window.CENTRALE, 'centrale'); return { auth: getAuth(a), db: getFirestore(a) }; })() : null;
const S = (window.SALONI || []).map(s => { const a = initializeApp(s.firebase, 'sal-' + s.id); return Object.assign({}, s, { auth: getAuth(a), db: getFirestore(a), dati: null, abb: null }); });
const tutti = () => S.map(s => s.auth).concat(C ? [C.auth] : []);

/* ---------- accesso: una sola email e password, valida in tutti i progetti ---------- */
let pronto = 0;
/* all'apertura aspetto che ogni progetto dica se c'è già un accesso salvato; dopo, l'accesso lo gestisce il tasto Entra */
tutti().forEach(a => onAuthStateChanged(a, () => { if (++pronto === tutti().length) aggiornaAccesso(); }));
function aggiornaAccesso() {
  const dentro = tutti().some(a => a.currentUser);
  $('attesa').hidden = true; $('login').hidden = dentro; $('app').hidden = !dentro;
  if (dentro) { const u = tutti().map(a => a.currentUser).find(Boolean); $('chi').textContent = u.email; carica(); }
}
$('lIn').onclick = async () => {
  const m = $('lMail').value.trim(), p = $('lPass').value; $('lErr').textContent = '';
  if (!m || !p) { $('lErr').textContent = 'Scrivi email e password.'; return; }
  $('lIn').disabled = true;
  const r = await Promise.allSettled(tutti().map(a => signInWithEmailAndPassword(a, m, p)));
  $('lIn').disabled = false; $('lPass').value = '';
  const ok = r.filter(x => x.status === 'fulfilled').length;
  if (!ok) { $('lErr').textContent = 'Email o password non corretti (o account non ancora creato nei progetti).'; return; }
  aggiornaAccesso();
};
$('lPass').onkeydown = e => { if (e.key === 'Enter') $('lIn').click(); };
$('esci').onclick = async () => { await Promise.allSettled(tutti().map(a => signOut(a))); location.reload(); };
$('aggiorna').onclick = () => carica();

/* ---------- dati di ogni salone (pochi documenti per salone, solo quando si apre o si aggiorna) ---------- */
async function caricaSalone(s) {
  const u = s.auth.currentUser, d = { errore: '' };
  if (!u) return Object.assign(d, { errore: 'Non collegato a questo progetto: esci e rientra (o l’account Eurogestion non esiste ancora qui).' });
  const base = ['saloni', s.salone];
  try {
    d.eg = (await getDoc(doc(s.db, ...base, 'eurogestion', u.uid))).exists();
    d.admin = (await getDoc(doc(s.db, ...base, 'admin', u.uid))).exists();
  } catch (e) { d.eg = false; d.admin = false; }
  if (!d.eg) return Object.assign(d, { errore: 'Permesso Eurogestion mancante: in questo progetto crea il documento saloni/' + s.salone + '/eurogestion/' + u.uid + ' e incolla le regole aggiornate.' });
  try { const st = await getDoc(doc(s.db, ...base, 'servizio', 'stato')); d.serv = st.exists() ? st.data() : { attivo: true }; } catch (e) { d.serv = null; d.errore = 'Non riesco a leggere lo stato del servizio: incolla le regole aggiornate in Firebase.'; }
  try { const sal = await getDoc(doc(s.db, ...base)); const x = sal.exists() ? sal.data() : {}; d.notifiche = !!(x.notifiche && x.notifiche.attive); d.nomeDb = x.nome || ''; } catch (e) {}
  const t = new Date(), ini = iso(new Date(t.getFullYear(), t.getMonth(), 1)), fin = iso(new Date(t.getFullYear(), t.getMonth() + 1, 0));
  const colP = collection(s.db, ...base, 'prenotazioni');
  try { d.mese = (await getCountFromServer(query(colP, where('data', '>=', ini), where('data', '<=', fin)))).data().count; } catch (e) { d.mese = null; }
  try { d.clienti = (await getCountFromServer(collection(s.db, ...base, 'clienti'))).data().count; } catch (e) { d.clienti = null; }
  try { const q = await getDocs(query(colP, orderBy('creata', 'desc'), limit(1))); d.ultima = q.empty ? null : q.docs[0].data().creata; } catch (e) { d.ultima = null; }
  return d;
}
async function caricaAbb() {
  if (!C || !C.auth.currentUser) return;
  await Promise.all(S.map(async s => { try { const x = await getDoc(doc(C.db, 'abbonamenti', s.id)); s.abb = x.exists() ? x.data() : {}; } catch (e) { s.abb = { errore: true }; } }));
}
async function carica() {
  $('lista').innerHTML = '<p class="hint">Carico i saloni…</p>';
  await Promise.all(S.map(async s => { s.dati = await caricaSalone(s); }).concat([caricaAbb()]));
  disegna();
}

/* ---------- disegno ---------- */
function statoAbb(a) {
  if (!C) return { cl: 'grigio', t: 'Registro abbonamenti spento (manca il progetto Eurogestion in config.js)' };
  if (!a || a.errore) return { cl: 'grigio', t: a && a.errore ? 'Registro non leggibile (regole del progetto Eurogestion?)' : '–' };
  if (!a.scadenza) return { cl: 'grigio', t: 'Abbonamento non impostato' };
  const g = giorniA(a.scadenza);
  if (g < 0) return { cl: 'rosso', t: `SCADUTO dal ${dataIt(a.scadenza)} (${-g} giorni)` };
  if (g <= 7) return { cl: 'giallo', t: `In scadenza il ${dataIt(a.scadenza)} (tra ${g} giorni)` };
  return { cl: 'verde', t: `Pagato fino al ${dataIt(a.scadenza)}` };
}
function disegna() {
  let att = 0, sosp = 0, scad = 0;
  $('lista').innerHTML = S.map(s => {
    const d = s.dati || {}, a = statoAbb(s.abb), sospeso = d.serv && d.serv.attivo === false;
    if (d.serv) sospeso ? sosp++ : att++;
    if (a.cl === 'rosso') scad++;
    const num = (v, t) => `<div class="num"><b>${v === null || v === undefined ? '–' : esc(v)}</b><span>${t}</span></div>`;
    return `<section class="card ${sospeso ? 'sosp' : ''}">
      <div class="testa"><div><h2>${esc(s.nome)}</h2><span class="hint">saloni/${esc(s.salone)} · ${esc(s.firebase.projectId)}</span></div>
        ${d.serv ? `<span class="pill ${sospeso ? 'rosso' : 'verde'}">${sospeso ? 'SOSPESO' : 'Attivo'}</span>` : ''}</div>
      ${d.errore ? `<p class="err">${esc(d.errore)}</p>` : ''}
      ${sospeso ? `<p class="hint">Sospeso il ${quando(d.serv.agg)}${d.serv.messaggio ? ' – “' + esc(d.serv.messaggio) + '”' : ''}</p>` : ''}
      <div class="nums">${num(d.mese, 'prenotazioni del mese')}${num(d.clienti, 'clienti registrati')}${num(d.ultima ? quando(d.ultima) : null, 'ultima prenotazione')}${num(d.notifiche === undefined ? null : d.notifiche ? 'accese' : 'spente', 'notifiche server')}</div>
      <div class="abb ${a.cl}"><b>Abbonamento:</b> ${esc(a.t)}${s.abb && s.abb.importo ? ` · ${euro(s.abb.importo)} ${esc(s.abb.piano || '')}` : ''}${s.abb && s.abb.note ? `<br><span class="hint">${esc(s.abb.note)}</span>` : ''}</div>
      <div class="tasti">
        <a class="bt" href="${esc(s.gestionale)}" target="_blank" rel="noopener">Apri gestionale</a>
        ${C ? `<button class="bt" data-abb="${esc(s.id)}">Abbonamento</button><button class="bt" data-pag="${esc(s.id)}">Registra pagamento</button>` : ''}
        ${d.serv && d.eg ? `<button class="bt ${sospeso ? 'pri' : 'peric'}" data-serv="${esc(s.id)}">${sospeso ? 'Riattiva servizio' : 'Sospendi servizio'}</button>` : ''}
      </div>
      ${d.eg && !d.admin ? '<p class="hint">Per entrare nel gestionale manca anche il documento admin/&lt;UID&gt; in questo progetto.</p>' : ''}
    </section>`;
  }).join('') || '<p class="hint">Nessun salone in config.js.</p>';
  $('riepilogo').textContent = `${S.length} saloni · ${att} attivi · ${sosp} sospesi · ${scad} abbonamenti scaduti`;
  document.querySelectorAll('[data-serv]').forEach(b => b.onclick = () => cambiaServizio(S.find(s => s.id === b.dataset.serv)));
  document.querySelectorAll('[data-abb]').forEach(b => b.onclick = () => modificaAbb(S.find(s => s.id === b.dataset.abb)));
  document.querySelectorAll('[data-pag]').forEach(b => b.onclick = () => registraPagamento(S.find(s => s.id === b.dataset.pag)));
}

/* ---------- finestre ---------- */
function finestra(html) {
  return new Promise(r => {
    const dl = $('dlg'); $('dlgIn').innerHTML = html + '<div class="tasti fine"><button class="bt" value="no">Annulla</button><button class="bt pri" value="si">Conferma</button></div>';
    dl.querySelectorAll('button[value]').forEach(b => b.onclick = e => { e.preventDefault(); const dati = {}; dl.querySelectorAll('[name]').forEach(i => { dati[i.name] = i.value; }); dl.close(); r(b.value === 'si' ? dati : null); });
    dl.showModal();
  });
}
async function cambiaServizio(s) {
  const sospeso = s.dati.serv.attivo === false, u = s.auth.currentUser;
  const r = sospeso
    ? await finestra(`<h3>Riattivare ${esc(s.nome)}?</h3><p>Il titolare potrà di nuovo usare il gestionale.</p>`)
    : await finestra(`<h3>Sospendere ${esc(s.nome)}?</h3><p>Il <b>gestionale</b> del salone si ferma (il titolare vede “Servizio sospeso”). L’<b>app dei clienti</b> continua a funzionare e i dati non si cancellano.</p>
        <p class="hint">Prima di sospendere, avvisa il salone per iscritto (condizioni del servizio, sez. 7).</p>
        <label>Messaggio per il titolare (facoltativo)<input name="messaggio" placeholder="Es. Abbonamento scaduto: contattaci per riattivare."></label>`);
  if (!r) return;
  try {
    await setDoc(doc(s.db, 'saloni', s.salone, 'servizio', 'stato'), { attivo: sospeso, messaggio: sospeso ? '' : (r.messaggio || '').trim(), agg: Date.now(), da: u.email });
    s.dati = await caricaSalone(s); disegna();
  } catch (e) { alert('Non riuscito: controlla che in questo progetto ci siano il permesso Eurogestion e le regole aggiornate.\n' + (e.code || e.message)); }
}
async function modificaAbb(s) {
  const a = s.abb || {};
  const r = await finestra(`<h3>Abbonamento – ${esc(s.nome)}</h3>
    <label>Piano<select name="piano"><option value="mensile" ${a.piano !== 'annuale' ? 'selected' : ''}>Mensile</option><option value="annuale" ${a.piano === 'annuale' ? 'selected' : ''}>Annuale</option></select></label>
    <label>Importo (€)<input name="importo" type="number" step="0.01" min="0" value="${esc(a.importo || '')}"></label>
    <label>Pagato fino al (scadenza)<input name="scadenza" type="date" value="${esc(a.scadenza || '')}"></label>
    <label>Note<input name="note" value="${esc(a.note || '')}" placeholder="Es. paga con bonifico il 5 del mese"></label>`);
  if (!r) return;
  const nuovo = Object.assign({}, a, { piano: r.piano, importo: Number(r.importo) || 0, scadenza: r.scadenza || '', note: r.note.trim(), agg: Date.now() });
  delete nuovo.errore;
  try { await setDoc(doc(C.db, 'abbonamenti', s.id), nuovo); s.abb = nuovo; disegna(); } catch (e) { alert('Non riuscito: ' + (e.code || e.message)); }
}
async function registraPagamento(s) {
  const a = s.abb || {}, piano = a.piano || 'mensile';
  const base = a.scadenza && a.scadenza > oggi() ? a.scadenza : oggi();
  const r = await finestra(`<h3>Pagamento ricevuto – ${esc(s.nome)}</h3>
    <p class="hint">Registra un pagamento già ricevuto (bonifico, contanti…): il pannello non incassa nulla.</p>
    <label>Data<input name="data" type="date" value="${oggi()}"></label>
    <label>Importo (€)<input name="importo" type="number" step="0.01" min="0" value="${esc(a.importo || '')}"></label>
    <label>Nuova scadenza<input name="scadenza" type="date" value="${piuPeriodo(base, piano)}"></label>
    <label>Nota<input name="nota" placeholder="Es. bonifico n. …"></label>`);
  if (!r) return;
  const pag = (a.pagamenti || []).concat({ data: r.data, importo: Number(r.importo) || 0, nota: r.nota.trim() }).slice(-60);
  const nuovo = Object.assign({}, a, { piano, scadenza: r.scadenza, pagamenti: pag, agg: Date.now() });
  delete nuovo.errore;
  try { await setDoc(doc(C.db, 'abbonamenti', s.id), nuovo); s.abb = nuovo; disegna(); } catch (e) { alert('Non riuscito: ' + (e.code || e.message)); }
}
