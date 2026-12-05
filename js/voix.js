/* voix.js — lecture à voix haute.

   On utilise la synthèse vocale intégrée au navigateur (speechSynthesis) :
   gratuite, déjà installée, et surtout **rien ne part sur Internet**.
   Les voix disponibles dépendent de l'appareil, donc on ne suppose jamais
   qu'une voix précise existe : on propose la liste réelle. */
(function (global) {
  'use strict';

  var synth = global.speechSynthesis;
  var dispo = !!synth;
  var voix = [];
  var choisie = null;
  var vitesse = 1;
  var auditeurs = [];
  var debloquee = false;

  function previent() {
    auditeurs.forEach(function (f) { f(voix, choisie); });
  }

  /* Range les voix de la langue demandée en premier. */
  function trier(liste, langue) {
    var pref = (langue || 'fr').slice(0, 2);
    return liste.slice().sort(function (a, b) {
      var aa = a.lang.slice(0, 2) === pref ? 0 : 1;
      var bb = b.lang.slice(0, 2) === pref ? 0 : 1;
      if (aa !== bb) return aa - bb;
      return a.name.localeCompare(b.name);
    });
  }

  function recharger() {
    if (!dispo) return;
    var liste = synth.getVoices() || [];
    if (!liste.length) return;               // pas encore prêtes
    voix = trier(liste, 'fr');

    // on reprend la voix enregistrée si elle existe encore sur l'appareil
    var memo = null;
    try { memo = localStorage.getItem('comon.voix'); } catch (e) {}
    choisie = voix.find(function (v) { return v.voiceURI === memo; })
           || voix.find(function (v) { return v.lang.slice(0, 2) === 'fr'; })
           || voix[0] || null;
    previent();
  }

  if (dispo) {
    recharger();
    // Android et Chrome chargent les voix en différé
    synth.addEventListener('voiceschanged', recharger);
    // iOS ne déclenche parfois rien : on retente quelques fois
    var essais = 0;
    var minuteur = setInterval(function () {
      if (voix.length || ++essais > 10) clearInterval(minuteur);
      else recharger();
    }, 300);
  }

  /* iOS n'autorise la synthèse qu'après un geste de l'utilisateur.
     On prononce donc un silence au tout premier appui. */
  function debloquer() {
    if (debloquee || !dispo) return;
    debloquee = true;
    try {
      var u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      synth.speak(u);
    } catch (e) {}
    if (!voix.length) recharger();
  }

  function dire(texte, quandFini) {
    if (!dispo || !texte) { if (quandFini) quandFini(); return; }
    try {
      synth.cancel();                        // on coupe ce qui était en cours
      var u = new SpeechSynthesisUtterance(texte);
      if (choisie) { u.voice = choisie; u.lang = choisie.lang; }
      else u.lang = 'fr-FR';
      u.rate = vitesse;
      u.pitch = 1;
      if (quandFini) {
        u.onend = quandFini;
        u.onerror = quandFini;
      }
      synth.speak(u);
    } catch (e) {
      if (quandFini) quandFini();
    }
  }

  /* Dire avec une voix imposée — c'est ce qui sert à la deuxième langue :
     le message traduit doit être prononcé par une voix de CETTE langue,
     pas par la voix française habituelle. */
  function direAvec(texte, laVoix, quandFini) {
    if (!dispo || !texte) { if (quandFini) quandFini(); return; }
    try {
      synth.cancel();
      var u = new SpeechSynthesisUtterance(texte);
      if (laVoix) { u.voice = laVoix; u.lang = laVoix.lang; }
      u.rate = vitesse;
      u.pitch = 1;
      if (quandFini) { u.onend = quandFini; u.onerror = quandFini; }
      synth.speak(u);
    } catch (e) {
      if (quandFini) quandFini();
    }
  }

  function taire() { if (dispo) { try { synth.cancel(); } catch (e) {} } }

  global.Voix = {
    disponible: function () { return dispo; },
    liste: function () { return voix; },
    courante: function () { return choisie; },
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
    dire: dire,
    direAvec: direAvec,
    taire: taire
  };
})(window);
