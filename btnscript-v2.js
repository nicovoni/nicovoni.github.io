/*!
 * Prenotazione Laboratorio Multimediale — Liceo di Follonica
 * © 2026 Nicola Cantalupo — https://github.com/nicovoni/nicovoni.github.io
 * Licenza MIT: puoi riutilizzare e modificare questo file mantenendo
 * questo avviso di copyright. Vedi il file LICENSE.
 */

// VERSIONE DI PROVA (labmultiv2.html). Copia autonoma di btnscript.js: non dipende da btnscript.js.
// Differenze: una sola settimana visibile con frecce e "Oggi" (desktop), 7ª ora come le altre ore,
// mini-calendario laterale, linea dell'ora corrente al posto delle strisce di avanzamento.

(function () {

  // ---------------------------------------------------------------------------
  // Dialog inline — sostituisce il confirm() nativo del browser,
  // che può essere bloccato silenziosamente da policy di dominio o iframe.
  // Iniettato una volta sola nel DOM al primo utilizzo.
  // ---------------------------------------------------------------------------
  var dialogIniettato = false;
  var ultimoFocus = null; // elemento che aveva il focus prima di aprire il dialog (ci si torna alla chiusura)

  // Indirizzo di riserva dell'app web. Quello in uso arriva dalla pagina (data-webapp su <body>, scritto da
  // pubblicaV2.js dalla proprietà WEBAPP_URL): questo serve solo se la proprietà manca.
  var URL_WEBAPP_RISERVA = "https://script.google.com/a/macros/isufol.it/s/AKfycbzN1P6AhCc0j47KShHcBnYooPegm2fA0zNbeSXUQymm_7Gv6Kc_blcoh5AZEJf6uO8M/exec";

  function iniettatDialog() {
    if (dialogIniettato) return;
    dialogIniettato = true;

    // Overlay + dialog
    var overlay = document.createElement('div');
    overlay.id = 'prenota-overlay';
    overlay.innerHTML = [
      '<div id="prenota-dialog" role="dialog" aria-modal="true" aria-labelledby="prenota-titolo">',
      '  <div id="prenota-icon"><svg class="ico" aria-hidden="true"><use href="#i-calendar-check"/></svg></div>',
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

    // Gli stili del dialog sono in stile-v2.css (#prenota-overlay, #prenota-dialog, ...)

    // Chiudi cliccando l'overlay fuori dal dialog
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) chiudiDialog();
    });

    // Esc chiude; Tab resta tra i due pulsanti del dialog
    document.addEventListener('keydown', function (e) {
      var ov = document.getElementById('prenota-overlay');
      if (!ov || !ov.classList.contains('aperto')) return;
      if (e.key === 'Escape') { chiudiDialog(); return; }
      if (e.key !== 'Tab') return;
      var bottoni = ov.querySelectorAll('button');
      if (!bottoni.length) return;
      var primo = bottoni[0], ultimo = bottoni[bottoni.length - 1];
      if (e.shiftKey && document.activeElement === primo) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primo.focus(); }
      else if (!ov.contains(document.activeElement)) { e.preventDefault(); primo.focus(); }
    });
  }

  function apriDialog(slotOra, slotData, avvisi, onConferma) {
    iniettatDialog();
    ultimoFocus = document.activeElement;
    var avviso = document.getElementById('prenota-avviso');
    avviso.hidden = !avvisi.length;
    avviso.textContent = avvisi.join('\n');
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
    if (!overlay || !overlay.classList.contains('aperto')) return;
    overlay.classList.remove('aperto');
    // Il focus torna al "+" cliccato: chi usa la tastiera non riparte dall'inizio della pagina
    if (ultimoFocus && document.contains(ultimoFocus) && ultimoFocus.focus) ultimoFocus.focus();
    ultimoFocus = null;
  }

  // Messaggio breve in alto (al posto di alert(), che il browser può bloccare). #toast è nella pagina.
  var timerToast = null;
  function mostraToast(testo) {
    var t = document.getElementById('toast');
    if (!t) { alert(testo); return; }
    t.setAttribute('role', 'status');
    t.textContent = testo;
    t.classList.add('show');
    clearTimeout(timerToast);
    timerToast = setTimeout(function () { t.classList.remove('show'); }, 5000);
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
        mostraToast(msgBlocco);
        return;
      }
      var wrapper = cella.closest('.settimana-wrapper');
      var provvisoria = !!(wrapper && wrapper.classList.contains('provvisoria'));
      var prova = document.body.getAttribute('data-prova') === '1';

      var baseURL = document.body.getAttribute('data-webapp') || URL_WEBAPP_RISERVA;
      var vaiAllaConferma = function () {
        window.location.href = buildSafeURL(baseURL, { slotOra: slotOra, slotData: slotData, ritorno: window.location.origin + window.location.pathname });
      };

      // La pagina di conferma chiede già "Conferma prenotazione": qui ci si ferma solo se c'è un avviso da leggere
      var avvisi = [];
      if (provvisoria) avvisi.push('Attenzione: l\u2019orario di questa settimana non è definitivo e potrebbe cambiare. Verifica la prenotazione quando esce il nuovo orario.');
      if (prova) avvisi.push('Versione di prova: la prenotazione è reale e comparirà anche sulla pagina ufficiale.');
      if (avvisi.length) apriDialog(slotOra, slotData, avvisi, vaiAllaConferma);
      else vaiAllaConferma();

    } catch (error) {
      console.error("Errore durante la prenotazione:", error);
      mostraToast("Si è verificato un errore durante la prenotazione. Riprova più tardi.");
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
  // Giorni da oggi (a Roma) alla data "gg/mm/aaaa" di uno slot: 0 = oggi, negativo = passato
  function anticipoGiorni(slotData) {
    var p = slotData.split('/');
    return giorniDaIso(p[2] + '-' + p[1] + '-' + p[0]) - giorniDaIso(adessoRoma().slice(0, 10));
  }

  function verificaPrenotabile(slotData) {
    var anticipo = anticipoGiorni(slotData);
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
      var chiuso = mostra && stato !== 'passata' && !fasciaAperta(); // fuori dalla fascia oraria delle prenotazioni
      var chiave = stato + '|' + prov + '|' + mostra + '|' + inArrivo + '|' + chiuso;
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
          if (chiuso) label.appendChild(creaBadge('badge-provvisoria v2-badge-chiuso', 'Prenotazioni chiuse'));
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

  // Per ogni giorno: quante ore libere restano (solo se il giorno è prenotabile), e quali giorni non lo sono più
  // (oggi e i giorni passati: celle ombreggiate). Si rifà a ogni controllo, ma tocca il DOM solo se qualcosa cambia.
  function aggiornaGiorni() {
    Array.prototype.forEach.call(document.querySelectorAll('.settimana-wrapper tbody tr'), function (tr) {
      var cella = tr.querySelector('td[slotdata]');
      var etichetta = tr.firstElementChild;
      if (!cella || !etichetta) return;
      var passato = anticipoGiorni(cella.getAttribute('slotdata')) < ANTICIPO_MIN_GIORNI;
      tr.classList.toggle('v2-giorno-passato', passato);
      var eOggi = anticipoGiorni(cella.getAttribute('slotdata')) === 0;
      var segnoOggi = etichetta.querySelector('.v2-oggi');
      if (eOggi && !segnoOggi) {
        segnoOggi = document.createElement('span');
        segnoOggi.className = 'v2-oggi';
        segnoOggi.textContent = 'Oggi';
        etichetta.appendChild(segnoOggi);
      } else if (!eOggi && segnoOggi) {
        segnoOggi.parentNode.removeChild(segnoOggi);
      }
      Array.prototype.forEach.call(tr.querySelectorAll('td[slotdata]'), function (td) {
        td.classList.toggle('v2-passato', passato);
      });

      var span = etichetta.querySelector('.v2-libere');
      if (passato) { if (span) span.parentNode.removeChild(span); return; }
      var n = tr.querySelectorAll('.btn-aggiungi').length;
      var testo = n === 0 ? 'tutto occupato' : (n === 1 ? '1 libera' : n + ' libere');
      if (!span) {
        span = document.createElement('span');
        span.className = 'v2-libere';
        etichetta.appendChild(span);
      }
      if (span.textContent !== testo) span.textContent = testo;
      span.classList.toggle('esaurito', n === 0);
    });

    // I dettagli di uno slot occupato si vedono nel popover (clic o Invio sullo slot)
  }

  // Pulsanti attivi/disattivi, avviso fascia
  function aggiornaStato() {
    aggiornaSettimane();
    aggiornaGiorni();

    document.querySelectorAll('.btn-aggiungi').forEach(function (b) {
      var data = b.parentNode ? b.parentNode.getAttribute('slotdata') : null;
      var msg = data ? verificaPrenotabile(data) : '';
      b.disabled = !!msg;
      b.title = msg;
    });

    var av = document.getElementById('avviso-fascia');
    if (av) av.classList.toggle('chiuso', !fasciaAperta());
    scriviEta();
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

    // I badge (corrente / prossima / passata / non definitivo) li scrive aggiornaSettimane() nell'etichetta di
    // ogni settimana; su desktop quell'etichetta è nascosta e i badge compaiono qui, sotto il titolo
    var righaBadge = document.getElementById('v2-badge-riga');
    var etichetta = attiva ? attiva.querySelector('.settimana-label') : null;
    if (righaBadge) {
      var html = etichetta ? etichetta.innerHTML : '';
      if (righaBadge.innerHTML !== html) righaBadge.innerHTML = html;
    }

    aggiornaCalendario();
    if (window.aggiornaLineaOra) window.aggiornaLineaOra();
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
    var weekend = eWeekend(oggi);
    // "Oggi" riporta anche la selezione del calendario sul giorno di oggi; nel weekend non c'è un giorno da
    // scegliere e si va alla settimana in arrivo (quella mostrata all'apertura), non a quella appena finita
    selezionatoIso = weekend ? '' : oggi;
    var trovata = weekend ? null : settimanaDelGiorno(oggi);
    if (trovata) mostraTab(numeroSettimana(trovata));
    else if (settimanaDefault !== null) mostraTab(settimanaDefault);
    aggiornaBarra();
  }

  // ---------------------------------------------------------------------------
  // MINI-CALENDARIO LATERALE
  //   - il giorno scelto è evidenziato nel calendario e, nella tabella, la sua riga
  //   - un clic su un giorno mostra la settimana che lo contiene (solo giorni delle settimane disponibili)
  //   - la fascia chiara nel calendario segna la settimana mostrata
  //   - sotto 1180 px il pannello si apre dal pulsante "Calendario"
  // ---------------------------------------------------------------------------
  var MESI_LUNGHI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
                     'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  var selezionatoIso = null;     // data scelta ("YYYY-MM-DD"); all'apertura è oggi
  var meseCorrente = null;       // mese mostrato nel calendario: {a: anno, m: 0-11}
  var ultimaSettimanaCal = null; // per spostare il calendario sul mese giusto quando cambia la settimana
  var ultimaFirmaCal = '';
  var versioneDati = 0;          // cresce a ogni aggiornamento dei dati: obbliga a ridisegnare il calendario       // evita di ridisegnare se nulla è cambiato
  var daFocalizzare = null;      // giorno su cui rimettere il focus dopo il ridisegno

  function isoDaMs(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  // sabato o domenica
  function eWeekend(iso) {
    var g = new Date(iso + 'T00:00:00Z').getUTCDay();
    return g === 0 || g === 6;
  }

  function dataTesto(iso) {
    var p = iso.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  // Primo lunedì e ultima domenica coperti dalle settimane visibili
  function intervalloDisponibile() {
    var v = settimaneVisibili();
    if (!v.length) return null;
    var primo = v[0].getAttribute('data-lunedi');
    var ultimo = v[v.length - 1].getAttribute('data-lunedi');
    if (!primo || !ultimo) return null;
    return { da: primo, a: isoPiuGiorni(ultimo, 6) };
  }

  function settimanaDelGiorno(iso) {
    var trovata = null;
    settimaneVisibili().forEach(function (w) {
      var lun = w.getAttribute('data-lunedi');
      if (lun && lun <= iso && iso <= isoPiuGiorni(lun, 6)) trovata = w;
    });
    return trovata;
  }

  function evidenziaRiga() {
    document.querySelectorAll('tr.evidenziato').forEach(function (r) { r.classList.remove('evidenziato'); });
    if (!selezionatoIso) return;
    var cella = document.querySelector('td[slotdata="' + dataTesto(selezionatoIso) + '"]');
    var riga = cella && cella.closest('tr');
    if (riga) riga.classList.add('evidenziato'); // sabato e domenica non hanno una riga: nessuna evidenziazione
  }

  function indiceMese(a, m) { return a * 12 + m; }

  function renderCalendario() {
    var griglia = document.getElementById('v2-cal-griglia');
    var titolo = document.getElementById('v2-cal-titolo');
    var prec = document.getElementById('v2-cal-prec');
    var succ = document.getElementById('v2-cal-succ');
    if (!griglia || !titolo || !meseCorrente) return;

    var oggi = adessoRoma().slice(0, 10);
    var intervallo = intervalloDisponibile();
    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    var lunAttiva = attiva ? attiva.getAttribute('data-lunedi') : null;
    var venAttiva = lunAttiva ? isoPiuGiorni(lunAttiva, 4) : null; // la fascia copre solo da lunedì a venerdì

    // Se la tastiera era su un giorno, dopo il ridisegno il focus ci ritorna
    var focus = daFocalizzare;
    daFocalizzare = null;
    if (!focus && document.activeElement && griglia.contains(document.activeElement)) {
      focus = document.activeElement.getAttribute('data-iso');
    }

    titolo.textContent = MESI_LUNGHI[meseCorrente.m] + ' ' + meseCorrente.a;

    var primoMs = Date.UTC(meseCorrente.a, meseCorrente.m, 1);
    var scarto = (new Date(primoMs).getUTCDay() + 6) % 7; // le settimane iniziano di lunedì
    var inizio = isoDaMs(primoMs - scarto * 86400000);

    griglia.textContent = '';
    for (var i = 0; i < 42; i++) {
      var iso = isoPiuGiorni(inizio, i);
      var p = iso.split('-');
      var giorno = +p[2], mese = +p[1] - 1;

      var cella = document.createElement('div');
      cella.className = 'v2-cal-cella';
      if (lunAttiva && iso >= lunAttiva && iso <= venAttiva) cella.classList.add('banda');

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'v2-cal-giorno';
      b.setAttribute('data-iso', iso);
      b.textContent = String(giorno);
      b.setAttribute('aria-label', giorno + ' ' + MESI_LUNGHI[mese].toLowerCase() + ' ' + p[0]);
      if (mese !== meseCorrente.m) b.classList.add('altro-mese');
      if (iso === oggi) { b.classList.add('oggi'); b.setAttribute('aria-current', 'date'); }
      if (iso === selezionatoIso) { b.classList.add('selezionato'); b.setAttribute('aria-pressed', 'true'); }
      var weekend = i % 7 >= 5; // colonne sabato e domenica
      if (weekend) b.classList.add('weekend');
      if (weekend || !intervallo || iso < intervallo.da || iso > intervallo.a) b.disabled = true;

      // Puntino: verde = ci sono ore libere, rosso = tutto occupato (solo giorni ancora prenotabili)
      if (!b.disabled) {
        var testoGiorno = dataTesto(iso);
        var celleGiorno = document.querySelectorAll('td[slotdata="' + testoGiorno + '"]');
        if (celleGiorno.length && anticipoGiorni(testoGiorno) >= ANTICIPO_MIN_GIORNI) {
          var libere = 0;
          Array.prototype.forEach.call(celleGiorno, function (td) { if (td.querySelector('.btn-aggiungi')) libere++; });
          var punto = document.createElement('span');
          punto.className = 'v2-cal-punto ' + (libere ? 'libero' : 'pieno');
          punto.setAttribute('aria-hidden', 'true');
          b.appendChild(punto);
          b.setAttribute('aria-label', b.getAttribute('aria-label') + ', ' +
            (libere === 0 ? 'tutto occupato' : (libere === 1 ? '1 ora libera' : libere + ' ore libere')));
        }
      }

      cella.appendChild(b);
      griglia.appendChild(cella);
    }

    // Le frecce del mese non portano fuori dalle settimane disponibili
    if (prec && succ) {
      if (!intervallo) {
        prec.disabled = true; succ.disabled = true;
      } else {
        var da = intervallo.da.split('-'), a = intervallo.a.split('-');
        var cur = indiceMese(meseCorrente.a, meseCorrente.m);
        prec.disabled = cur <= indiceMese(+da[0], +da[1] - 1);
        succ.disabled = cur >= indiceMese(+a[0], +a[1] - 1);
      }
    }

    // Un solo giorno è raggiungibile con Tab (tabindex 0); gli altri si raggiungono con le frecce.
    // Si sceglie: il giorno col focus, altrimenti quello selezionato, oggi, il primo della settimana mostrata, il primo disponibile.
    function abilitato(el) { return !!el && !el.disabled; }
    var perTab = focus ? griglia.querySelector('[data-iso="' + focus + '"]') : null;
    if (!abilitato(perTab) && selezionatoIso) perTab = griglia.querySelector('[data-iso="' + selezionatoIso + '"]');
    if (!abilitato(perTab)) perTab = griglia.querySelector('[data-iso="' + oggi + '"]');
    if (!abilitato(perTab)) perTab = griglia.querySelector('.v2-cal-cella.banda .v2-cal-giorno:not(:disabled)');
    if (!abilitato(perTab)) perTab = griglia.querySelector('.v2-cal-giorno:not(:disabled)');
    Array.prototype.forEach.call(griglia.querySelectorAll('.v2-cal-giorno'), function (x) { x.tabIndex = -1; });
    if (perTab) perTab.tabIndex = 0;

    if (focus) {
      var target = griglia.querySelector('[data-iso="' + focus + '"]');
      if (target && !target.disabled) target.focus();
    }
  }

  // Il giorno feriale successivo (passo > 0) o precedente (passo < 0) dentro le settimane disponibili; null se non c'è
  function giornoFeriale(iso, passo) {
    var intervallo = intervalloDisponibile();
    if (!intervallo) return null;
    var d = iso;
    for (var k = 0; k < 10; k++) {
      d = isoPiuGiorni(d, passo);
      if (d < intervallo.da || d > intervallo.a) return null;
      if (!eWeekend(d)) return d;
    }
    return null;
  }

  function spostaFocus(bottone) {
    var griglia = document.getElementById('v2-cal-griglia');
    Array.prototype.forEach.call(griglia.querySelectorAll('.v2-cal-giorno[tabindex="0"]'), function (x) { x.tabIndex = -1; });
    bottone.tabIndex = 0;
    bottone.focus();
  }

  // Porta il focus su un giorno; se non è nel mese mostrato, il calendario passa a quel mese
  function portaFocusSu(iso) {
    var griglia = document.getElementById('v2-cal-griglia');
    var b = griglia.querySelector('[data-iso="' + iso + '"]');
    if (b && !b.disabled) { spostaFocus(b); return; }
    var p = iso.split('-');
    meseCorrente = { a: +p[0], m: +p[1] - 1 };
    daFocalizzare = iso;
    aggiornaCalendario();
  }

  function aggiornaCalendario() {
    if (!document.getElementById('v2-cal-griglia')) return;
    var oggi = adessoRoma().slice(0, 10);
    if (selezionatoIso === null) selezionatoIso = eWeekend(oggi) ? '' : oggi; // nel weekend nessun giorno scelto

    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    var chiave = attiva ? attiva.id : null;
    if (chiave !== ultimaSettimanaCal || !meseCorrente) {
      ultimaSettimanaCal = chiave;
      var lun = attiva && attiva.getAttribute('data-lunedi');
      // Il mese mostrato è quello del giorno scelto, se cade nella settimana visibile (così non appare
      // in grigio tra i giorni "dell'altro mese"); altrimenti quello del mercoledì della settimana.
      var dentro = lun && selezionatoIso >= lun && selezionatoIso <= isoPiuGiorni(lun, 6);
      var riferimento = (dentro ? selezionatoIso : (lun ? isoPiuGiorni(lun, 2) : oggi)).split('-');
      meseCorrente = { a: +riferimento[0], m: +riferimento[1] - 1 };
    }

    evidenziaRiga();

    var intervallo = intervalloDisponibile();
    var firma = [meseCorrente.a, meseCorrente.m, selezionatoIso, oggi, chiave,
                 intervallo ? intervallo.da + intervallo.a : '', versioneDati].join('|');
    if (firma === ultimaFirmaCal) return;
    ultimaFirmaCal = firma;
    renderCalendario();
  }

  function selezionaGiorno(iso) {
    var w = settimanaDelGiorno(iso);
    if (!w || eWeekend(iso)) return;
    selezionatoIso = iso;
    daFocalizzare = iso;
    mostraTab(numeroSettimana(w)); // aggiorna barra, calendario, riga evidenziata e linea
    aggiornaBarra();               // se la settimana era già quella mostrata, mostraTab non cambia nulla: si aggiorna comunque
    impostaCalendarioAperto(false);
  }

  function cambiaMese(delta) {
    if (!meseCorrente) return;
    var limite = document.getElementById(delta < 0 ? 'v2-cal-prec' : 'v2-cal-succ');
    if (limite && limite.disabled) return;
    var idx = indiceMese(meseCorrente.a, meseCorrente.m) + delta;
    meseCorrente = { a: Math.floor(idx / 12), m: ((idx % 12) + 12) % 12 };
    aggiornaCalendario();
  }

  // Sotto 1180 px il pannello è un popover aperto dal pulsante "Calendario"
  function impostaCalendarioAperto(aperto) {
    var pannello = document.getElementById('v2-laterale');
    var pulsante = document.getElementById('v2-cal-apri');
    var barra = document.getElementById('v2-barra');
    if (pannello && aperto && barra) pannello.style.top = (barra.offsetTop + barra.offsetHeight + 8) + 'px';
    if (pannello) pannello.classList.toggle('aperto', aperto);
    if (pulsante) pulsante.setAttribute('aria-expanded', aperto ? 'true' : 'false');
  }

  window.aggiornaBarraSettimane = aggiornaBarra;

  (function collegaBarra() {
    var prec = document.getElementById('v2-prec');
    var succ = document.getElementById('v2-succ');
    var oggi = document.getElementById('v2-oggi');
    if (prec) prec.addEventListener('click', function () { vaiSettimana(-1); });
    if (succ) succ.addEventListener('click', function () { vaiSettimana(1); });
    if (oggi) oggi.addEventListener('click', vaiOggi);

    var griglia = document.getElementById('v2-cal-griglia');
    if (griglia) {
      griglia.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.v2-cal-giorno') : null;
        if (!b || b.disabled) return;
        selezionaGiorno(b.getAttribute('data-iso'));
      });
    }
    if (griglia) {
      // Frecce: giorno per giorno (sabato e domenica si saltano) e settimana per settimana;
      // Home/Fine: lunedì e venerdì della riga; PagSu/PagGiù: mese precedente/successivo.
      // Il focus si sposta, la scelta del giorno si conferma con Invio o Spazio (come un clic).
      griglia.addEventListener('keydown', function (e) {
        var b = e.target.closest ? e.target.closest('.v2-cal-giorno') : null;
        if (!b || e.altKey || e.ctrlKey || e.metaKey) return;
        var iso = b.getAttribute('data-iso');
        var giornoSett = (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7; // 0 = lunedì
        var dest = null;
        switch (e.key) {
          case 'ArrowLeft':  dest = giornoFeriale(iso, -1); break;
          case 'ArrowRight': dest = giornoFeriale(iso, 1); break;
          case 'ArrowUp':    dest = giornoFeriale(iso, -7); break;
          case 'ArrowDown':  dest = giornoFeriale(iso, 7); break;
          case 'Home':       dest = isoPiuGiorni(iso, -giornoSett); break;
          case 'End':        dest = isoPiuGiorni(iso, 4 - giornoSett); break;
          case 'PageUp':
          case 'PageDown':
            e.preventDefault();
            cambiaMese(e.key === 'PageUp' ? -1 : 1);
            var primo = griglia.querySelector('.v2-cal-giorno:not(:disabled):not(.altro-mese)');
            if (primo) spostaFocus(primo);
            return;
          default: return;
        }
        e.preventDefault();
        var intervallo = intervalloDisponibile();
        if (dest && intervallo && dest >= intervallo.da && dest <= intervallo.a && !eWeekend(dest)) portaFocusSu(dest);
      });
    }
    var mPrec = document.getElementById('v2-cal-prec');
    var mSucc = document.getElementById('v2-cal-succ');
    if (mPrec) mPrec.addEventListener('click', function () { cambiaMese(-1); });
    if (mSucc) mSucc.addEventListener('click', function () { cambiaMese(1); });

    var apri = document.getElementById('v2-cal-apri');
    var pannello = document.getElementById('v2-laterale');
    if (apri && pannello) {
      apri.addEventListener('click', function () { impostaCalendarioAperto(!pannello.classList.contains('aperto')); });
      document.addEventListener('click', function (e) {
        if (!pannello.classList.contains('aperto')) return;
        if (pannello.contains(e.target) || apri.contains(e.target)) return;
        impostaCalendarioAperto(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && pannello.classList.contains('aperto')) {
          impostaCalendarioAperto(false);
          apri.focus();
        }
      });
    }
  })();

  // ---------------------------------------------------------------------------
  // PRIMO SLOT LIBERO: porta alla prima ora libera prenotabile (con l'anticipo richiesto) tra le settimane mostrate
  // ---------------------------------------------------------------------------
  function vaiPrimoLibero() {
    var trovato = null;
    settimaneVisibili().some(function (w) {
      if (w.classList.contains('passata')) return false;
      return Array.prototype.some.call(w.querySelectorAll('.btn-aggiungi'), function (b) {
        var data = b.parentNode && b.parentNode.getAttribute('slotdata');
        if (data && anticipoGiorni(data) >= ANTICIPO_MIN_GIORNI) { trovato = b; return true; }
        return false;
      });
    });
    if (!trovato) { mostraToast('Nessuna ora libera nelle settimane mostrate.'); return; }

    var cella = trovato.parentNode;
    var data = cella.getAttribute('slotdata');
    var p = data.split('/');
    selezionatoIso = p[2] + '-' + p[1] + '-' + p[0];
    mostraTab(numeroSettimana(cella.closest('.settimana-wrapper')));
    aggiornaBarra();

    var ridotto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cella.scrollIntoView({ block: 'center', behavior: ridotto ? 'auto' : 'smooth' });
    cella.classList.add('v2-evidenzia-slot');
    setTimeout(function () { cella.classList.remove('v2-evidenzia-slot'); }, 2800);

    if (!trovato.disabled) trovato.focus({ preventScroll: true });
    else mostraToast(verificaPrenotabile(data)); // ad esempio fuori dalla fascia oraria delle prenotazioni
  }

  var btnPrimoLibero = document.getElementById('v2-primo-libero');
  if (btnPrimoLibero) btnPrimoLibero.addEventListener('click', vaiPrimoLibero);

  // ---------------------------------------------------------------------------
  // SCORCIATOIE (solo desktop): ← settimana precedente, → successiva, T oggi
  // ---------------------------------------------------------------------------
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var k = e.key;
    if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 't' && k !== 'T') return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, #v2-cal-griglia, #v2-notifiche-pannello, #prenota-overlay')) return;
    if (t && t.isContentEditable) return;
    var ov = document.getElementById('prenota-overlay');
    if (ov && ov.classList.contains('aperto')) return;
    var barra = document.getElementById('v2-barra');
    if (!barra || barra.offsetParent === null) return; // barra nascosta (mobile): niente scorciatoie
    e.preventDefault();
    if (k === 'ArrowLeft') vaiSettimana(-1);
    else if (k === 'ArrowRight') vaiSettimana(1);
    else vaiOggi();
  });

  // ---------------------------------------------------------------------------
  // FILTRO DELLA LEGENDA: le caselle del pannello laterale nascondono o mostrano libero / prenotato / orario fisso / DADA.
  // Vale solo da 1180 px in su, dove il pannello si vede: sotto, tutto torna visibile. Lo stato non viene salvato.
  // ---------------------------------------------------------------------------
  var mqFiltri = window.matchMedia ? window.matchMedia('(min-width: 1180px)') : null;
  function applicaFiltri() {
    var attivi = !mqFiltri || mqFiltri.matches;
    Array.prototype.forEach.call(document.querySelectorAll('.v2-filtro'), function (c) {
      document.body.classList.toggle('v2-nasc-' + c.getAttribute('data-filtro'), attivi && !c.checked);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.v2-filtro'), function (c) {
    c.addEventListener('change', applicaFiltri);
  });
  if (mqFiltri) {
    if (mqFiltri.addEventListener) mqFiltri.addEventListener('change', applicaFiltri);
    else if (mqFiltri.addListener) mqFiltri.addListener(applicaFiltri);
  }
  applicaFiltri();

  // ---------------------------------------------------------------------------
  // AGGIORNAMENTO SENZA RICARICARE: rilegge la pagina e sostituisce solo il corpo delle tabelle.
  // Se le settimane sono cambiate (es. è passato il lunedì) ricarica la pagina intera.
  // ---------------------------------------------------------------------------
  var generataMs = +document.body.getAttribute('data-generata') || 0;
  var aggiornamentoInCorso = false;
  var ultimoControllo = Date.now();

  function scriviEta() {
    var el = document.getElementById('v2-aggiornato-testo');
    if (!el) return;
    if (!el.hasAttribute('data-fallback')) el.setAttribute('data-fallback', el.textContent);
    var esatto = el.getAttribute('data-fallback');
    el.title = esatto;
    if (!generataMs) return;
    var min = Math.floor((Date.now() - generataMs) / 60000);
    var testo = esatto;
    if (min < 1) testo = 'Aggiornato poco fa';
    else if (min < 60) testo = 'Aggiornato ' + min + ' min fa';
    else if (min < 24 * 60) testo = 'Aggiornato ' + Math.floor(min / 60) + (Math.floor(min / 60) === 1 ? ' ora fa' : ' ore fa');
    if (el.textContent !== testo) el.textContent = testo;
  }

  // Restituisce una Promise con true (dati riletti), false (errore o già in corso)
  function aggiornaDati(silenzioso) {
    if (aggiornamentoInCorso) return Promise.resolve(false);
    aggiornamentoInCorso = true;
    ultimoControllo = Date.now();
    var btn = document.getElementById('v2-aggiorna');
    if (btn) { btn.disabled = true; btn.classList.add('in-corso'); }
    return fetch(window.location.pathname + '?r=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (testo) {
        var doc = new DOMParser().parseFromString(testo, 'text/html');
        var nuove = doc.querySelectorAll('.settimana-wrapper');
        var attuali = document.querySelectorAll('.settimana-wrapper');
        var uguali = nuove.length > 0 && nuove.length === attuali.length;
        for (var i = 0; uguali && i < nuove.length; i++) {
          uguali = nuove[i].id === attuali[i].id && nuove[i].getAttribute('data-lunedi') === attuali[i].getAttribute('data-lunedi');
        }
        if (!uguali) { window.location.reload(); return true; }
        Array.prototype.forEach.call(nuove, function (n, k) {
          var t0 = attuali[k].querySelector('tbody'), t1 = n.querySelector('tbody');
          if (t0 && t1) t0.innerHTML = t1.innerHTML;
        });
        var nuovaGenerata = +doc.body.getAttribute('data-generata') || 0;
        var cambiato = nuovaGenerata > generataMs;
        if (nuovaGenerata) { generataMs = nuovaGenerata; document.body.setAttribute('data-generata', String(nuovaGenerata)); }
        var t = doc.getElementById('v2-aggiornato-testo'), t0 = document.getElementById('v2-aggiornato-testo');
        if (t && t0) t0.setAttribute('data-fallback', t.textContent);
        var s = doc.querySelector('.v2-informazioni .v2-sottotitolo'), s0 = document.querySelector('.v2-informazioni .v2-sottotitolo');
        if (s && s0) s0.innerHTML = s.innerHTML;
        versioneDati++;
        aggiornaStato();
        if (!silenzioso) mostraToast(cambiato ? 'Orario aggiornato.' : 'Hai già i dati più recenti.');
        return true;
      })
      .catch(function () {
        if (!silenzioso) mostraToast('Non riesco ad aggiornare ora. Riprova tra poco.');
        return false;
      })
      .then(function (esito) {
        aggiornamentoInCorso = false;
        if (btn) { btn.disabled = false; btn.classList.remove('in-corso'); }
        return esito;
      });
  }

  var btnAggiorna = document.getElementById('v2-aggiorna');
  if (btnAggiorna) {
    btnAggiorna.hidden = false;
    btnAggiorna.addEventListener('click', function () { aggiornaDati(false); });
  }
  // Tornando sulla scheda dopo più di 5 minuti i dati si rileggono da soli
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - ultimoControllo > 5 * 60000) aggiornaDati(true);
  });
  window.v2AggiornaDati = aggiornaDati;

  // ---------------------------------------------------------------------------
  // SWIPE (solo mobile): trascina a sinistra = settimana successiva, a destra = precedente
  // ---------------------------------------------------------------------------
  (function () {
    var area = document.querySelector('.v2-principale');
    if (!area) return;
    var x0 = null, y0 = null;
    area.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    area.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (!window.matchMedia('(max-width: 768px)').matches) return;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return; // solo gesti netti in orizzontale
      var ov = document.getElementById('prenota-overlay');
      if (ov && ov.classList.contains('aperto')) return;
      vaiSettimana(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();

  aggiornaStato();
  setInterval(aggiornaStato, 30000);

  // ---------------------------------------------------------------------------
  // RITORNO DALLA CONFERMA: ?giorno=AAAA-MM-GG&ora=N porta alla settimana giusta, evidenzia lo slot e, se la
  // prenotazione non è ancora in pagina, rilegge i dati ogni 15 secondi (al massimo 6 volte).
  // ---------------------------------------------------------------------------
  (function () {
    var q;
    try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
    var iso = q.get('giorno'), ora = q.get('ora');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || !/^[1-7]$/.test(ora || '')) return;
    var testo = dataTesto(iso);
    var ridotto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function cella() { return document.querySelector('td[slotdata="' + testo + '"][slotora="' + ora + '"]'); }
    function prenotato() { var c = cella(); return !!(c && c.querySelector('.slot-prenotato')); }
    function evidenzia(vai) {
      var c = cella();
      if (!c) return;
      if (vai) {
        selezionatoIso = iso;
        mostraTab(numeroSettimana(c.closest('.settimana-wrapper')));
        aggiornaBarra();
        c.scrollIntoView({ block: 'center', behavior: ridotto ? 'auto' : 'smooth' });
      }
      c.classList.add('v2-evidenzia-slot');
      setTimeout(function () { c.classList.remove('v2-evidenzia-slot'); }, 4500);
    }
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* indirizzo lasciato com'è */ }
    evidenzia(true);
    if (prenotato()) return;
    mostraToast('Prenotazione inviata. La pagina può metterci un minuto ad aggiornarsi: la controllo io.');
    var tentativi = 0;
    var timer = setInterval(function () {
      tentativi++;
      aggiornaDati(true).then(function () {
        if (prenotato()) { clearInterval(timer); evidenzia(false); mostraToast('Prenotazione visibile nell’orario.'); }
        else if (tentativi >= 6) clearInterval(timer);
      });
    }, 15000);
  })();

  // Esporta globalmente
  window.btnprenota = btnprenota;
  window.v2AdessoRoma = adessoRoma;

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
// LINEA DELL'ORA CORRENTE (solo desktop, solo settimana corrente) + orari nell'intestazione
//
// Scansione oraria:
//   1ª  08:00 – 08:50     5ª  11:55 – 12:50
//   2ª  08:50 – 09:45     6ª  12:50 – 13:40
//   --- ricreazione 09:45 – 09:55 ---     7ª  13:40 – 14:30
//   3ª  09:55 – 10:50
//   4ª  10:50 – 11:45
//   --- ricreazione 11:45 – 11:55 ---
//
// La linea attraversa tutta la tabella. Dentro un'ora si sposta in proporzione ai minuti trascorsi;
// durante la ricreazione resta sul confine tra le due ore. Prima delle 08:00 e dopo le 14:30 non c'è.
// Si usa l'ora di Roma, come il resto della pagina.
// ---------------------------------------------------------------------------
(function () {

  // [oraInizio, minutoInizio, oraFine, minutoFine]
  var SLOT = [
    [8,  0,  8,  50],  // 1ª ora
    [8,  50, 9,  45],  // 2ª ora
    [9,  55, 10, 50],  // 3ª ora (dopo ricreazione)
    [10, 50, 11, 45],  // 4ª ora
    [11, 55, 12, 50],  // 5ª ora (dopo ricreazione)
    [12, 50, 13, 40],  // 6ª ora
    [13, 40, 14, 30]   // 7ª ora
  ];
  window.v2Orari = SLOT; // anche il popover degli slot legge gli orari da qui

  function min(h, m) { return h * 60 + m; }
  function p2(n) { return String(n).padStart(2, '0'); }

  // Orari sotto "1ª ora", "2ª ora", ...
  function scriviOrariIntestazione() {
    document.querySelectorAll('.container thead tr.intestazioni-ore').forEach(function (tr) {
      var ths = tr.querySelectorAll('th');
      for (var i = 1; i < ths.length && i <= SLOT.length; i++) {
        if (ths[i].querySelector('.v2-orario')) continue;
        var s = SLOT[i - 1];
        var span = document.createElement('span');
        span.className = 'v2-orario';
        span.textContent = p2(s[0]) + ':' + p2(s[1]) + '–' + p2(s[2]) + ':' + p2(s[3]);
        ths[i].appendChild(span);
      }
    });
  }

  // In quale colonna e a che punto della colonna (0..1) cade un orario; null fuori dalla giornata
  function posizione(minuti) {
    for (var i = 0; i < SLOT.length; i++) {
      var ini = min(SLOT[i][0], SLOT[i][1]);
      var fin = min(SLOT[i][2], SLOT[i][3]);
      if (minuti >= ini && minuti < fin) return { colonna: i, frazione: (minuti - ini) / (fin - ini) };
      if (i < SLOT.length - 1) {
        var prossimo = min(SLOT[i + 1][0], SLOT[i + 1][1]);
        if (minuti >= fin && minuti < prossimo) return { colonna: i, frazione: 1 }; // ricreazione: sul confine
      }
    }
    return null;
  }

  var linea = null;

  // Colonna dell'ora in corso evidenziata nell'intestazione (insieme alla linea)
  function segnaOraCorrente(intestazione) {
    Array.prototype.forEach.call(document.querySelectorAll('th.ora-corrente'), function (x) {
      if (x !== intestazione) x.classList.remove('ora-corrente');
    });
    if (intestazione) intestazione.classList.add('ora-corrente');
  }

  function nascondi() {
    if (linea) linea.classList.remove('visibile');
    segnaOraCorrente(null);
  }

  function aggiornaLinea() {
    if (!linea) {
      linea = document.createElement('div');
      linea.id = 'v2-linea';
      linea.className = 'v2-linea';
      linea.setAttribute('aria-hidden', 'true');
    }
    var attiva = document.querySelector('.settimana-wrapper.tab-attiva');
    var tabella = attiva ? attiva.querySelector('table.container.settimana-corrente') : null;
    if (!tabella || !window.matchMedia('(min-width: 769px)').matches || !window.v2AdessoRoma) { nascondi(); return; }

    var a = window.v2AdessoRoma(); // "YYYY-MM-DDTHH:MM"
    var pos = posizione(+a.slice(11, 13) * 60 + +a.slice(14, 16));
    var intestazione = tabella.querySelectorAll('thead th')[pos ? pos.colonna + 1 : 0];
    if (!pos || !intestazione) { nascondi(); return; }
    segnaOraCorrente(pos.frazione < 1 ? intestazione : null); // durante la ricreazione nessuna colonna è "in corso"

    if (linea.parentNode !== attiva) attiva.appendChild(linea);
    var rW = attiva.getBoundingClientRect();
    var rT = tabella.getBoundingClientRect();
    var rH = intestazione.getBoundingClientRect();
    linea.style.left   = (rH.left - rW.left + pos.frazione * rH.width) + 'px';
    linea.style.top    = (rT.top - rW.top) + 'px';
    linea.style.height = rT.height + 'px';
    linea.classList.add('visibile');
  }

  window.aggiornaLineaOra = aggiornaLinea;
  window.addEventListener('resize', aggiornaLinea);
  window.addEventListener('load', aggiornaLinea);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(aggiornaLinea);

  scriviOrariIntestazione();
  aggiornaLinea();

})();

// ---------------------------------------------------------------------------
// POPOVER DEGLI SLOT OCCUPATI: clic (o Invio) su prenotato / orario fisso / DADA mostra chi, quando e a che ora.
// Si chiude con Esc, con un clic fuori o scorrendo la pagina.
// ---------------------------------------------------------------------------
(function () {
  var GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var pop = null, origine = null;

  function p2(n) { return String(n).padStart(2, '0'); }
  function fascia(ora) {
    var s = (window.v2Orari || [])[ora - 1];
    return s ? p2(s[0]) + ':' + p2(s[1]) + '–' + p2(s[2]) + ':' + p2(s[3]) : '';
  }
  function dataEstesa(gg) {
    var p = gg.split('/');
    var d = new Date(Date.UTC(+p[2], +p[1] - 1, +p[0]));
    return GIORNI[d.getUTCDay()] + ' ' + (+p[0]) + ' ' + MESI[+p[1] - 1] + ' ' + p[2];
  }
  function riga(classe, testo) {
    var d = document.createElement('div');
    d.className = classe;
    d.textContent = testo;
    return d;
  }
  function chiudi(riportaFocus) {
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    if (origine) {
      origine.setAttribute('aria-expanded', 'false');
      if (riportaFocus && document.contains(origine)) origine.focus();
    }
    origine = null;
  }
  function apri(slot) {
    var td = slot.closest('td');
    if (!td) return;
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'v2-pop';
      pop.setAttribute('role', 'dialog');
      pop.hidden = true;
      document.body.appendChild(pop);
    }
    if (origine) origine.setAttribute('aria-expanded', 'false');
    var ora = td.getAttribute('slotora'), data = td.getAttribute('slotdata');
    var tipo = 'Orario fisso', classe = 'fisso';
    if (slot.classList.contains('slot-prenotato')) { tipo = 'Prenotato da'; classe = 'pren'; }
    else if (slot.classList.contains('slot-dada')) { tipo = 'DADA'; classe = 'dada'; }
    var titolo = slot.querySelector('.slot-titolo'), sub = slot.querySelector('.slot-sub');
    var nome = titolo ? titolo.textContent.trim() : (slot.textContent || '').trim();
    if (titolo && sub) nome += ' ' + sub.textContent.trim();
    var f = fascia(+ora);

    pop.textContent = '';
    pop.className = 'v2-pop ' + classe;
    pop.appendChild(riga('v2-pop-tipo', tipo));
    pop.appendChild(riga('v2-pop-nome', nome));
    pop.appendChild(riga('v2-pop-quando', ora + 'ª ora' + (f ? ' · ' + f : '')));
    pop.appendChild(riga('v2-pop-data', dataEstesa(data)));
    pop.setAttribute('aria-label', tipo + ' ' + nome);
    pop.hidden = false;
    origine = slot;
    slot.setAttribute('aria-expanded', 'true');

    var r = slot.getBoundingClientRect();
    var w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    var top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  document.addEventListener('click', function (e) {
    var slot = e.target.closest ? e.target.closest('.slot') : null;
    if (slot) { if (origine === slot) chiudi(false); else apri(slot); return; }
    if (pop && !pop.hidden && !pop.contains(e.target)) chiudi(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { chiudi(true); return; }
    var t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t && t.classList && t.classList.contains('slot')) { e.preventDefault(); t.click(); }
  });
  window.addEventListener('scroll', function () { chiudi(false); }, { passive: true });
  window.addEventListener('resize', function () { chiudi(false); });
})();

// ---------------------------------------------------------------------------
// NOTIFICHE (campanello nell'intestazione)
//
// L'elenco arriva dalla pagina (<script type="application/json" id="v2-notifiche-dati">), scritto da
// pubblicaV2.js: la rettifica dell'orario e gli "Orario aggiornato". Qui si decide solo cosa mostrare e
// quali sono già lette.
//   - "letta" = id salvato in localStorage: vale per questo browser/dispositivo (una pagina statica non ha
//     account per sincronizzarlo); svuotare i dati del sito le fa tornare non lette
//   - si legge una notifica cliccandola, oppure con "Segna tutte come lette"; aprire il pannello non le segna
//   - la rettifica sparisce da sola dopo la sua data di scadenza, le notifiche d'orario dopo 14 giorni,
//     anche se la pagina non viene rigenerata
//   - il pannello si chiude con Esc o con un clic fuori; una pagina già aperta non riceve notifiche nuove
//     finché non viene ricaricata
// ---------------------------------------------------------------------------
(function () {

  var CHIAVE_LETTE = 'v2_notifiche_lette';
  var GIORNI_MAX_ORARIO = 14;
  var MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

  var wrap = document.getElementById('v2-notifiche-wrap');
  var campanello = document.getElementById('v2-campanello');
  var contatore = document.getElementById('v2-contatore');
  var pannello = document.getElementById('v2-notifiche-pannello');
  var elenco = document.getElementById('v2-notifiche-elenco');
  var vuoto = document.getElementById('v2-notifiche-vuoto');
  var tutte = document.getElementById('v2-notifiche-tutte');
  if (!wrap || !campanello || !contatore || !pannello || !elenco || !tutte) return;

  // Data e ora di Roma (come il resto della pagina)
  var fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });

  function partiRoma(ms) {
    var o = {};
    fmt.formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }

  function giorniDaParti(p) { return Date.UTC(+p.year, +p.month - 1, +p.day) / 86400000; }

  // "oggi alle 08:21", "ieri alle 18:05", "24 nov" (con l'anno se non è quello in corso)
  function etichettaQuando(ts) {
    var p = partiRoma(ts), n = partiRoma(Date.now());
    var diff = giorniDaParti(n) - giorniDaParti(p);
    if (diff === 0) return 'oggi alle ' + p.hour + ':' + p.minute;
    if (diff === 1) return 'ieri alle ' + p.hour + ':' + p.minute;
    return (+p.day) + ' ' + MESI[+p.month - 1] + (p.year !== n.year ? ' ' + p.year : '');
  }

  function leggiNotifiche() {
    var el = document.getElementById('v2-notifiche-dati');
    var dati;
    try { dati = JSON.parse(el ? el.textContent : '[]'); } catch (e) { return []; }
    if (!Array.isArray(dati)) return [];
    var n = partiRoma(Date.now());
    var oggi = n.year + '-' + n.month + '-' + n.day;
    var minimo = Date.now() - GIORNI_MAX_ORARIO * 86400000;
    return dati.filter(function (x) {
      if (!x || typeof x.id !== 'string' || typeof x.testo !== 'string') return false;
      if (x.tipo === 'rettifica') return !(x.fino && x.fino < oggi);  // la data di scadenza è compresa
      if (x.tipo === 'orario') return typeof x.ts === 'number' && x.ts >= minimo;
      return false;
    });
  }

  var notifiche = leggiNotifiche();
  var ids = notifiche.map(function (x) { return x.id; });
  var lette = {};

  function caricaLette() {
    try {
      var v = window.localStorage.getItem(CHIAVE_LETTE);
      var arr = v ? JSON.parse(v) : [];
      if (Array.isArray(arr)) arr.forEach(function (id) { lette[id] = true; });
    } catch (e) { /* storage non disponibile: le "lette" valgono solo finché la pagina resta aperta */ }
  }

  function salvaLette() {
    try {
      // si tengono solo gli id ancora presenti: l'elenco nel browser non cresce
      var presenti = Object.keys(lette).filter(function (id) { return ids.indexOf(id) !== -1; });
      window.localStorage.setItem(CHIAVE_LETTE, JSON.stringify(presenti));
    } catch (e) { /* idem */ }
  }

  function creaVoce(n, letta) {
    var li = document.createElement('li');
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'v2-notifica' + (letta ? '' : ' non-letta');
    b.setAttribute('data-id', n.id);

    var pallino = document.createElement('span');
    pallino.className = 'v2-notifica-pallino';
    pallino.setAttribute('aria-hidden', 'true');

    var corpo = document.createElement('span');
    corpo.className = 'v2-notifica-corpo';

    var sr = document.createElement('span');
    sr.className = 'v2-solo-sr';
    sr.textContent = 'Non letta. ';
    if (!letta) corpo.appendChild(sr);

    var titolo = document.createElement('span');
    titolo.className = 'v2-notifica-titolo';
    var icona = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icona.setAttribute('class', 'ico');
    var uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    uso.setAttribute('href', n.tipo === 'rettifica' ? '#i-bullhorn' : '#i-rotate');
    icona.appendChild(uso);
    icona.setAttribute('aria-hidden', 'true');
    titolo.appendChild(icona);
    titolo.appendChild(document.createTextNode(n.titolo || ''));
    if (n.tipo === 'orario' && typeof n.ts === 'number') {
      var quando = document.createElement('span');
      quando.className = 'v2-notifica-quando';
      quando.textContent = ' · ' + etichettaQuando(n.ts);
      titolo.appendChild(quando);
    }

    var testo = document.createElement('span');
    testo.className = 'v2-notifica-testo';
    testo.textContent = n.testo;

    corpo.appendChild(titolo);
    corpo.appendChild(testo);
    b.appendChild(pallino);
    b.appendChild(corpo);
    li.appendChild(b);
    return li;
  }

  function aggiornaContatore() {
    var nonLette = ids.filter(function (id) { return !lette[id]; }).length;
    contatore.hidden = nonLette === 0;
    contatore.textContent = nonLette > 9 ? '9+' : String(nonLette);
    campanello.setAttribute('aria-label', nonLette
      ? 'Notifiche, ' + nonLette + (nonLette === 1 ? ' non letta' : ' non lette')
      : 'Notifiche');
    tutte.disabled = nonLette === 0;
    tutte.style.visibility = nonLette === 0 ? 'hidden' : 'visible';
    if (vuoto) vuoto.hidden = notifiche.length > 0;
  }

  // Si aggiorna la voce sul posto (senza ricostruire l'elenco), così il focus da tastiera non si perde
  function segnaLetta(id) {
    if (lette[id]) return;
    lette[id] = true;
    Array.prototype.forEach.call(elenco.querySelectorAll('.v2-notifica'), function (b) {
      if (b.getAttribute('data-id') !== id) return;
      b.classList.remove('non-letta');
      var sr = b.querySelector('.v2-solo-sr');
      if (sr) sr.parentNode.removeChild(sr);
    });
    salvaLette();
    aggiornaContatore();
  }

  function apri(aperto) {
    pannello.hidden = !aperto;
    campanello.setAttribute('aria-expanded', aperto ? 'true' : 'false');
  }

  caricaLette();
  notifiche.forEach(function (n) { elenco.appendChild(creaVoce(n, !!lette[n.id])); });
  salvaLette();
  aggiornaContatore();
  wrap.hidden = false;

  // Un solo "battito" del contatore al caricamento (il CSS lo disattiva con animazioni ridotte)
  if (!contatore.hidden) {
    campanello.classList.add('battito');
    contatore.addEventListener('animationend', function () { campanello.classList.remove('battito'); });
  }

  campanello.addEventListener('click', function () { apri(pannello.hidden); });

  elenco.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.v2-notifica') : null;
    if (b) segnaLetta(b.getAttribute('data-id'));
  });

  tutte.addEventListener('click', function () {
    ids.forEach(function (id) { lette[id] = true; });
    Array.prototype.forEach.call(elenco.querySelectorAll('.v2-notifica.non-letta'), function (b) {
      b.classList.remove('non-letta');
      var sr = b.querySelector('.v2-solo-sr');
      if (sr) sr.parentNode.removeChild(sr);
    });
    salvaLette();
    aggiornaContatore();
    campanello.focus(); // il pulsante appena nascosto non deve lasciare la tastiera "nel vuoto"
  });

  document.addEventListener('click', function (e) {
    if (!pannello.hidden && !wrap.contains(e.target)) apri(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || pannello.hidden) return;
    var dentro = wrap.contains(document.activeElement);
    apri(false);
    if (dentro) campanello.focus();
  });

})();
