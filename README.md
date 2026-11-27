# Pannello di controllo Eurogestion

Un'unica pagina con tutti i saloni del servizio Radix Salon: stato, numeri essenziali, apertura del gestionale,
**sospensione del servizio** (ferma solo il gestionale del salone, non l'app dei clienti) e **registro abbonamenti**
(solo promemoria: i pagamenti avvengono fuori dal pannello).

## File
- `index.html`, `pannello.js`: il pannello (sito statico, GitHub Pages: Settings → Pages → `main` / root).
- `config.js`: progetto Firebase di Eurogestion (`CENTRALE`) e elenco dei saloni (`SALONI`). Nessun segreto.
- `regole-progetto-eurogestion.rules`: regole Firestore del progetto di Eurogestion.
- `regole-saloni.rules`: regole Firestore da incollare nel progetto di ogni salone.
- `GUIDA.md`: guida passo passo completa.

## Come funziona l'accesso
Si entra con **una sola email e password**: il pannello accede con quelle a ogni progetto Firebase dell'elenco.
L'account va creato con la stessa email e password in **ogni** progetto (Authentication → Utenti).

### Progetto di Eurogestion (una volta sola)
1. Crea il progetto, aggiungi un'app Web e copia la configurazione in `config.js` → `CENTRALE`.
2. Authentication: attiva Email/password e crea l'account Eurogestion. Copia l'UID.
3. Firestore: crea il database (Europa), incolla `regole-progetto-eurogestion.rules`, crea il documento `staff/<UID>`.
4. Authentication → Impostazioni → Domini autorizzati: aggiungi il dominio del pannello (es. `eurogestion-panello.github.io`).

### In ogni progetto dei saloni
1. Authentication → Utenti → Aggiungi utente: stessa email e password di Eurogestion. Copia l'UID (è diverso in ogni progetto).
2. Firestore: crea `saloni/<salone>/admin/<UID>` (per aprire il gestionale e leggere i dati) e `saloni/<salone>/eurogestion/<UID>`
   (permesso di sospendere/riattivare). In entrambi basta un campo, es. `nome: "Eurogestion"`.
3. Firestore → Regole: incolla le regole aggiornate del gestionale del salone (`firestore.rules`, con `eurogestion()` e `servizio/stato`).
4. Authentication → Impostazioni → Domini autorizzati: aggiungi il dominio del pannello.
5. Aggiungi il salone in `config.js` → `SALONI`.

## Sospensione del servizio
Il pannello scrive `saloni/<salone>/servizio/stato` = `{ attivo: false, messaggio, agg, da }`. Il gestionale del salone mostra
"Servizio sospeso" con il contatto di Eurogestion; le regole impediscono al titolare di modificare dati finché è sospeso.
I clienti dell'app non sono toccati. Prima di sospendere, avvisare per iscritto (condizioni del servizio, sezione 7).
