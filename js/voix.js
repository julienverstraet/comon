/* voix.js — lecture à voix haute.

   On utilise la synthèse vocale intégrée au navigateur (speechSynthesis) :
   gratuite, et déjà installée. Les voix disponibles dépendent de
   l'appareil, donc on ne suppose jamais qu'une voix précise existe : on
   propose la liste réelle.

   ---- Ce fichier a longtemps affirmé « rien ne part sur Internet ». ----

   C'était une approximation, et elle était fausse. La plupart des voix
   sont bien synthétisées sur l'appareil, mais Chrome en expose aussi qui
   ne le sont pas — les « Google … » : le texte à prononcer part chez
   Google, et l'audio revient. Avec une voix pareille, chaque message
   composé ici sortirait de l'appareil.

   On ne peut pas les écarter comme le fait Fun'On pour ses annonces de
   station : là-bas la voix est un agrément, ici elle est la fonction même
   de l'application. Sur un appareil qui n'aurait que des voix réseau, les
   interdire reviendrait à rendre Com'On muet — ce qui est pire.

   Trois mesures, donc, plutôt qu'une interdiction :

   - les voix locales passent DEVANT dans la liste, à langue égale. Le
     choix automatique tombe donc sur une voix locale dès qu'il en existe
     une, et c'est ce que presque tout le monde gardera ;
   - estLocale() permet de le DIRE dans l'interface, à côté de chaque voix
     concernée. Qui choisit une voix réseau doit le savoir ;
   - un choix déjà enregistré est respecté, réseau ou non : c'est celui de
     la personne, pas le nôtre.

   Le drapeau localService manque sur quelques moteurs. On ne peut alors
   que constater qu'il ne dit pas le contraire : la voix est traitée comme
   locale, et on ne prétend pas en savoir plus.

   iPhone et iPad (tous les navigateurs y compris Brave, Chrome et Firefox
   reposent sur WebKit) ont trois pièges, qui ont tous été rencontrés :

   1. un `speak()` lancé juste après un `cancel()` reste muet, et le moteur
      peut rester bloqué. On ne coupe donc que s'il y a vraiment quelque
      chose en cours, et on laisse passer un instant avant de reparler ;
   2. la parole doit partir d'un vrai geste de l'utilisateur. Après un
      `await` (le temps d'aller chercher une traduction, par exemple), on
      n'est plus dans le geste : il faut avoir amorcé la synthèse avant ;
   3. une voix retenue d'une ancienne liste n'est plus valable. On la
      retrouve par son identifiant dans la liste du moment.

   À savoir aussi : sur iPhone, le petit interrupteur Silence sur la
   tranche coupe le son de la synthèse vocale. */
(function (global) {
  'use strict';

  var synth = global.speechSynthesis;
  var dispo = !!synth;
  var voix = [];
  var choisie = null;
  var vitesse = 1;
  var auditeurs = [];
  var amorcee = false;
  var journal = [];

  /* iPadOS se présente comme un Mac : on le reconnaît au tactile. */
  var webkitMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function noter(quoi) {
    journal.push(quoi);
    if (journal.length > 5) journal.shift();
  }

  function previent() {
    auditeurs.forEach(function (f) { f(voix, choisie); });
  }

  /* Locale, sauf preuve du contraire. Voir l'en-tête du fichier. */
  function estLocale(v) { return !v || v.localService !== false; }

  /* Range les voix de la langue demandée en premier, puis les locales
     avant celles qui passent par Internet. Cet ordre n'est pas cosmétique :
     c'est lui qui décide la voix retenue par défaut, puisqu'on prend la
     première de la langue. */
  function trier(liste, langue) {
    var pref = (langue || 'fr').slice(0, 2);
    return liste.slice().sort(function (a, b) {
      var aa = a.lang.slice(0, 2) === pref ? 0 : 1;
      var bb = b.lang.slice(0, 2) === pref ? 0 : 1;
      if (aa !== bb) return aa - bb;
      var la = estLocale(a) ? 0 : 1;
      var lb = estLocale(b) ? 0 : 1;
      if (la !== lb) return la - lb;
      return a.name.localeCompare(b.name);
    });
  }

  function recharger() {
    if (!dispo) return;
    var liste = [];
    try { liste = synth.getVoices() || []; } catch (e) { liste = []; }
    if (!liste.length) return;               // pas encore prêtes
    voix = trier(liste, 'fr');

    var memo = null;
    try { memo = localStorage.getItem('comon.voix'); } catch (e) {}
    choisie = voix.find(function (v) { return v.voiceURI === memo; })
           || voix.find(function (v) { return v.lang.slice(0, 2) === 'fr'; })
           || voix[0] || null;
    previent();
  }

  if (dispo) {
    recharger();
    synth.addEventListener('voiceschanged', recharger);
    // iOS ne déclenche parfois rien : on retente quelques fois
    var essais = 0;
    var minuteur = setInterval(function () {
      if (voix.length || ++essais > 20) clearInterval(minuteur);
      else recharger();
    }, 300);
  }

  /* Une voix mémorisée peut venir d'une liste périmée : on la retrouve
     dans la liste actuelle, sinon on s'en passe et on garde la langue. */
  function voixValide(v) {
    if (!v || !dispo) return null;
    var actuelles = [];
    try { actuelles = synth.getVoices() || []; } catch (e) { return null; }
    if (actuelles.indexOf(v) >= 0) return v;
    return actuelles.find(function (x) { return x.voiceURI === v.voiceURI; }) || null;
  }

  /* Envoi réel au moteur, en contournant les pièges WebKit. */
  function parler(u, quandFini) {
    u.rate = vitesse;
    u.pitch = 1;
    u.onstart = function () { noter('parle'); };
    u.onend = function () { noter('fini'); if (quandFini) quandFini(); };
    u.onerror = function (e) {
      var motif = (e && e.error) || 'inconnue';
      // couper la parole en cours pour en dire une autre est normal :
      // ce n'est pas une panne, et ça ne doit pas inquiéter dans le diagnostic
      noter((motif === 'interrupted' || motif === 'canceled')
        ? 'coupé' : 'erreur : ' + motif);
      if (quandFini) quandFini();
    };

    // Safari laisse parfois la synthèse en pause après une interruption
    try { if (synth.paused) synth.resume(); } catch (e) {}

    var coupe = false;
    try {
      if (synth.speaking || synth.pending) { synth.cancel(); coupe = true; }
    } catch (e) {}

    var envoyer = function () {
      try { synth.speak(u); }
      catch (err) { noter('speak refusé'); if (quandFini) quandFini(); }
    };

    // sur WebKit, reparler trop vite après un cancel() ne produit rien
    if (coupe && webkitMobile) setTimeout(envoyer, 130);
    else envoyer();
  }

  function dire(texte, quandFini) {
    if (!dispo || !texte) { if (quandFini) quandFini(); return; }
    var u = new SpeechSynthesisUtterance(texte);
    var v = voixValide(choisie);
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'fr-FR'; }
    parler(u, quandFini);
  }

  /* Dire avec une voix imposée — c'est ce qui sert à la deuxième langue :
     le message traduit doit être prononcé par une voix de CETTE langue. */
  function direAvec(texte, laVoix, quandFini) {
    if (!dispo || !texte) { if (quandFini) quandFini(); return; }
    var u = new SpeechSynthesisUtterance(texte);
    var v = voixValide(laVoix);
    if (v) { u.voice = v; u.lang = v.lang; }
    else if (laVoix) { u.lang = laVoix.lang; }
    parler(u, quandFini);
  }

  /* À appeler DANS le gestionnaire de clic, avant toute attente réseau :
     une fois la synthèse amorcée par un geste, iOS autorise la parole
     qui viendra après. Silencieux et joué une seule fois. */
  function amorcer() {
    if (!dispo || amorcee) return;
    amorcee = true;
    try {
      var u = new SpeechSynthesisUtterance('\u00A0');
      u.volume = 0;
      synth.speak(u);
    } catch (e) {}
  }

  /* Appelé à chaque geste : on en profite pour (re)charger les voix.
     Surtout, on ne met PLUS de son muet dans la file ici — c'était lui
     que le cancel() suivant annulait, et le moteur restait coincé. */
  function debloquer() {
    if (!dispo) return;
    if (!voix.length) recharger();
  }

  function taire() { if (dispo) { try { synth.cancel(); } catch (e) {} } }

  /* De quoi comprendre un appareil qui reste muet, sans le deviner. */
  function diagnostic() {
    var fr = voix.filter(function (v) { return v.lang.slice(0, 2) === 'fr'; });
    return {
      disponible: dispo,
      nbVoix: voix.length,
      nbVoixFr: fr.length,
      nbVoixReseau: voix.filter(function (v) { return !estLocale(v); }).length,
      choisieEstLocale: estLocale(choisie),
      voixChoisie: choisie ? (choisie.name + ' (' + choisie.lang + ')') : 'aucune',
      enCours: dispo ? (synth.speaking ? 'oui' : 'non') : '—',
      enPause: dispo ? (synth.paused ? 'oui' : 'non') : '—',
      webkitMobile: webkitMobile,
      journal: journal.slice()
    };
  }

  global.Voix = {
    disponible: function () { return dispo; },
    liste: function () { return voix; },
    courante: function () { return choisie; },
    estLocale: estLocale,
    choisir: function (uri) {
      var v = voix.find(function (x) { return x.voiceURI === uri; });
      if (v) {
        choisie = v;
        try { localStorage.setItem('comon.voix', uri); } catch (e) {}
      }
    },
    vitesse: function (v) {
      if (v === undefined) return vitesse;
      vitesse = v;
      try { localStorage.setItem('comon.vitesse', String(v)); } catch (e) {}
    },
    auChangement: function (f) { auditeurs.push(f); if (voix.length) f(voix, choisie); },
    debloquer: debloquer,
    amorcer: amorcer,
    dire: dire,
    direAvec: direAvec,
    taire: taire,
    diagnostic: diagnostic
  };
})(window);
