# Pannello di controllo Eurogestion – Guida passo passo

Indirizzo del pannello: **https://eurogestion-panello.github.io/Eurogestion-panellodicontrollo/**

Il pannello mostra in una sola pagina **tutti i saloni** del servizio Radix Salon. Per ogni salone vedi:
- lo stato del servizio: **Attivo** o **SOSPESO**;
- prenotazioni del mese, clienti registrati, ultima prenotazione, notifiche del server accese o spente;
- l'**abbonamento**: pagato, in scadenza (entro 7 giorni) o **scaduto**.

E puoi:
- **aprire il gestionale** del salone (per aiutare il titolare);
- **sospendere o riattivare** il servizio;
- **registrare** abbonamenti e pagamenti ricevuti.

> **Importante**
> - "Sospendi servizio" ferma **solo il gestionale** del salone. **L'app dei clienti continua a funzionare** e nessun dato viene cancellato.
> - Gli abbonamenti **non si pagano dal pannello**: il salone paga come d'accordo (bonifico, contanti…) e tu nel pannello segni solo la scadenza e il pagamento ricevuto.
> - **Prima di sospendere**, avvisa il salone per iscritto (email o PEC) dando un termine per pagare: lo prevedono le condizioni del servizio (sezione 7).

---

## 0. Installare il pannello come app
Il pannello è un'app web (PWA) con l'icona Eurogestion: si installa senza store.
- **Android (Chrome)**: apri l'indirizzo → menu ⋮ → **Installa app** (o "Aggiungi a schermata Home").
- **iPhone (Safari)**: apri l'indirizzo → tasto **Condividi** → **Aggiungi alla schermata Home**.
- **Computer (Chrome o Edge)**: apri l'indirizzo → icona **Installa** nella barra dell'indirizzo.
Gli aggiornamenti arrivano da soli: ogni volta che lo apri con internet usa l'ultima versione pubblicata.

## 1. Come si entra
1. Apri l'indirizzo del pannello.
2. Scrivi **la tua email e la tua password Eurogestion** e premi **Entra**.
3. Il pannello entra da solo in tutti i progetti dei saloni con la stessa email e password.

> La password deve essere **uguale in tutti i progetti** (Eurogestion e ogni salone). Se in un progetto è diversa, la scheda di quel salone dice "Non collegato a questo progetto".
> Se cambi la password, cambiala **in tutti i progetti** (Firebase → Authentication → Utenti → tre puntini → Reimposta password).

---

## 2. Uso di tutti i giorni

### Sospendere un salone (es. abbonamento non pagato)
1. Avvisa prima il salone per iscritto.
2. Nella scheda del salone premi **Sospendi servizio**.
3. Scrivi un messaggio per il titolare (facoltativo), es. *"Abbonamento scaduto: contattaci per riattivare"*.
4. Premi **Conferma**. La scheda diventa rossa con scritto **SOSPESO**.

Cosa vede il titolare: aprendo il gestionale trova la schermata **"Servizio sospeso"**, con il tuo messaggio e l'email di Eurogestion. Non può modificare nulla (lo impediscono le regole di Firebase, non solo la schermata).
Cosa vedi tu se apri il suo gestionale: lavori normalmente, con un avviso rosso in alto.

### Riattivare un salone
1. Nella scheda premi **Riattiva servizio** → **Conferma**.
2. Il titolare può subito tornare a lavorare (se ha il gestionale aperto, si sblocca da solo).

### Impostare l'abbonamento di un salone
1. Premi **Abbonamento**.
2. Scegli il **piano**, cioè ogni quanto paga il salone (come sul sito: 500 € + IVA all'anno):
   - **Mensile**: 12 rate da 41,67 € + IVA;
   - **Semestrale**: 2 rate da 250 € + IVA;
   - **Annuale**: un'unica rata da 500 € + IVA.
   Il pannello propone l'importo della rata (puoi correggerlo), poi imposti la data **"pagato fino al"** e una nota (es. "bonifico il 5 del mese").
3. **Conferma**.

### Registrare un pagamento ricevuto
1. Premi **Registra pagamento**.
2. Controlla data, importo e **nuova scadenza** (il pannello la propone già: +1 mese, +6 mesi o +1 anno secondo il piano).
3. Aggiungi una nota se vuoi (es. numero del bonifico) → **Conferma**.

### Cosa vede il titolare dell'abbonamento
Ogni volta che premi **Conferma** in "Abbonamento" o "Registra pagamento", il pannello copia nel progetto del salone una sintesi:
piano, importo, scadenza e ultimo pagamento (le **note restano solo tue**). Il titolare la vede nel suo gestionale:
- sezione **Abbonamento** (menu in basso): stato, "attivo fino al", piano e importo, ultimo pagamento ricevuto;
- un **avviso in alto** quando mancano 7 giorni o meno alla scadenza (giallo) o quando è scaduto (rosso).

### Novità per i gestionali
In fondo al pannello c'è il riquadro **"Novità per i gestionali"**.
1. Premi **Nuova novità**, scrivi titolo e testo (es. cosa cambia e come si usa) → **Conferma**.
2. La novità compare subito nel gestionale di **tutti i saloni**, sezione **Novità**, con un pallino col numero delle novità non lette
   (il pallino sparisce quando il titolare apre la sezione).
3. Per toglierla premi **Elimina**: sparisce da tutti i gestionali.

### Colori dell'abbonamento
- **Verde**: pagato.
- **Giallo**: scade entro 7 giorni.
- **Rosso**: scaduto (con i giorni di ritardo).

### Aggiornare i numeri
Il pannello legge i dati quando lo apri. Per rileggerli premi **Aggiorna**.

---

## 3. Preparazione (già fatta per Eurogestion e Radici)

### Parte A – Progetto Firebase di Eurogestion (una volta sola) ✅
Progetto: **eurogestion-panello**. Contiene il registro degli abbonamenti.
1. Progetto creato e app Web aggiunta (configurazione già nel file `config.js` del pannello).
2. **Authentication** → Metodo di accesso → **Email/password** attivo → utente Eurogestion creato.
3. **Firestore** creato in Europa, in modalità produzione.
4. **Regole**: quelle del file `regole-progetto-eurogestion.rules`, cioè:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       function eurogestion() {
         return request.auth != null &&
           exists(/databases/$(database)/documents/staff/$(request.auth.uid));
       }
       match /staff/{uid} {
         allow read: if request.auth != null && request.auth.uid == uid;
       }
       match /abbonamenti/{id} {
         allow read, write: if eurogestion();
       }
       match /novita/{id} {
         allow read: if true;
         allow write: if eurogestion();
       }
     }
   }
   ```
5. Documento **`staff/<UID>`** creato (UID dell'utente Eurogestion *in questo progetto*).
6. **Authentication → Impostazioni → Domini autorizzati**: `eurogestion-panello.github.io`.

### Parte B – In ogni progetto dei saloni (per Radici: `radici-app`)
1. **Authentication → Utenti → Aggiungi utente**: stessa email e password di Eurogestion.
   Copia l'**UID** di questo utente (è diverso in ogni progetto).
2. **Firestore → Dati → saloni → `<salone>` → admin → Aggiungi documento**: ID = l'UID, un campo qualsiasi
   (es. `nome` = `Eurogestion`). Serve per aprire il gestionale del salone e leggere i numeri.
3. **Firestore → Dati → saloni → `<salone>` → Avvia raccolta** `eurogestion` → documento con ID = lo stesso UID,
   un campo qualsiasi. È il permesso per sospendere e riattivare.
   > Attenzione: questo permesso va dato **solo all'account Eurogestion**, mai all'account del titolare
   > (altrimenti potrebbe riattivarsi da solo).
4. **Firestore → Regole**: prima copia le regole attuali in un blocco note (per sicurezza), poi incolla quelle
   del file `regole-saloni.rules` e premi **Pubblica**.
5. **Authentication → Impostazioni → Domini autorizzati → Aggiungi dominio**: `eurogestion-panello.github.io`.

Stato Radici: **tutti i passi fatti**; pannello provato con i dati veri il 27/11/2026.

---

## 4. Aggiungere un nuovo salone al pannello
1. Fai la **Parte B** nel progetto Firebase del nuovo salone.
   - Se il progetto è su un altro account Google, puoi entrare tu con quell'account (icona profilo → cambia account),
     oppure farti invitare: Impostazioni progetto → Utenti e autorizzazioni → Aggiungi membro (ruolo Proprietario o Editor).
2. Chiedi a Claude di **aggiungere il salone all'elenco** del pannello (file `config.js`): bastano il nome del salone,
   il codice del negozio (`salone` in `config.js` dell'app) e l'indirizzo del suo gestionale. La configurazione web
   di Firebase è già nel `config.js` dell'app.
3. Pubblica e apri il pannello: compare la nuova scheda.

---

## 5. Problemi frequenti
| Messaggio nella scheda | Cosa fare |
|---|---|
| "Non collegato a questo progetto" | La password in quel progetto è diversa, o l'utente Eurogestion non esiste lì. Esci e rientra; se continua, controlla Authentication di quel progetto. |
| "Permesso Eurogestion mancante" | Manca il documento `saloni/<salone>/eurogestion/<UID>` (Parte B, passo 3) o le regole non sono aggiornate. |
| "Non riesco a leggere lo stato del servizio" | Incolla le regole aggiornate (`regole-saloni.rules`) in quel progetto. |
| "Per entrare nel gestionale manca anche il documento admin" | Manca `saloni/<salone>/admin/<UID>` (Parte B, passo 2). |
| "Registro non leggibile" | Nel progetto eurogestion-panello mancano le regole o il documento `staff/<UID>`. |
| La pagina di accesso dà errore di dominio | Manca `eurogestion-panello.github.io` nei Domini autorizzati di quel progetto. |

---

## 6. Sicurezza
- Nel repository (pubblico) ci sono solo dati **non segreti**: le configurazioni web di Firebase finiscono comunque nei siti delle app.
- La sicurezza la fanno le **regole di Firebase**: solo chi ha il documento `eurogestion/<UID>` può sospendere o riattivare;
  solo chi ha `staff/<UID>` legge e scrive il registro abbonamenti.
- **Password: mai scriverle nel repository, nei file o nelle chat.**

## 7. File del repository
| File | A cosa serve |
|---|---|
| `index.html`, `pannello.js` | Il pannello (pubblicato con GitHub Pages dal ramo `main`). |
| `config.js` | Progetto Eurogestion (`CENTRALE`) ed elenco dei saloni (`SALONI`). |
| `regole-progetto-eurogestion.rules` | Regole Firestore del progetto eurogestion-panello. |
| `regole-saloni.rules` | Regole Firestore da incollare nel progetto di ogni salone. |
| `manifest.webmanifest`, `sw.js`, icone `*.png` | Rendono il pannello installabile come app (PWA) con l'icona Eurogestion. |
| `GUIDA.md` | Questa guida. |
