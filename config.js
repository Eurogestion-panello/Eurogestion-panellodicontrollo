/* =====================================================================
   PANNELLO DI CONTROLLO EUROGESTION – impostazioni.
   Qui ci sono solo dati NON segreti (le configurazioni web di Firebase finiscono
   comunque nei siti delle app). La sicurezza la fanno le regole di Firestore:
   nei progetti dei saloni serve il documento saloni/<salone>/eurogestion/<UID>.
   Password e chiavi non vanno MAI scritte qui (il repository è pubblico).
   ===================================================================== */

/* Progetto Firebase di Eurogestion (registro abbonamenti). Console Firebase → progetto del pannello →
   ⚙ Impostazioni progetto → Le tue app → app Web → Configurazione. Finché è 'DA-COMPILARE' il registro è spento. */
window.CENTRALE = {
  apiKey: 'AIzaSyDDU5scVpR5s_IXPm4C2wKBpjfyo17uAOA',
  authDomain: 'eurogestion-panello.firebaseapp.com',
  projectId: 'eurogestion-panello',
  storageBucket: 'eurogestion-panello.firebasestorage.app',
  messagingSenderId: '10428889246',
  appId: '1:10428889246:web:6a6163c6745bc6e554638f'
};

/* Elenco dei saloni. Per aggiungerne uno: copia un blocco e cambia i valori (li trovi in config.js dell'app del salone).
   - id:          nome breve, senza spazi (serve al registro abbonamenti)
   - salone:      il codice del negozio in Firebase (saloni/<salone>) = APP.salone
   - gestionale:  indirizzo del gestionale del salone
   - firebase:    la configurazione web del progetto Firebase del salone */
window.SALONI = [
  {
    id: 'radici',
    nome: 'Radici – Ambito Hair Studio',
    salone: 'radici',
    gestionale: 'https://radici-app.github.io/Radici-app/',
    firebase: { apiKey: 'AIzaSyCUhd6pXSheUQ6gPhT5OfvprM5dYI2uxz4', authDomain: 'radici-app.firebaseapp.com', projectId: 'radici-app', storageBucket: 'radici-app.firebasestorage.app', messagingSenderId: '602201707324', appId: '1:602201707324:web:88d8681280de279b81c439' }
  }
];
