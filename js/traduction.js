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
      if (c[id] === undefined) manquants.push(id);
    });
    if (!manquants.length) return;

    var lot = 6;
    for (var i = 0; i < manquants.length; i += lot) {
      var tranche = manquants.slice(i, i + lot);
      /* eslint-disable no-await-in-loop */
      await Promise.all(tranche.map(async function (id) {
        var mot = await Arasaac.etiquette(id, code);
        c[id] = mot || null;             // null = pas de mot dans cette langue
      }));
    }
    ecrireCache(code);
  }

  /* Étiquette traduite d'un pictogramme, ou null si on ne l'a pas. */
  function mot(id, code) {
    code = code || langue;
    if (!code) return null;
    var m = lireCache(code)[id];
    return m || null;
  }

  /* Voix du navigateur correspondant à une langue, s'il y en a une. */
  function voixPour(code) {
    code = code || langue;
    if (!code || !global.Voix) return null;
    var pref = CODE_VOIX[code] || code;
    return Voix.liste().find(function (v) {
      return v.lang.slice(0, 2).toLowerCase() === pref;
    }) || null;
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
    voixPour: voixPour,
    auChangement: function (f) { auditeurs.push(f); }
  };
})(window);
