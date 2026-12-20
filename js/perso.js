/* perso.js — le vocabulaire qu'on ajoute soi-même.

   Deux sortes d'ajouts :
     - un pictogramme pris dans ARASAAC (on ne garde que son numéro) ;
     - une photo personnelle (la maison du jeune, son éducateur, un objet
       précis de l'atelier).

   RGPD — c'est le point sensible de ce fichier : une photo d'un jeune est
   une donnée personnelle. Elle est donc redimensionnée puis rangée dans
   IndexedDB, **sur l'appareil et nulle part ailleurs**. Elle n'est jamais
   envoyée, ni à ARASAAC, ni à quiconque. Rien ici ne fait de requête
   réseau. Effacer les données du navigateur les supprime définitivement. */
(function (global) {
  'use strict';

  var BASE = 'comon';
  var STORE = 'photos';
  var CLE = 'comon.perso';
  var TAILLE_MAX = 420;        // px : lisible en grand sans peser lourd

  var items = [];              // [{uid, mot, picto} | {uid, mot, photo}]
  var images = {};             // { photoId: dataURL }
  var auditeurs = [];
  var bdd = null;
  var photosDispo = true;

  /* ---------- liste (localStorage) ---------- */

  function charger() {
    try {
      var brut = localStorage.getItem(CLE);
      items = brut ? (JSON.parse(brut) || []) : [];
    } catch (e) { items = []; }
    if (!Array.isArray(items)) items = [];
  }

  // Les mots temporaires restent utilisables. Aucune référence photo
  // n'est enregistrée avant la réussite de la transaction IndexedDB.
  var temporaires = new Set();
  function enregistrer(liste) {
    try {
      localStorage.setItem(CLE, JSON.stringify(liste.filter(function (it) {
        return !temporaires.has(it.uid);
      })));
      return true;
    } catch (e) { return false; }
  }

  function uid() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function previent() { auditeurs.forEach(function (f) { f(); }); }

  /* ---------- photos (IndexedDB) ---------- */

  function ouvrir() {
    return new Promise(function (resolve) {
      if (bdd) return resolve(bdd);
      var dem;
      try { dem = indexedDB.open(BASE, 1); }
      catch (e) { photosDispo = false; return resolve(null); }

      dem.onupgradeneeded = function () {
        var db = dem.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      dem.onsuccess = function () { bdd = dem.result; resolve(bdd); };
      dem.onerror = function () { photosDispo = false; resolve(null); };
    });
  }

  function lireToutesLesPhotos() {
    return new Promise(function (resolve) {
      if (!bdd) return resolve();
      var tx = bdd.transaction(STORE, 'readonly');
      var st = tx.objectStore(STORE);
      var cles = st.getAllKeys();
      var vals = st.getAll();
      tx.oncomplete = function () {
        (cles.result || []).forEach(function (k, i) { images[k] = (vals.result || [])[i]; });
        resolve();
      };
      tx.onerror = function () { resolve(); };
    });
  }

  function ecrirePhoto(cle, dataUrl) {
    return new Promise(function (resolve, reject) {
      if (!bdd) return reject(new Error('stockage photo indisponible'));
      var tx = bdd.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(dataUrl, cle);
      tx.oncomplete = function () { images[cle] = dataUrl; resolve(); };
      tx.onabort = tx.onerror = function () { reject(tx.error || new Error('écriture impossible')); };
    });
  }

  function effacerPhoto(cle) {
    if (!bdd) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var tx = bdd.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(cle);
      tx.oncomplete = function () { resolve(true); };
      tx.onabort = function () { resolve(false); };
    }).catch(function () { return false; });
  }

  /* Redimensionne la photo avant de la ranger : une photo de téléphone
     fait plusieurs méga-octets, une vignette lisible en fait quelques
     dizaines de kilo-octets. Tout se passe dans la page. */
  function reduire(fichier) {
    return new Promise(function (resolve, reject) {
      var lecteur = new FileReader();
      lecteur.onerror = function () { reject(new Error('photo illisible')); };
      lecteur.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('photo illisible')); };
        img.onload = function () {
          var k = Math.min(1, TAILLE_MAX / Math.max(img.width, img.height));
          var l = Math.max(1, Math.round(img.width * k));
          var h = Math.max(1, Math.round(img.height * k));
          var c = document.createElement('canvas');
          c.width = l; c.height = h;
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, l, h);
          ctx.drawImage(img, 0, 0, l, h);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = lecteur.result;
      };
      lecteur.readAsDataURL(fichier);
    });
  }

  /* ---------- interface publique ---------- */

  async function pret() {
    charger();
    await ouvrir();
    await lireToutesLesPhotos();
    return true;
  }

  /* Liste prête à afficher : chaque entrée a une adresse d'image. */
  function liste() {
    return items.map(function (it) {
      return {
        uid: it.uid, temporaire: temporaires.has(it.uid),
        mot: it.mot,
        picto: it.picto || null,
        photo: it.photo || null,
        src: it.photo ? images[it.photo] : Arasaac.imageUrl(it.picto)
      };
    }).filter(function (it) { return !!it.src; });
  }

  async function sauver(it) {
    if (it.photo) {
      try { await ecrirePhoto(it.uid, images[it.uid]); }
      catch (e) { return false; }
    }
    temporaires.delete(it.uid);
    var ok = enregistrer(items);
    if (!ok) {
      temporaires.add(it.uid);
      if (it.photo && !await effacerPhoto(it.uid)) {
        throw new Error('Une copie locale de la photo reste à retirer. Réessaie avant de fermer.');
      }
    }
    return ok;
  }

  function ajouterPicto(pictoId, mot) {
    var it = { uid: uid(), mot: String(mot || '').trim() || 'mot', picto: pictoId };
    items.push(it);
    var ok = enregistrer(items);
    if (!ok) temporaires.add(it.uid);
    previent();
    return ok;
  }

  async function ajouterPhoto(fichier, mot) {
    if (!photosDispo || !bdd) throw new Error('Photos indisponibles dans ce navigateur.');
    var dataUrl = await reduire(fichier);
    var cle = uid(), it = { uid: cle, mot: String(mot || '').trim() || 'photo', photo: cle };
    images[cle] = dataUrl;
    temporaires.add(cle);
    items.push(it);
    try { return await sauver(it); } finally { previent(); }
  }

  async function retirer(id) {
    var it = items.find(function (x) { return x.uid === id; });
    if (!it) return true;
    if (!temporaires.has(id) && !enregistrer(items.filter(function (x) { return x !== it; }))) return false;
    if (it.photo && !await effacerPhoto(it.photo)) {
      if (!enregistrer(items)) temporaires.add(id);
      return false;
    }
    delete images[id];
    temporaires.delete(id);
    items = items.filter(function (x) { return x !== it; });
    previent();
    return true;
  }

  async function reessayer(id) {
    var it = items.find(function (x) { return x.uid === id; });
    if (!it || !temporaires.has(id)) return true;
    var ok = await sauver(it);
    previent();
    return ok;
  }

  global.Perso = {
    pret: pret,
    liste: liste,
    ajouterPicto: ajouterPicto,
    ajouterPhoto: ajouterPhoto,
    retirer: retirer, reessayer: reessayer,
    photosPossibles: function () { return photosDispo && !!bdd; },
    auChangement: function (f) { auditeurs.push(f); }
  };
})(window);
