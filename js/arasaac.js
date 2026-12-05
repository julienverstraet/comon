/* arasaac.js — accès à la banque de pictogrammes ARASAAC.
   Repris et simplifié depuis Pictool : ici on n'a besoin que des images
   à l'écran (pas d'export PDF), plus la recherche et les traductions.

   L'API et les images autorisent le CORS : aucun serveur intermédiaire.
   Aucune donnée personnelle ne part : uniquement des mots de vocabulaire. */
(function (global) {
  'use strict';

  var API = 'https://api.arasaac.org/v1';
  var STATIC = 'https://static.arasaac.org/pictograms';

  /* 300 px suffit largement à l'écran, même sur un grand téléphone,
     et c'est la taille la plus souvent déjà en cache du navigateur. */
  function imageUrl(id, taille) {
    taille = taille || 300;
    return STATIC + '/' + id + '/' + id + '_' + taille + '.png';
  }

  /* Certaines langues glosent le mot entre parenthèses — en chinois,
     « （表示肯定的应答）是 » veut juste dire « 是 ». On retire la glose. */
  function nettoyer(mot) {
    var net = String(mot)
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    return net || String(mot).trim();
  }

  /* Choisir LE mot à afficher parmi ceux que renvoie ARASAAC.

     Les listes ne sont pas des traductions parallèles d'une langue à
     l'autre : prendre bêtement le premier donne « affirm » pour « oui »
     en anglais. Deux indices font mieux :
       - `hasLocution` : le mot a un enregistrement audio, donc c'est une
         entrée de référence et pas un synonyme de second rang ;
       - `type` : la catégorie grammaticale. Le mot courant d'une
         interjection comme « oui » porte un type plus élevé que les
         verbes voisins (« yes » 4 contre « affirm » 3).
     On garde donc : enregistré d'abord, puis type le plus élevé.
     Résultat vérifié : oui → yes, Ja, نعم, כן, 是. */
  function meilleurMot(keywords) {
    var liste = (keywords || []).filter(function (k) { return k && k.keyword; });
    if (!liste.length) return null;

    var enregistres = liste.filter(function (k) { return k.hasLocution; });
    var candidats = enregistres.length ? enregistres : liste;

    var meilleur = candidats[0];
    for (var i = 1; i < candidats.length; i++) {
      if ((candidats[i].type || 0) > (meilleur.type || 0)) meilleur = candidats[i];
    }
    return nettoyer(meilleur.keyword);
  }

  /* Recherche par mot : `bestsearch` donne les correspondances exactes,
     `search` élargit ensuite. Renvoie [{id, mot}]. */
  async function chercher(mot, langue) {
    var q = (mot || '').trim();
    if (!q) return [];
    langue = langue || 'fr';
    var enc = encodeURIComponent(q);
    var urls = [
      API + '/pictograms/' + langue + '/bestsearch/' + enc,
      API + '/pictograms/' + langue + '/search/' + enc
    ];

    var sortie = [];
    var vus = new Set();
    var joignable = false;

    for (var i = 0; i < urls.length; i++) {
      var liste;
      try {
        var res = await fetch(urls[i]);
        joignable = true;
        if (!res.ok) continue;               // 404 = aucun résultat
        liste = await res.json();
      } catch (err) {
        continue;
      }
      if (!Array.isArray(liste)) continue;

      for (var j = 0; j < liste.length; j++) {
        var p = liste[j];
        if (!p || !p._id || vus.has(p._id)) continue;
        vus.add(p._id);
        sortie.push({ id: p._id, mot: meilleurMot(p.keywords) || q });
        if (sortie.length >= 60) return sortie;
      }
    }

    if (!joignable) throw new Error('ARASAAC injoignable.');
    return sortie;
  }

  /* Étiquette d'un pictogramme dans une langue donnée.
     C'est ce qui permet de traduire sans aucun traducteur extérieur :
     le même dessin, le mot dans la langue voulue. */
  async function etiquette(id, langue) {
    try {
      var res = await fetch(API + '/pictograms/' + langue + '/' + id);
      if (!res.ok) return null;
      var p = await res.json();
      return meilleurMot(p.keywords);
    } catch (err) {
      return null;
    }
  }

  global.Arasaac = {
    imageUrl: imageUrl,
    chercher: chercher,
    etiquette: etiquette,
    meilleurMot: meilleurMot
  };
})(window);
