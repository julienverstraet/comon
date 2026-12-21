/* voix.js — lecture à voix haute.

   On utilise la synthèse vocale intégrée au navigateur (speechSynthesis) :
   gratuite, et déjà installée. Les voix disponibles dépendent de
   l'appareil, donc on ne suppose jamais qu'une voix précise existe : on
   propose la liste réelle.

   Une voix locale doit être attestée par le navigateur. Les autres
   demandent un choix explicite pour la langue et la séance en cours.
   Aucun texte n'est confié à la voix implicite du système.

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
  var lecture = 0;
  var annulerAttente = null;

  // Le dernier appui prime, même pendant le chargement d'une traduction.
  function reserver(annuler) {
    lecture++;
    if (annulerAttente) annulerAttente();
    annulerAttente = annuler || null;
    return lecture;
  }

  function voixDe(langue) {
    return voix.filter(function (v) {
      return v.lang.toLowerCase().split(/[-_]/)[0] === langue;
    });
  }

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

  var accords = Object.create(null);
  function estLocale(v) { return !!v && v.localService === true; }
  function signature(v) {
    return JSON.stringify([v.voiceURI, v.name, v.lang, v.localService]);
  }
  function permise(v, usage) {
    return estLocale(v) || !!(v && accords[usage] === signature(v));
  }
  function autoriser(v, usage) {
    if (v && !estLocale(v)) accords[usage] = signature(v);
    else delete accords[usage];
  }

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
    if (!liste.length && !voix.length) return;
    voix = trier(liste, 'fr');

    var memo = null;
    try { memo = localStorage.getItem('comon.voix'); } catch (e) {}
    var avant = choisie;
    var fr = voixDe('fr');
    choisie = fr.find(function (v) { return avant && signature(v) === signature(avant) && permise(v, 'principal'); })
           || fr.find(function (v) { return estLocale(v) && v.voiceURI === memo; })
           || fr.find(estLocale)
           || null;
    if (!choisie || estLocale(choisie)) delete accords.principal;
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
    return actuelles.find(function (x) { return signature(x) === signature(v); }) || null;
  }

  /* Envoi réel au moteur, en contournant les pièges WebKit. */
  function parler(u, quandFini, usage) {
    var numero = lecture;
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
      if (quandFini) quandFini(motif === 'interrupted' || motif === 'canceled');
    };

    // Safari laisse parfois la synthèse en pause après une interruption
    try { if (synth.paused) synth.resume(); } catch (e) {}

    var coupe = false;
    try {
      if (synth.speaking || synth.pending) { synth.cancel(); coupe = true; }
    } catch (e) {}

    var envoyer = function () {
      if (numero !== lecture) {
        if (quandFini) quandFini(true);
        return;
      }
      var active = voixValide(u.voice);
      if (!active || signature(active) !== signature(u.voice) || !permise(active, usage)) {
        noter('voix indisponible');
        if (quandFini) quandFini(false);
        recharger();
        return;
      }
      u.voice = active;
      try { synth.speak(u); }
      catch (err) { noter('speak refusé'); if (quandFini) quandFini(false); }
    };

    // sur WebKit, reparler trop vite après un cancel() ne produit rien
    if (coupe && webkitMobile) setTimeout(envoyer, 130);
    else envoyer();
  }

  function dire(texte, quandFini) {
    direAvec(texte, choisie, quandFini, 'principal');
  }

  function direAvec(texte, laVoix, quandFini, usage) {
    reserver();
    var v = voixValide(laVoix);
    if (!texte || !v || !permise(v, usage) || signature(v) !== signature(laVoix)) {
      if (quandFini) quandFini(false);
      if (laVoix && !v) recharger();
      return;
    }
    var u = new SpeechSynthesisUtterance(texte);
    u.voice = v;
    u.lang = v.lang;
    parler(u, quandFini, usage);
  }

  function amorcer() {
    var v = voixValide(choisie);
    if (!estLocale(v) || amorcee) return;
    amorcee = true;
    try {
      var u = new SpeechSynthesisUtterance('\u00A0');
      u.voice = v; u.lang = v.lang; u.volume = 0;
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

  function taire() {
    reserver();
    if (dispo) { try { synth.cancel(); } catch (e) {} }
  }

  /* De quoi comprendre un appareil qui reste muet, sans le deviner. */
  function diagnostic() {
    var fr = voixDe('fr');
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
    voixDe: voixDe,
    reserver: reserver,
    estEnCours: function (numero) { return numero === lecture; },
    courante: function () { return choisie; },
    estLocale: estLocale, permise: permise, autoriser: autoriser,
    choisir: function (uri) {
      var v = voixDe('fr').find(function (x) { return x.voiceURI === uri; });
      if (v && permise(v, 'principal')) {
        choisie = v;
        if (!estLocale(v)) return;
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
