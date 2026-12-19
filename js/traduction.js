/* traduction.js — dire et afficher la même chose dans une autre langue.

   Pas de traducteur extérieur, pas de clé d'API, aucune phrase envoyée
   nulle part : un pictogramme ARASAAC porte déjà son mot dans chaque
   langue. On demande donc à ARASAAC l'étiquette du MÊME dessin dans la
   langue voulue. Le dessin ne change pas — c'est tout l'intérêt : les
   deux personnes regardent la même image.

   Les étiquettes obtenues sont gardées dans le navigateur, donc une
   langue déjà consultée fonctionne ensuite sans réseau. */
(function (global) {
  'use strict';

  /* Langues réellement servies par ARASAAC : chacune a été vérifiée sur
     deux pictogrammes. Celles qui renvoyaient du vide (danois, grec,
     estonien, letton, lituanien, macédonien, slovaque, albanais,
     ukrainien) ou des mots manifestement faux (suédois) sont écartées :
     mieux vaut ne pas proposer une langue que d'en proposer une fausse. */
  var LANGUES = [
    { code: 'ar',  nom: 'العربية',             fr: 'arabe',                  rtl: true },
    { code: 'bg',  nom: 'български',            fr: 'bulgare' },
    { code: 'ca',  nom: 'català',               fr: 'catalan' },
    { code: 'cs',  nom: 'čeština',              fr: 'tchèque' },
    { code: 'de',  nom: 'Deutsch',              fr: 'allemand' },
    { code: 'en',  nom: 'English',              fr: 'anglais' },
    { code: 'es',  nom: 'español',              fr: 'espagnol' },
    { code: 'eu',  nom: 'euskara',              fr: 'basque' },
    { code: 'fa',  nom: 'فارسی',                fr: 'persan',                 rtl: true },
    { code: 'gl',  nom: 'galego',               fr: 'galicien' },
    { code: 'he',  nom: 'עברית',                fr: 'hébreu',                 rtl: true },
    { code: 'hr',  nom: 'hrvatski',             fr: 'croate' },
    { code: 'hu',  nom: 'magyar',               fr: 'hongrois' },
    { code: 'it',  nom: 'italiano',             fr: 'italien' },
    { code: 'ko',  nom: '한국어',                fr: 'coréen' },
    { code: 'nl',  nom: 'Nederlands',           fr: 'néerlandais' },
    { code: 'pl',  nom: 'polski',               fr: 'polonais' },
    { code: 'pt',  nom: 'português',            fr: 'portugais' },
    { code: 'br',  nom: 'português do Brasil',  fr: 'portugais du Brésil' },
    { code: 'ro',  nom: 'română',               fr: 'roumain' },
    { code: 'ru',  nom: 'русский',              fr: 'russe' },
    { code: 'sl',  nom: 'slovenščina',          fr: 'slovène' },
    { code: 'sr',  nom: 'српски',               fr: 'serbe' },
    { code: 'tr',  nom: 'Türkçe',               fr: 'turc' },
    { code: 'zh',  nom: '中文',                  fr: 'chinois' }
  ];

  /* Le code ARASAAC n'est pas toujours celui des voix du navigateur. */
  var CODE_VOIX = { br: 'pt', val: 'ca', zh: 'zh', he: 'he' };

  var langue = null;          // code de la deuxième langue, ou null
  var etiquettes = false;     // traduire aussi les étiquettes des pictos
  var cache = {};             // { code: { id: mot } }
  var auditeurs = [];

  function lireCache(code) {
    if (cache[code]) return cache[code];
    var c = {};
    try {
      var brut = localStorage.getItem('comon.trad.' + code);
      if (brut) c = JSON.parse(brut) || {};
    } catch (e) { c = {}; }
    cache[code] = c;
    return c;
  }

  function ecrireCache(code) {
    try {
      localStorage.setItem('comon.trad.' + code, JSON.stringify(cache[code] || {}));
    } catch (e) {}                       // quota plein : on garde en mémoire
  }

  function infos(code) {
    return LANGUES.find(function (l) { return l.code === (code || langue); }) || null;
  }

  /* Va chercher les étiquettes manquantes pour une liste de pictogrammes.
     On ne charge que ce qui est à l'écran : une planche, pas les 13 000
     pictogrammes d'ARASAAC. */
  async function charger(ids, code) {
    code = code || langue;
    if (!code) return;
    var c = lireCache(code);
    var manquants = [];
    var vus = {};
    ids.forEach(function (id) {
      if (!id || vus[id]) return;
      vus[id] = 1;
      if (c[id] === undefined && !motVerifie(id, code) && !lirePerso(code)[id]) manquants.push(id);
    });
    if (!manquants.length) return;

    var lot = 6;
    for (var i = 0; i < manquants.length; i += lot) {
      var tranche = manquants.slice(i, i + lot);
      /* eslint-disable no-await-in-loop */
      await Promise.all(tranche.map(async function (id) {
        var nature = await natureFrancaise(id);
        var mot = await Arasaac.etiquette(id, code, nature);
        c[id] = mot || null;             // null = pas de mot dans cette langue
      }));
    }
    ecrireCache(code);
  }

  /* Nature grammaticale du mot français d'un pictogramme. On la demande
     une seule fois par pictogramme, puis on la garde : c'est elle qui
     évite de traduire « trop » par « aussi ». */
  var natures = null;

  function lireNatures() {
    if (natures) return natures;
    try { natures = JSON.parse(localStorage.getItem('comon.nature') || '{}'); }
    catch (e) { natures = {}; }
    return natures;
  }

  async function natureFrancaise(id) {
    var n = lireNatures();
    if (n[id] !== undefined) return n[id];
    n[id] = await Arasaac.natureMot(id, 'fr');
    try { localStorage.setItem('comon.nature', JSON.stringify(n)); } catch (e) {}
    return n[id];
  }

  /* Étiquette traduite d'un pictogramme, ou null si on ne l'a pas. */
  /* Trois sources, dans cet ordre :
       1. ce que l'utilisateur a corrigé sur son appareil ;
       2. ce qui a été vérifié à la main et livré avec l'application ;
       3. ce que renvoie ARASAAC.
     Ainsi une correction livrée s'applique tout de suite, même si
     l'ancien mot d'ARASAAC traîne encore dans le cache du téléphone. */
  function mot(id, code) {
    code = code || langue;
    if (!code) return null;
    var p = lirePerso(code)[id];
    if (p) return p;
    var v = motVerifie(id, code);
    if (v) return v;
    return lireCache(code)[id] || null;
  }

  /* Corriger un mot à la main. ARASAAC se trompe parfois de sens (en
     hébreu, le pictogramme « aimer » donne « goûter ») et personne ne
     peut le voir à part quelqu'un qui parle la langue. La correction
     s'écrit dans le même cache : elle vaut ensuite partout et pour
     toujours, sur cet appareil. */
  var perso = {};              // { code: { id: mot } } corrigé sur l'appareil

  function lirePerso(code) {
    if (perso[code]) return perso[code];
    var p = {};
    try {
      var brut = localStorage.getItem('comon.motperso.' + code);
      if (brut) p = JSON.parse(brut) || {};
    } catch (e) { p = {}; }
    perso[code] = p;
    return p;
  }

  function definirMot(id, mot, code) {
    code = code || langue;
    if (!code || !id) return;
    var p = lirePerso(code);
    var net = (mot || '').trim();
    if (net) p[id] = net; else delete p[id];
    try { localStorage.setItem('comon.motperso.' + code, JSON.stringify(p)); } catch (e) {}
  }

  /* Correction livrée avec l'application (voir corrections.js). */
  function motVerifie(id, code) {
    var t = global.Corrections && global.Corrections[code];
    return (t && t[id]) || null;
  }

  /* Toutes les voix du navigateur pour cette langue. Un appareil en a
     souvent plusieurs, de qualités très différentes : on les propose
     toutes plutôt que d'en imposer une. */
  function voixDisponibles(code) {
    code = code || langue;
    if (!code || !global.Voix) return [];
    var pref = CODE_VOIX[code] || code;
    return Voix.liste().filter(function (v) {
      return v.lang.slice(0, 2).toLowerCase() === pref;
    });
  }

  /* Voix retenue pour une langue, choisie par l'utilisateur. */
  var voixChoisies = {};

  function memoVoix(code) {
    if (voixChoisies[code] !== undefined) return voixChoisies[code];
    var m = null;
    try { m = localStorage.getItem('comon.voix.' + code); } catch (e) {}
    voixChoisies[code] = m;
    return m;
  }

  function choisirVoix(code, uri) {
    if (!code) return;
    voixChoisies[code] = uri || null;
    try {
      if (uri) localStorage.setItem('comon.voix.' + code, uri);
      else localStorage.removeItem('comon.voix.' + code);
    } catch (e) {}
  }

  /* Voix à employer : celle que l'utilisateur a choisie, sinon celle que
     le système désigne par défaut pour cette langue, sinon la première.

     À une nuance près, ajoutée en même temps que la mention « passe par
     Internet » : à défaut de choix explicite, on préfère une voix locale.
     La voix que le système désigne par défaut peut être une voix réseau —
     c'est le cas sur Chrome — et l'on enverrait alors le message traduit
     chez un tiers sans que personne l'ait demandé. Un choix explicite,
     lui, est toujours respecté : c'est celui de la personne, pas le
     nôtre. Et si l'appareil n'a que des voix réseau, on en prend quand
     même une : muet serait pire. */
  function voixPour(code) {
    code = code || langue;
    var liste = voixDisponibles(code);
    if (!liste.length) return null;
    var locale = function (x) { return !global.Voix || Voix.estLocale(x); };
    var uri = memoVoix(code);
    var v = uri && liste.find(function (x) { return x.voiceURI === uri; });
    return v
      || liste.find(function (x) { return x.default && locale(x); })
      || liste.find(locale)
      || liste.find(function (x) { return x.default; })
      || liste[0];
  }

  function previent() {
    auditeurs.forEach(function (f) { f(langue, etiquettes); });
  }

  function choisir(code) {
    langue = code || null;
    try {
      if (langue) localStorage.setItem('comon.langue', langue);
      else localStorage.removeItem('comon.langue');
    } catch (e) {}
    if (!langue) etiquettes = false;
    previent();
  }

  function traduireEtiquettes(oui) {
    if (oui === undefined) return etiquettes && !!langue;
    etiquettes = !!oui;
    try { localStorage.setItem('comon.trad-etiquettes', etiquettes ? '1' : '0'); } catch (e) {}
    previent();
  }

  // réglages mémorisés
  try {
    var m = localStorage.getItem('comon.langue');
    if (m && LANGUES.some(function (l) { return l.code === m; })) langue = m;
    etiquettes = localStorage.getItem('comon.trad-etiquettes') === '1';
  } catch (e) {}

  global.Traduction = {
    langues: LANGUES,
    courante: function () { return langue; },
    infos: infos,
    choisir: choisir,
    traduireEtiquettes: traduireEtiquettes,
    charger: charger,
    mot: mot,
    definirMot: definirMot,
    voixPour: voixPour,
    voixDisponibles: voixDisponibles,
    choisirVoix: choisirVoix,
    voixRetenue: memoVoix,
    auChangement: function (f) { auditeurs.push(f); }
  };
})(window);
