/*!
 * Prenotazione Laboratorio Multimediale — Liceo di Follonica
 * © 2026 Nicola Cantalupo — https://github.com/nicovoni/nicovoni.github.io
 * Licenza MIT: puoi riutilizzare e modificare questo file mantenendo
 * questo avviso di copyright. Vedi il file LICENSE.
 */

// VERSIONE DI PROVA (labmultiv2.html). Copia autonoma di btnscript.js: non dipende da btnscript.js.
// Differenze: una sola settimana visibile con frecce e "Oggi" (desktop), 7ª ora come le altre ore.

(function () {

  // ---------------------------------------------------------------------------
  // Dialog inline — sostituisce il confirm() nativo del browser,
  // che può essere bloccato silenziosamente da policy di dominio o iframe.
  // Iniettato una volta sola nel DOM al primo utilizzo.
  // ---------------------------------------------------------------------------
  var dialogIniettato = false;

  function iniettatDialog() {
    if (dialogIniettato) return;
    dialogIniettato = true;

    // Overlay + dialog
    var overlay = document.createElement('div');
    overlay.id = 'prenota-overlay';
    overlay.innerHTML = [
      '<div id="prenota-dialog" role="dialog" aria-modal="true" aria-labelledby="prenota-titolo">',
      '  <div id="prenota-icon">📅</div>',
      '  <div id="prenota-titolo">Conferma prenotazione</div>',
      '  <div id="prenota-dettagli"></div>',
      '  <div id="prenota-avviso" hidden></div>',
      '  <div id="prenota-azioni">',
      '    <button id="prenota-btn-annulla" type="button">Annulla</button>',
      '    <button id="prenota-btn-conferma" type="button">Prenota</button>',
      '  </div>',
      '</div>'
    ].join('');

    document.body.appendChild(overlay);

    // Stili iniettati inline così non dipendono dall'ordine di caricamento del CSS
    var style = document.createElement('style');
    style.textContent = [
      '#prenota-overlay {',
      '  position: fixed; inset: 0;',
      '  background: rgba(0,0,0,0.45);',
      '  display: flex; align-items: center; justify-content: center;',
      '  z-index: 9999;',
      '  opacity: 0; visibility: hidden;',
      '  transition: opacity 0.2s ease, visibility 0s linear 0.2s;',
      '  padding: 16px;',
      '}',
      '#prenota-overlay.aperto {',
      '  opacity: 1; visibility: visible;',
      '  transition: opacity 0.2s ease;',
      '}',
      '#prenota-dialog {',
      '  background: var(--bg-alt, #fff);',
      '  border: 1px solid var(--border, #e5e7eb);',
      '  border-radius: var(--radius, 12px);',
      '  box-shadow: var(--shadow-lg, 0 8px 32px rgba(0,0,0,0.15));',
      '  padding: 28px 28px 24px;',
      '  width: 100%; max-width: 340px;',
      '  text-align: center;',
      '  transform: translateY(8px);',
      '  transition: transform 0.2s ease;',
      '}',
      '#prenota-overlay.aperto #prenota-dialog {',
      '  transform: translateY(0);',
      '}',
      '#prenota-icon {',
      '  font-size: 32px; margin-bottom: 10px;',
      '}',
      '#prenota-titolo {',
      '  font-family: var(--font, inherit);',
      '  font-size: 16px; font-weight: 700;',
      '  color: var(--text, #111827);',
      '  margin-bottom: 8px;',
      '}',
      '#prenota-dettagli {',
      '  font-size: 14px;',
      '  color: var(--text-muted, #6b7280);',
      '  line-height: 1.6;',
      '  margin-bottom: 22px;',
      '}',
      '#prenota-avviso {',
      '  font-size: 13px; line-height: 1.5;',
      '  color: var(--ambra, #d97706);',
      '  background: rgba(217,119,6,0.12);',
      '  border: 1px solid rgba(217,119,6,0.35);',
      '  border-radius: var(--radius-sm, 8px);',
      '  padding: 8px 10px; margin: -8px 0 18px;',
      '}',
      '#prenota-avviso[hidden] { display: none; }',
      '#prenota-dettagli strong {',
      '  color: var(--text, #111827);',
      '  font-weight: 600;',
      '}',
      '#prenota-azioni {',
      '  display: flex; gap: 10px;',
      '}',
      '#prenota-btn-annulla {',
      '  flex: 1; padding: 10px;',
      '  background: var(--bg, #f3f4f6);',
      '  border: 1px solid var(--border, #e5e7eb);',
      '  border-radius: var(--radius-sm, 8px);',
      '  font-size: 14px; font-weight: 600;',
      '  color: var(--text-muted, #6b7280);',
      '  cursor: pointer;',
      '  font-family: inherit;',
      '}',
      '#prenota-btn-conferma {',
      '  flex: 1; padding: 10px;',
      '  background: var(--primary, #1a56db);',
      '  border: none;',
      '  border-radius: var(--radius-sm, 8px);',
      '  font-size: 14px; font-weight: 600;',
      '  color: #fff;',
      '  cursor: pointer;',
      '  font-family: inherit;',
      '}',
    ].join('\n');
    document.head.appendChild(style);

    // Chiudi cliccando l'overlay fuori dal dialog
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) chiudiDialog();
    });

    // Chiudi con Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') chiudiDialog();
    });
  }

  function apriDialog(slotOra, slotData, provvisoria, onConferma) {
    iniettatDialog();
    var avviso = document.getElementById('prenota-avviso');
    avviso.hidden = !provvisoria;
    avviso.textContent = provvisoria
      ? 'Attenzione: l\u2019orario di questa settimana non è definitivo e potrebbe cambiare. Verifica la prenotazione quando esce il nuovo orario.'
      : '';
    document.getElementById('prenota-dettagli').innerHTML =
      '<strong>' + sanitizeInput(slotOra) + 'ª ora</strong> del <strong>' + sanitizeInput(slotData) + '</strong>';

    var overlay  = document.getElementById('prenota-overlay');
    var btnConf  = document.getElementById('prenota-btn-conferma');
    var btnAnn   = document.getElementById('prenota-btn-annulla');

    // Rimuovi listener precedenti clonando i bottoni
    var nuovoBtnConf = btnConf.cloneNode(true);
    var nuovoBtnAnn  = btnAnn.cloneNode(true);
    btnConf.parentNode.replaceChild(nuovoBtnConf, btnConf);
    btnAnn.parentNode.replaceChild(nuovoBtnAnn, btnAnn);

    nuovoBtnConf.addEventListener('click', function () {
      chiudiDialog();
      onConferma();
    });
    nuovoBtnAnn.addEventListener('click', chiudiDialog);

    overlay.classList.add('aperto');
    nuovoBtnConf.focus();
  }

  function chiudiDialog() {
    var overlay = document.getElementById('prenota-overlay');
    if (overlay) overlay.classList.remove('aperto');
  }

  // ---------------------------------------------------------------------------
  // btnprenota — chiamata dal onclick="btnprenota(this)" nelle celle
  // ---------------------------------------------------------------------------
  function btnprenota(button) {
    try {
      if (!button || !button.parentNode) {
        throw new Error("Elemento pulsante non valido o mancante.");
      }

      var cella    = button.parentNode;
      var slotOra  = cella.getAttribute("slotora");
      var slotData = cella.getAttribute("slotdata");

      if (!slotOra || !slotData) {
        throw new Error("Dati mancanti per la prenotazione.");
      }

      var msgBlocco = verificaPrenotabile(slotData);
      if (msgBlocco) {
        alert(msgBlocco);
        return;
      }
      var wrapper = cella.closest('.settimana-wrapper');
      var provvisoria = !!(wrapper && wrapper.classList.contains('provvisoria'));

      apriDialog(slotOra, slotData, provvisoria, function () {
        var baseURL = "https://script.google.com/a/macros/isufol.it/s/AKfycbzN1P6AhCc0j47KShHcBnYooPegm2fA0zNbeSXUQymm_7Gv6Kc_blcoh5AZEJf6uO8M/exec";
        var url = buildSafeURL(baseURL, { slotOra: slotOra, slotData: slotData });
        window.location.href = url;
      });

    } catch (error) {
      console.error("Errore durante la prenotazione:", error);
      alert("Si è verificato un errore durante la prenotazione. Riprova più tardi.");
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  function buildSafeURL(baseURL, params) {
    var url = new URL(baseURL);
    for (var key in params) {
      if (params.hasOwnProperty(key)) {
        url.searchParams.append(key, params[key]);
      }
    }
    return url.toString();
  }

  function sanitizeInput(input) {
    return String(input).replace(/</g, "&lt;").replace(/>/g, "&gt;").trim();
  }

  // ---------------------------------------------------------------------------
  // Regole di prenotazione lato pagina (solo usabilità: il controllo vero è sul server)
  // ---------------------------------------------------------------------------
  var ANTICIPO_MIN_GIORNI = 1;

  // Fascia oraria: nessun orario è scritto in questo file. Arriva dal foglio "impostazioni" tramite
  // gli attributi data-fascia-dalle / data-fascia-fino di <body>, scritti da generaPaginaOrario().
  // Se mancano o non sono validi la fascia è null e le prenotazioni restano bloccate
  // (il server rifiuta comunque quelle fuori orario).
  function oraInMinuti(testo) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(testo || '').trim());
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  }

  function leggiFascia() {
    var dalle = document.body.getAttribute('data-fascia-dalle');
    var fino  = document.body.getAttribute('data-fascia-fino');
    var a = oraInMinuti(dalle), b = oraInMinuti(fino);
    if (a === null || b === null || a >= b) return null;
    return { dalle: dalle, fino: fino, dalMin: a, alMin: b };
  }

  var FASCIA = leggiFascia();

  function pad2(n) { return String(n).padStart(2, '0'); }

  function giorniDaIso(iso) {
    var p = iso.split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000;
  }

  // Ora di Roma (non quella del browser): stesso fuso usato dal server
  function fasciaAperta() {
    if (!FASCIA) return false;
    var a = adessoRoma(); // "YYYY-MM-DDTHH:MM"
    var m = +a.slice(11, 13) * 60 + +a.slice(14, 16);
    return m >= FASCIA.dalMin && m <= FASCIA.alMin;
  }

  // Restituisce '' se prenotabile, altrimenti il motivo del blocco
  function verificaPrenotabile(slotData) {
    var p = slotData.split('/');
    var oggi = adessoRoma().slice(0, 10); // data di oggi a Roma
    var anticipo = giorniDaIso(p[2] + '-' + p[1] + '-' + p[0]) - giorniDaIso(oggi);
    if (anticipo < ANTICIPO_MIN_GIORNI) {
      return 'Non è possibile prenotare per oggi o per giorni passati: serve almeno un giorno di anticipo.';
    }
    if (!fasciaAperta()) {
      if (!FASCIA) return 'Orario di prenotazione non disponibile: ricarica la pagina.';
      return 'Le prenotazioni sono aperte dalle ' + FASCIA.dalle + ' alle ' + FASCIA.fino + '.';
    }
    return '';
  }

  // ---------------------------------------------------------------------------
  // SETTIMANE: stato in base all'orologio di Roma
  //   corrente : dalle 08:00 del lunedì alla fine della 6ª ora del venerdì (13:40)
  //   passata  : dalla fine della 6ª ora del venerdì alle 08:00 del lunedì successivo, poi sparisce
  //   prossima : la settimana subito dopo la corrente; con la passata ancora visibile (da venerdì 13:40
  //              a lunedì 08:00) la stessa settimana è etichettata "Settimana in arrivo"
  // Si mostrano la passata (se c'è) e 3 settimane prenotabili.
  // ---------------------------------------------------------------------------
  var INIZIO_SETTIMANA = '08:00';
  var FINE_SETTIMANA = '13:40';
  var SETTIMANE_PRENOTABILI = 3;

  var fmtRoma = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });

  // "2026-11-15T10:20" (ora di Roma): si confronta come testo
  function adessoRoma() {
    var o = {};
    fmtRoma.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    return o.year + '-' + o.month + '-' + o.day + 'T' + o.hour + ':' + o.minute;
  }

  function isoPiuGiorni(iso, n) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function statoSettimana(w, adesso) {
    var lun = w.getAttribute('data-lunedi');
    var ven = w.getAttribute('data-venerdi');
    if (!lun || !ven) return 'futura';
    if (adesso >= isoPiuGiorni(lun, 7) + 'T' + INIZIO_SETTIMANA) return 'nascosta';
    if (adesso >= ven + 'T' + FINE_SETTIMANA) return 'passata';
    if (adesso >= lun + 'T' + INIZIO_SETTIMANA) return 'corrente';
    return 'futura';
  }

  function creaBadge(classe, testo) {
    var b = document.createElement('span');
    b.className = classe;
    b.textContent = testo;
    return b;
  }

  // Solo mobile, solo all'apertura: la pagina parte dalla card del giorno corrente (le card dei giorni
  // precedenti restano più in alto, raggiungibili scorrendo). Si usa la data di Roma, come il resto del file.
  var scrollIniziale = false;
  var scrollImpostato = null;
  function scorriAlGiornoCorrente() {
    if (!window.matchMedia('(max-width: 768px)').matches) return;
    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    if (!attiva) return;
    var p = adessoRoma().slice(0, 10).split('-');
    var cella = attiva.querySelector('td[slotdata="' + p[2] + '/' + p[1] + '/' + p[0] + '"]');
    var riga = cella && cella.closest('tr');
    if (!riga) return;                                   // oggi non è nella settimana mostrata (weekend, settimana futura)
    var prima = attiva.querySelector('tbody tr');
    if (prima === riga) return;                          // lunedì: si resta in cima (titolo e legenda visibili)
    scrollImpostato = Math.max(0, Math.round(riga.getBoundingClientRect().top + window.pageYOffset - altezzaBarreFisse()));
    window.scrollTo(0, scrollImpostato);
  }

  var settimanaDefault = null; // numero della settimana da mostrare di base (corrente, altrimenti prossima)

  function aggiornaSettimane() {
    var adesso = adessoRoma();
    var validoFino = document.body.getAttribute('data-valido-fino') || '';
    var prenotabiliViste = 0;
    var prossimaAssegnata = false;
    var passataVista = false; // dal venerdì (13:40) al lunedì (08:00) la prima settimana dopo la passata è "in arrivo"
    var daMostrareDiDefault = null;

    document.querySelectorAll('.settimana-wrapper').forEach(function (w) {
      var num = w.id.replace('settimana-', '');
      var tab = document.getElementById('tab-' + num);
      var stato = statoSettimana(w, adesso);
      var mostra = stato !== 'nascosta';

      if (mostra && stato !== 'passata') {
        if (prenotabiliViste >= SETTIMANE_PRENOTABILI) mostra = false;
        else prenotabiliViste++;
      }
      if (mostra && stato === 'passata') passataVista = true;
      var inArrivo = false;
      if (mostra && stato === 'futura' && !prossimaAssegnata) {
        stato = 'prossima';
        prossimaAssegnata = true;
        inArrivo = passataVista;
      }

      // Se manca la data di validità, le settimane non passate risultano non definitive (caso sicuro)
      var ven = w.getAttribute('data-venerdi') || '';
      var prov = mostra && stato !== 'passata' && (!validoFino || ven > validoFino);

      w.classList.toggle('nascosta', !mostra);
      w.classList.toggle('passata', stato === 'passata');
      w.classList.toggle('provvisoria', prov);

      var tabella = w.querySelector('table.container');
      if (tabella) tabella.classList.toggle('settimana-corrente', stato === 'corrente');

      if (tab) {
        tab.classList.toggle('nascosta', !mostra);
        tab.classList.toggle('passata', stato === 'passata');
        tab.classList.toggle('corrente', stato === 'corrente');
        tab.classList.toggle('provvisoria', prov);
      }

      // Badge: si ricostruiscono solo se lo stato è cambiato
      var chiave = stato + '|' + prov + '|' + mostra + '|' + inArrivo;
      if (w.getAttribute('data-chiave') !== chiave) {
        w.setAttribute('data-chiave', chiave);
        var label = w.querySelector('.settimana-label');
        if (label) {
          label.textContent = '';
          label.classList.toggle('corrente', stato === 'corrente');
          if (stato === 'corrente') label.appendChild(creaBadge('badge-corrente', 'Settimana corrente'));
          if (stato === 'prossima') label.appendChild(creaBadge('badge-prossima', inArrivo ? 'Settimana in arrivo' : 'Prossima settimana'));
          if (stato === 'passata')  label.appendChild(creaBadge('badge-passata', 'Settimana passata'));
          if (prov) label.appendChild(creaBadge('badge-provvisoria', 'Orario non definitivo'));
        }
      }

      // Scheda mobile iniziale: la corrente, altrimenti la prossima
      if (mostra && (stato === 'corrente' || (stato === 'prossima' && daMostrareDiDefault === null))) {
        daMostrareDiDefault = num;
      }
    });

    // Su mobile: se nessuna scheda è attiva (primo caricamento) o la scheda attiva è sparita, si sceglie quella giusta
    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    settimanaDefault = daMostrareDiDefault;
    if ((!attiva || attiva.classList.contains('nascosta')) && daMostrareDiDefault !== null) {
      mostraTab(daMostrareDiDefault);
    }
    aggiornaBarra(); // le settimane visibili possono essere cambiate (es. la passata sparisce il lunedì)
    document.body.classList.add('pronta');

    if (!scrollIniziale) {
      scrollIniziale = true;
      scorriAlGiornoCorrente();
      // A caricamento completo font e immagini possono spostare di poco il layout: si riallinea
      // solo se l'utente non ha ancora scrollato (né il browser ha ripristinato un'altra posizione).
      window.addEventListener('load', function () {
        if (scrollImpostato !== null && Math.abs(window.pageYOffset - scrollImpostato) <= 2) scorriAlGiornoCorrente();
      });
    }
  }

  // Pulsanti attivi/disattivi, avviso fascia
  function aggiornaStato() {
    aggiornaSettimane();

    document.querySelectorAll('.btn-aggiungi').forEach(function (b) {
      var data = b.parentNode ? b.parentNode.getAttribute('slotdata') : null;
      var msg = data ? verificaPrenotabile(data) : '';
      b.disabled = !!msg;
      b.title = msg;
    });

    var av = document.getElementById('avviso-fascia');
    if (av) av.classList.toggle('chiuso', !fasciaAperta());
  }

  // ---------------------------------------------------------------------------
  // BARRA DELLE SETTIMANE (desktop): titolo, frecce e "Oggi".
  // Lo stato è uno solo: la settimana con classe .tab-attiva (la stessa che su mobile sceglie il tab).
  // ---------------------------------------------------------------------------
  var MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

  function settimaneVisibili() {
    return Array.prototype.filter.call(document.querySelectorAll('.settimana-wrapper'), function (w) {
      return !w.classList.contains('nascosta');
    });
  }

  function numeroSettimana(w) { return w.id.replace('settimana-', ''); }

  // "1 – 5 dic 2026", "30 nov – 4 dic 2026", "28 dic 2026 – 1 gen 2027"
  function formattaIntervallo(lunIso, venIso) {
    var a = lunIso.split('-'), b = venIso.split('-');
    var gA = +a[2], gB = +b[2], mA = +a[1] - 1, mB = +b[1] - 1;
    if (a[0] !== b[0]) return gA + ' ' + MESI_BREVI[mA] + ' ' + a[0] + ' – ' + gB + ' ' + MESI_BREVI[mB] + ' ' + b[0];
    if (mA === mB) return gA + ' – ' + gB + ' ' + MESI_BREVI[mB] + ' ' + b[0];
    return gA + ' ' + MESI_BREVI[mA] + ' – ' + gB + ' ' + MESI_BREVI[mB] + ' ' + b[0];
  }

  function aggiornaBarra() {
    var titolo = document.getElementById('v2-titolo');
    var prec = document.getElementById('v2-prec');
    var succ = document.getElementById('v2-succ');
    if (!titolo || !prec || !succ) return;
    var visibili = settimaneVisibili();
    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    var i = visibili.indexOf(attiva);
    if (attiva) {
      var lun = attiva.getAttribute('data-lunedi'), ven = attiva.getAttribute('data-venerdi');
      if (lun && ven) titolo.textContent = formattaIntervallo(lun, ven);
    }
    prec.disabled = i <= 0;
    succ.disabled = i < 0 || i >= visibili.length - 1;
  }

  function vaiSettimana(delta) {
    var visibili = settimaneVisibili();
    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    var i = visibili.indexOf(attiva);
    if (i < 0) return;
    var j = i + delta;
    if (j < 0 || j >= visibili.length) return;
    mostraTab(numeroSettimana(visibili[j]));
  }

  // "Oggi": la settimana che contiene la data di oggi (Roma), se è tra quelle visibili;
  // altrimenti quella di base (nel weekend è la prossima settimana).
  function vaiOggi() {
    var oggi = adessoRoma().slice(0, 10);
    var trovata = null;
    settimaneVisibili().forEach(function (w) {
      var lun = w.getAttribute('data-lunedi');
      if (lun && lun <= oggi && oggi <= isoPiuGiorni(lun, 6)) trovata = w;
    });
    if (trovata) mostraTab(numeroSettimana(trovata));
    else if (settimanaDefault !== null) mostraTab(settimanaDefault);
  }

  window.aggiornaBarraSettimane = aggiornaBarra;

  (function collegaBarra() {
    var prec = document.getElementById('v2-prec');
    var succ = document.getElementById('v2-succ');
    var oggi = document.getElementById('v2-oggi');
    if (prec) prec.addEventListener('click', function () { vaiSettimana(-1); });
    if (succ) succ.addEventListener('click', function () { vaiSettimana(1); });
    if (oggi) oggi.addEventListener('click', vaiOggi);
  })();

  aggiornaStato();
  setInterval(aggiornaStato, 30000);

  // Esporta globalmente
  window.btnprenota = btnprenota;

})();

// ---------------------------------------------------------------------------
// Gestione tab mobile per navigazione tra settimane
// ---------------------------------------------------------------------------
// Spazio occupato in alto dalle barre fisse (header del sito + barra delle settimane) più un po' d'aria
function altezzaBarreFisse() {
  var header = document.querySelector('.site-header');
  var tabs = document.getElementById('tabs');
  return (header ? header.offsetHeight : 0) + (tabs ? tabs.offsetHeight : 0) + 8;
}

function mostraTab(numero) {
  document.querySelectorAll('.settimana-wrapper').forEach(function (w) { w.classList.remove('tab-attiva'); });
  document.querySelectorAll('.tab-btn').forEach(function (t) { t.classList.remove('attiva'); });
  var target    = document.getElementById('settimana-' + numero);
  var tabAttiva = document.getElementById('tab-' + numero);
  if (target)    target.classList.add('tab-attiva');
  if (tabAttiva) tabAttiva.classList.add('attiva');
  // Su schermi stretti la barra scorre in orizzontale: la scheda attiva viene portata al centro
  if (tabAttiva && tabAttiva.parentNode) {
    var barra = tabAttiva.parentNode;
    var rt = tabAttiva.getBoundingClientRect(), rb = barra.getBoundingClientRect();
    barra.scrollLeft += (rt.left - rb.left) - (barra.clientWidth - rt.width) / 2;
  }
  if (window.aggiornaBarraSettimane) window.aggiornaBarraSettimane();
}

// ---------------------------------------------------------------------------
// BARRA DI PROGRESSO ORARIA
// Colora le celle del giorno corrente in base all'ora attuale.
//
// Scansione oraria:
//   1ª  08:00 – 08:50  (50 min)
//   2ª  08:50 – 09:45  (55 min)
//   --- ricreazione 09:45 – 09:55 ---
//   3ª  09:55 – 10:50  (55 min)
//   4ª  10:50 – 11:45  (55 min)
//   --- ricreazione 11:45 – 11:55 ---
//   5ª  11:55 – 12:50  (55 min)
//   6ª  12:50 – 13:40  (50 min)
//
// Logica:
//   - Prima delle 08:00: nessun effetto
//   - Ora passata: cella colorata al 100%
//   - Ora in corso: cella colorata proporzionalmente ai minuti trascorsi
//   - Ora futura: nessun effetto
//   - Dopo le 13:40: tutte le celle al 100%
//
// Tecnica: background-image con linear-gradient sovrapposto al colore
// esistente della cella, così spazioprenotato/dada/orario-fisso restano
// leggibili. L'attributo slotdata sulla cella viene confrontato con la
// data odierna per agire solo sulla riga del giorno corrente.
// ---------------------------------------------------------------------------
(function () {

  // Slot orari: [oraInizio, minutoInizio, oraFine, minutoFine]
  var SLOT = [
    [8,  0,  8,  50],  // 1ª ora
    [8,  50, 9,  45],  // 2ª ora
    [9,  55, 10, 50],  // 3ª ora (dopo ricreazione)
    [10, 50, 11, 45],  // 4ª ora
    [11, 55, 12, 50],  // 5ª ora (dopo ricreazione)
    [12, 50, 13, 40],  // 6ª ora
    [13, 40, 14, 30],  // 7ª ora
  ];

  // Colori della striscia sul fondo della cella
  var COLORE_PASSATO = '#94a3b8';  // grigio-blu, ora completamente passata
  var COLORE_INCORSO = '#1a56db';  // blu primario, ora in corso

  /**
   * Restituisce la data odierna formattata "dd/MM/yyyy"
   */
  function oggiFormattato() {
    var d = new Date();
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var yyyy = d.getFullYear();
    return dd + '/' + mm + '/' + yyyy;
  }

  /**
   * Calcola i minuti dall'inizio della giornata per un orario hh:mm
   */
  function toMinuti(h, m) { return h * 60 + m; }

  /**
   * Applica la striscia di avanzamento sul fondo della cella.
   * Usa un <div> assoluto largo pct% — completamente indipendente
   * dal background della cella, visibile su qualsiasi colore di sfondo.
   */
  // Id univoco della barra: la 7ª ora ha due versioni (mobile e desktop)
  function idBarra(cella) {
    return 'barra-ora-' + cella.getAttribute('slotora') + '-' +
      cella.getAttribute('slotdata').replace(/\//g, '');
  }

  function applicaStriscia(cella, pct, incorso) {
    if (window.getComputedStyle(cella).position === 'static') {
      cella.style.position = 'relative';
    }

    var id = idBarra(cella);
    var barra = document.getElementById(id);
    if (!barra) {
      barra = document.createElement('div');
      barra.id = id;
      barra.style.cssText = [
        'position:absolute',
        'bottom:0',
        'left:0',
        'height:3px',
        'border-radius:0 2px 2px 0',
        'transition:width 0.6s ease, background-color 0.3s ease',
        'pointer-events:none',
        'z-index:1',
      ].join(';');
      cella.appendChild(barra);
    }
    barra.style.width = Math.min(pct, 100) + '%';

    barra.style.backgroundColor = incorso ? COLORE_INCORSO : COLORE_PASSATO;

    cella.style.backgroundImage = '';
  }

  function rimuoviStriscia(cella) {
    cella.style.backgroundImage = '';
    var barra = document.getElementById(idBarra(cella));
    if (barra) barra.style.width = '0';
  }

  /**
   * Aggiorna tutte le celle della tabella per il giorno corrente.
   * Viene chiamata subito al caricamento e poi ogni 60 secondi.
   */
  function aggiorna() {
    var oggi = oggiFormattato();
    var adesso = new Date();
    var minutiAdesso = toMinuti(adesso.getHours(), adesso.getMinutes());

    // Seleziona tutte le celle con attributo slotdata uguale a oggi
    var celle = document.querySelectorAll('td[slotdata="' + oggi + '"]');
    if (celle.length === 0) return; // giorno non presente nella pagina (weekend, fuori range)

    celle.forEach(function (cella) {
      var ora = parseInt(cella.getAttribute('slotora'), 10);
      if (!ora || ora < 1 || ora > 7) return;

      var slot       = SLOT[ora - 1];
      var inizioMin  = toMinuti(slot[0], slot[1]);
      var fineMin    = toMinuti(slot[2], slot[3]);
      var durataMin  = fineMin - inizioMin;

      if (minutiAdesso < inizioMin) {
        // Ora futura: nessun effetto
        rimuoviStriscia(cella);
      } else if (minutiAdesso >= fineMin) {
        // Ora completamente passata: 100%
        applicaStriscia(cella, 100, false);
      } else {
        // Ora in corso: percentuale proporzionale ai minuti trascorsi
        var trascorsi = minutiAdesso - inizioMin;
        var pct = Math.round((trascorsi / durataMin) * 100);
        applicaStriscia(cella, pct, true);
      }
    });
  }

  // Piccolo delay per garantire che il DOM sia completamente renderizzato
  // prima della prima esecuzione, poi aggiornamento ogni 60 secondi.
  setTimeout(function() {
    aggiorna();
    setInterval(aggiorna, 60000);
  }, 300);

})();
