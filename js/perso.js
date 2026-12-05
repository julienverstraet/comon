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

  function enregistrer() {
    try { localStorage.setItem(CLE, JSON.stringify(items)); } catch (e) {}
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
      tx.onerror = function () { reject(tx.error || new Error('écriture impossible')); };
    });
  }

  function effacerPhoto(cle) {
    return new Promise(function (resolve) {
      delete images[cle];
      if (!bdd) return resolve();
      var tx = bdd.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(cle);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { resolve(); };
    });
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
        uid: it.uid,
        mot: it.mot,
        picto: it.picto || null,
        photo: it.photo || null,
        src: it.photo ? images[it.photo] : Arasaac.imageUrl(it.picto)
      };
    }).filter(function (it) { return !!it.src; });
  }

  function ajouterPicto(pictoId, mot) {
    items.push({ uid: uid(), mot: String(mot || '').trim() || 'mot', picto: pictoId });
    enregistrer();
    previent();
  }

  async function ajouterPhoto(fichier, mot) {
    if (!photosDispo || !bdd) throw new Error('Ce navigateur ne peut pas enregistrer de photo.');
    var dataUrl = await reduire(fichier);
    var cle = uid();
    await ecrirePhoto(cle, dataUrl);
    items.push({ uid: cle, mot: String(mot || '').trim() || 'photo', photo: cle });
    enregistrer();
    previent();
  }

  async function retirer(id) {
    var i = items.findIndex(function (x) { return x.uid === id; });
    if (i < 0) return;
    if (items[i].photo) await effacerPhoto(items[i].photo);
    items.splice(i, 1);
    enregistrer();
    previent();
  }

  global.Perso = {
    pret: pret,
    liste: liste,
    ajouterPicto: ajouterPicto,
    ajouterPhoto: ajouterPhoto,
    retirer: retirer,
    photosPossibles: function () { return photosDispo && !!bdd; },
    auChangement: function (f) { auditeurs.push(f); }
  };
})(window);
