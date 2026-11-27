/* Pannello di controllo Eurogestion: tutti i saloni in una pagina.
   - si collega al progetto Firebase di ogni salone (config.js → SALONI) con lo stesso account Eurogestion;
   - mostra stato, numeri essenziali e il tasto per aprire il gestionale del salone;
   - "Servizio attivo / sospeso": scrive saloni/<salone>/servizio/stato (lo può fare solo chi ha eurogestion/<UID>).
     La sospensione ferma SOLO il gestionale del salone, non l'app dei clienti;
   - registro abbonamenti (solo promemoria dei pagamenti, che avvengono fuori dal pannello) nel progetto di Eurogestion. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, query, where, orderBy, limit, getDocs, getCountFromServer } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const oggi = () => iso(new Date());
const dataIt = k => { if (!k) return '–'; const [y, m, d] = String(k).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const quando = ms => ms ? new Date(ms).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' }) : '–';
const euro = n => (Number(n) || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
/* piani come sul sito eurogestionradix.it: 500 € + IVA all'anno, pagabili ogni mese, ogni sei mesi o in un'unica volta */
const PIANI = { mensile: { nome: 'Mensile', mesi: 1, importo: 41.67 }, semestrale: { nome: 'Semestrale', mesi: 6, importo: 250 }, annuale: { nome: 'Annuale', mesi: 12, importo: 500 } };
const piano = p => PIANI[p] || PIANI.mensile;
const piuPeriodo = (k, p) => { const d = new Date(k + 'T12:00:00'), g = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + piano(p).mesi); d.setDate(Math.min(g, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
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
  disegna(); caricaNovita();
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
      <div class="abb ${a.cl}"><b>Abbonamento:</b> ${esc(a.t)}${s.abb && s.abb.importo ? ` · ${euro(s.abb.importo)} + IVA · ${esc(piano(s.abb.piano).nome)}` : ''}${s.abb && s.abb.note ? `<br><span class="hint">${esc(s.abb.note)}</span>` : ''}</div>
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

/* ---------- copia dell'abbonamento nel progetto del salone: il titolare la vede nel suo gestionale (sezione Abbonamento).
   Solo piano, importo, scadenza e ultimo pagamento: le note restano solo nel pannello. ---------- */
async function copiaAlSalone(s, a) {
  const u = (a.pagamenti || []).slice(-1)[0] || null;
  try {
    await setDoc(doc(s.db, 'saloni', s.salone, 'servizio', 'abbonamento'), { piano: a.piano || 'mensile', importo: Number(a.importo) || 0, scadenza: a.scadenza || '', ultimoPagamento: u ? { data: u.data, importo: u.importo } : null, agg: Date.now() });
    return true;
  } catch (e) { alert('Registro salvato, ma non sono riuscito a copiarlo nel gestionale del salone (permesso Eurogestion o regole mancanti in quel progetto).'); return false; }
}

/* ---------- novità per tutti i gestionali (progetto Eurogestion, raccolta "novita": la leggono tutti i gestionali) ---------- */
let NOV = [];
async function caricaNovita() {
  if (!C || !C.auth.currentUser) { $('novita').hidden = true; return; }
  $('novita').hidden = false;
  try { const q = await getDocs(query(collection(C.db, 'novita'), orderBy('data', 'desc'), limit(30))); NOV = q.docs.map(d => Object.assign({ id: d.id }, d.data())); } catch (e) { NOV = null; }
  $('novLista').innerHTML = NOV === null ? '<p class="err">Non riesco a leggere le novità: incolla le regole aggiornate nel progetto eurogestion-panello.</p>'
    : NOV.length ? NOV.map(n => `<div class="nov"><div><span class="hint">${esc(new Date(n.data).toLocaleDateString('it-IT'))}</span> <b>${esc(n.titolo)}</b><p>${esc(n.testo)}</p></div><button class="bt peric" data-novdel="${esc(n.id)}">Elimina</button></div>`).join('')
    : '<p class="hint">Nessuna novità pubblicata.</p>';
  document.querySelectorAll('[data-novdel]').forEach(b => b.onclick = async () => {
    const n = NOV.find(x => x.id === b.dataset.novdel);
    if (!await finestra(`<h3>Eliminare questa novità?</h3><p><b>${esc(n.titolo)}</b></p><p class="hint">Sparisce da tutti i gestionali.</p>`)) return;
    try { await deleteDoc(doc(C.db, 'novita', n.id)); caricaNovita(); } catch (e) { alert('Non riuscito: ' + (e.code || e.message)); }
  });
}
$('novNuova').onclick = async () => {
  const r = await finestra(`<h3>Nuova novità per i gestionali</h3><p class="hint">La vedranno i titolari di tutti i saloni, nella sezione “Novità” del loro gestionale.</p>
    <label>Titolo<input name="titolo" placeholder="Es. Nuovi promemoria per i clienti"></label>
    <label>Testo<textarea name="testo" rows="5" placeholder="Cosa cambia e come si usa"></textarea></label>`);
  if (!r || !r.titolo.trim() || !r.testo.trim()) return;
  try { await addDoc(collection(C.db, 'novita'), { titolo: r.titolo.trim(), testo: r.testo.trim(), data: Date.now() }); caricaNovita(); } catch (e) { alert('Non riuscito: ' + (e.code || e.message)); }
};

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
  const att = PIANI[a.piano] ? a.piano : 'mensile';
  const pr = finestra(`<h3>Abbonamento – ${esc(s.nome)}</h3>
    <label>Piano (rata)<select name="piano">${Object.entries(PIANI).map(([k, v]) => `<option value="${k}" ${k === att ? 'selected' : ''}>${v.nome} – ${euro(v.importo)} + IVA</option>`).join('')}</select></label>
    <label>Importo della rata (€ + IVA)<input name="importo" type="number" step="0.01" min="0" value="${esc(a.importo || piano(att).importo)}"></label>
    <label>Pagato fino al (scadenza)<input name="scadenza" type="date" value="${esc(a.scadenza || '')}"></label>
    <label>Note<input name="note" value="${esc(a.note || '')}" placeholder="Es. paga con bonifico il 5 del mese"></label>`);
  /* cambiando piano propongo l'importo del sito (si può sempre correggere) */
  const sel = $('dlgIn').querySelector('[name=piano]'), imp = $('dlgIn').querySelector('[name=importo]');
  sel.onchange = () => { imp.value = piano(sel.value).importo; };
  const r = await pr;
  if (!r) return;
  const nuovo = Object.assign({}, a, { piano: r.piano, importo: Number(r.importo) || 0, scadenza: r.scadenza || '', note: r.note.trim(), agg: Date.now() });
  delete nuovo.errore;
  try { await setDoc(doc(C.db, 'abbonamenti', s.id), nuovo); s.abb = nuovo; disegna(); } catch (e) { alert('Non riuscito: ' + (e.code || e.message)); return; }
  await copiaAlSalone(s, nuovo);
}
async function registraPagamento(s) {
  const a = s.abb || {}, pi = PIANI[a.piano] ? a.piano : 'mensile';
  const base = a.scadenza && a.scadenza > oggi() ? a.scadenza : oggi();
  const r = await finestra(`<h3>Pagamento ricevuto – ${esc(s.nome)}</h3>
    <p class="hint">Registra un pagamento già ricevuto (bonifico, contanti…): il pannello non incassa nulla.</p>
    <label>Data<input name="data" type="date" value="${oggi()}"></label>
    <label>Importo (€ + IVA)<input name="importo" type="number" step="0.01" min="0" value="${esc(a.importo || piano(pi).importo)}"></label>
    <label>Nuova scadenza<input name="scadenza" type="date" value="${piuPeriodo(base, pi)}"></label>
    <label>Nota<input name="nota" placeholder="Es. bonifico n. …"></label>`);
  if (!r) return;
  const pag = (a.pagamenti || []).concat({ data: r.data, importo: Number(r.importo) || 0, nota: r.nota.trim() }).slice(-60);
  const nuovo = Object.assign({}, a, { piano: pi, scadenza: r.scadenza, pagamenti: pag, agg: Date.now() });
  delete nuovo.errore;
  try { await setDoc(doc(C.db, 'abbonamenti', s.id), nuovo); s.abb = nuovo; disegna(); } catch (e) { alert('Non riuscito: ' + (e.code || e.message)); return; }
  await copiaAlSalone(s, nuovo);
}
