/* app.js — l'interface de Com'On.

   Trois idées seulement :
   1. une phrase en cours, en haut ;
   2. un tableau de pictogrammes, au milieu, qui change quand on appuie ;
   3. un noyau de mots, en bas, qui ne change jamais.

   S'y ajoutent la deuxième langue (dire la même chose à quelqu'un qui ne
   parle pas français) et le tableau « à moi » (ses propres pictos et photos). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var elPhrase = $('phrase');
  var elVide   = $('phrase-vide');
  var elGrille = $('grille');
  var elFil    = $('fil');
  var elNoyau  = $('noyau');

  var phrase = [];                 // [{mot, picto, src}]
  var pile = [];                   // chemin : [{titre, cases, perso}]
  var direAuToucher = true;

  /* ============ Réglages enregistrés ============ */

  function lire(cle, defaut) {
    try {
      var v = localStorage.getItem('comon.' + cle);
      return v === null ? defaut : v;
    } catch (e) { return defaut; }
  }

  function ecrire(cle, valeur) {
    try { localStorage.setItem('comon.' + cle, String(valeur)); } catch (e) {}
  }

  /* ============ Construction d'une case ============ */

  function imageDe(donnee) {
    return donnee.src || (donnee.picto ? Arasaac.imageUrl(donnee.picto) : null);
  }

  function faireCase(donnee, dansNoyau) {
    var b = document.createElement('button');
    b.type = 'button';

    /* --- bouton de navigation (Retour) --- */
    if (donnee.nav) {
      b.className = 'case nav-case';
      b.dataset.nav = donnee.nav;
      b.setAttribute('aria-label', donnee.mot);
      var ic = document.createElement('span');
      ic.className = 'ic';
      ic.setAttribute('aria-hidden', 'true');
      ic.textContent = donnee.icone;
      var lb = document.createElement('span');
      lb.className = 'mot';
      lb.textContent = donnee.mot;
      b.append(ic, lb);
      b.addEventListener('click', function () {
        Voix.debloquer();
        remonter();
      });
      return b;
    }

    /* --- case « Ajouter » du tableau à moi --- */
    if (donnee.ajout) {
      b.className = 'case case-ajout';
      b.setAttribute('aria-label', 'Ajouter un mot ou une photo');
      var plus = document.createElement('span');
      plus.className = 'plus';
      plus.setAttribute('aria-hidden', 'true');
      plus.textContent = '+';
      var txt = document.createElement('span');
      txt.className = 'mot';
      txt.textContent = 'Ajouter';
      b.append(plus, txt);
      b.addEventListener('click', ouvrirAjouter);
      return b;
    }

    /* --- case de vocabulaire --- */
    b.className = 'case';
    b.dataset.type = donnee.type;
    if (donnee.picto) b.dataset.picto = donnee.picto;
    if (donnee.suite) b.dataset.suite = 'oui';
    b.setAttribute('aria-label',
      donnee.mot + (donnee.suite ? ', ouvre d\u2019autres choix' : ''));

    var src = imageDe(donnee);
    if (src) {
      var img = document.createElement('img');
      img.src = src;
      img.alt = '';
      img.decoding = 'async';
      if (!dansNoyau) img.loading = 'lazy';
      img.addEventListener('error', function () { img.style.display = 'none'; });
      b.appendChild(img);
    }

    var mot = document.createElement('span');
    mot.className = 'mot';
    mot.textContent = donnee.mot;
    b.appendChild(mot);

    // deuxième ligne : le même mot dans l'autre langue
    var trad = document.createElement('span');
    trad.className = 'mot-trad';
    trad.hidden = true;
    b.appendChild(trad);

    b.addEventListener('click', function () { appuyer(donnee); });
    return b;
  }

  /* Remplit (ou vide) la deuxième ligne de chaque case. */
  function majEtiquettes(racine) {
    var actif = Traduction.traduireEtiquettes();
    var inf = Traduction.infos();
    (racine || document).querySelectorAll('.case[data-picto]').forEach(function (c) {
      var el = c.querySelector('.mot-trad');
      if (!el) return;
      var m = actif ? Traduction.mot(Number(c.dataset.picto)) : null;
      el.textContent = m || '';
      el.hidden = !m;
      if (m && inf && inf.rtl) el.dir = 'rtl'; else el.removeAttribute('dir');
    });
  }

  /* Va chercher les mots manquants pour ce qui est à l'écran, puis
     rafraîchit les étiquettes. On ne charge que la planche affichée. */
  function chargerEtiquettesVisibles() {
    if (!Traduction.traduireEtiquettes()) { majEtiquettes(); return; }
    var ids = Array.from(document.querySelectorAll('.case[data-picto]'))
      .map(function (c) { return Number(c.dataset.picto); });
    majEtiquettes();
    Traduction.charger(ids).then(majEtiquettes).catch(function () {});
  }

  /* ============ Ce qui se passe quand on appuie ============ */

  function appuyer(donnee) {
    Voix.debloquer();

    // Une case « rangement » ne dit rien : elle ouvre seulement.
    if (!donnee.categorie) {
      ajouterAuMessage(donnee);
      if (direAuToucher) Voix.dire(donnee.mot);
    }

    // Une case qui a une suite ouvre l'enchaînement d'idées.
    if (donnee.suite) {
      pile.push({ titre: donnee.mot, cases: donnee.suite, perso: !!donnee.perso });
      afficher();
    }
  }

  function ajouterAuMessage(donnee) {
    phrase.push({ mot: donnee.mot, picto: donnee.picto || null, src: imageDe(donnee) });
    dessinerPhrase();
  }

  /* ============ La phrase en cours ============ */

  function dessinerPhrase() {
    elPhrase.querySelectorAll('.mot-phrase').forEach(function (n) { n.remove(); });
    elVide.hidden = phrase.length > 0;

    phrase.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mot-phrase';
      b.setAttribute('role', 'listitem');
      b.setAttribute('aria-label', m.mot);

      if (m.src) {
        var img = document.createElement('img');
        img.src = m.src;
        img.alt = '';
        img.addEventListener('error', function () { img.style.display = 'none'; });
        b.appendChild(img);
      }

      var s = document.createElement('span');
      s.textContent = m.mot;
      b.appendChild(s);

      b.addEventListener('click', function () { Voix.dire(m.mot); });
      elPhrase.appendChild(b);
    });

    elPhrase.scrollLeft = elPhrase.scrollWidth;

    var vide = phrase.length === 0;
    $('btn-dire').disabled = vide;
    $('btn-retirer').disabled = vide;
    $('btn-vider').disabled = vide;
    majBoutonTraduire();
    if (vide) cacherBandeau();
  }

  function texteDuMessage() {
    return phrase.map(function (m) { return m.mot; }).join(' ');
  }

  /* ============ Deuxième langue ============ */

  function majBoutonTraduire() {
    var b = $('btn-traduire');
    var code = Traduction.courante();
    if (!code) { b.hidden = true; return; }
    var inf = Traduction.infos();
    b.hidden = false;
    b.disabled = phrase.length === 0;
    $('lbl-traduire').textContent = code.toUpperCase();
    b.setAttribute('aria-label', 'Dire le message en ' + (inf ? inf.fr : code));
  }

  /* Le bouton de la barre du haut montre la langue choisie, pour qu'on
     voie d'un coup d'œil qu'une deuxième langue est active. */
  function majBoutonLangue() {
    var code = Traduction.courante();
    var b = $('btn-ouvrir-langue');
    var inf = Traduction.infos();
    $('code-langue').textContent = code ? code.toUpperCase() : '';
    $('code-langue').hidden = !code;
    $('icone-globe').hidden = !!code;
    b.classList.toggle('actif', !!code);
    b.setAttribute('aria-label', code
      ? 'Deuxième langue : ' + (inf ? inf.fr : code)
      : 'Choisir une deuxième langue');
  }

  function cacherBandeau() { $('bandeau-trad').hidden = true; }

  /* Traduit le message mot à mot — c'est-à-dire pictogramme par
     pictogramme — puis l'affiche en grand et le dit, si une voix de
     cette langue existe sur l'appareil. */
  async function direTraduit() {
    var code = Traduction.courante();
    if (!code || !phrase.length) return;
    var inf = Traduction.infos();

    // iOS n'autorise la parole que depuis un geste : on amorce ici,
    // avant l'attente réseau, sinon le message traduit reste muet.
    Voix.amorcer();

    var b = $('btn-traduire');
    b.disabled = true;

    var ids = phrase.map(function (m) { return m.picto; }).filter(Boolean);
    try { await Traduction.charger(ids); } catch (e) {}

    // un mot sans traduction reste en français plutôt que de disparaître
    var mots = phrase.map(function (m) {
      return (m.picto && Traduction.mot(m.picto)) || m.mot;
    });
    var texte = mots.join(' ');

    $('bandeau-langue').textContent = inf ? inf.nom : code;
    var t = $('bandeau-texte');
    t.textContent = texte;
    t.dir = (inf && inf.rtl) ? 'rtl' : 'ltr';
    $('bandeau-trad').hidden = false;

    var voix = Traduction.voixPour(code);
    if (voix) {
      Voix.direAvec(texte, voix);
    } else {
      $('bandeau-langue').textContent =
        (inf ? inf.nom : code) + ' — pas de voix sur cet appareil';
    }
    b.disabled = false;
  }

  /* ============ Navigation ============ */

  function courant() { return pile[pile.length - 1]; }

  function remonter() {
    if (pile.length > 1) { pile.pop(); afficher(); }
  }

  function rentrer() {
    pile = [{ titre: Tableaux.accueil.titre, cases: Tableaux.accueil.cases }];
    afficher();
  }

  /* Le tableau « à moi » est reconstruit à chaque affichage. */
  function casesPerso() {
    var out = [{ ajout: true }];
    Perso.liste().forEach(function (it) {
      out.push({
        mot: it.mot,
        picto: it.picto,
        src: it.src,
        type: it.photo ? 'personne' : 'nom',
        uid: it.uid
      });
    });
    return out;
  }

  function afficher() {
    var tab = courant();
    if (tab.perso) tab.cases = casesPerso();

    elGrille.replaceChildren();
    tab.cases.forEach(function (d) { elGrille.appendChild(faireCase(d)); });

    elFil.replaceChildren();
    pile.forEach(function (etape, i) {
      if (i > 0) {
        var sep = document.createElement('span');
        sep.className = 'sep';
        sep.textContent = '›';
        elFil.appendChild(sep);
      }
      var s = document.createElement('span');
      s.className = (i === pile.length - 1) ? 'ici' : '';
      s.textContent = etape.titre;
      elFil.appendChild(s);
    });

    elNoyau.querySelector('[data-nav="retour"]').disabled = pile.length <= 1;
    document.querySelector('.plateau').scrollTop = 0;
    chargerEtiquettesVisibles();
  }

  /* ============ Ajouter un mot à soi ============ */

  function ouvrirAjouter() {
    Voix.debloquer();
    majListeAjouts();
    if (!Perso.photosPossibles()) {
      /* Ouvert par double-clic (file://), le navigateur refuse le stockage
         des photos. Autant le dire franchement, et dire quoi faire. */
      $('note-photo').textContent = (location.protocol === 'file:')
        ? 'Les photos ne peuvent pas être enregistrées quand la page est ouverte '
          + 'directement depuis un fichier. Ouvre Com2019On par le petit serveur '
          + '(tools/serve.ps1, puis http://localhost:8100/) ou par la version en ligne. '
          + 'Le reste de l2019application fonctionne normalement.'
        : 'Ce navigateur ne peut pas enregistrer de photo (navigation privée ?).';
      $('btn-choisir-photo').disabled = true;
    }
    $('ajouter').showModal();
  }

  function changerVue(vue) {
    $('vue-picto').hidden = vue !== 'picto';
    $('vue-photo').hidden = vue !== 'photo';
    [['onglet-picto', 'picto'], ['onglet-photo', 'photo']].forEach(function (p) {
      var el = $(p[0]);
      el.classList.toggle('actif', p[1] === vue);
      el.setAttribute('aria-selected', p[1] === vue ? 'true' : 'false');
    });
  }

  async function chercherPictos(e) {
    e.preventDefault();
    var mot = $('mot-cherche').value.trim();
    if (!mot) return;
    var zone = $('resultats');
    var note = $('note-cherche');
    zone.replaceChildren();
    note.textContent = 'Recherche…';

    var res;
    try {
      res = await Arasaac.chercher(mot, 'fr');
    } catch (err) {
      note.textContent = 'ARASAAC est injoignable. Vérifie la connexion Internet.';
      return;
    }
    if (!res.length) {
      note.textContent = 'Aucun pictogramme pour « ' + mot +' ». Essaie un autre mot.';
      return;
    }
    note.textContent = 'Appuie sur un dessin pour l\u2019ajouter.';

    res.slice(0, 24).forEach(function (r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'resultat';
      b.setAttribute('aria-label', 'Ajouter ' + r.mot);
      var img = document.createElement('img');
      img.src = Arasaac.imageUrl(r.id);
      img.alt = '';
      img.loading = 'lazy';
      var s = document.createElement('span');
      s.textContent = r.mot;
      b.append(img, s);
      b.addEventListener('click', function () {
        Perso.ajouterPicto(r.id, r.mot);
        note.textContent = '« ' + r.mot + ' » ajouté dans « à moi ».';
        majListeAjouts();
      });
      zone.appendChild(b);
    });
  }

  async function prendrePhoto(e) {
    var fichier = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!fichier) return;
    var mot = $('mot-photo').value.trim();
    if (!mot) {
      $('note-photo').textContent = 'Écris d\u2019abord le mot à dire.';
      return;
    }
    $('note-photo').textContent = 'Enregistrement…';
    try {
      await Perso.ajouterPhoto(fichier, mot);
      $('note-photo').textContent = '« ' + mot + ' » ajouté dans « à moi ».';
      $('mot-photo').value = '';
      majListeAjouts();
    } catch (err) {
      $('note-photo').textContent = 'Photo non enregistrée : ' + err.message;
    }
  }

  function majListeAjouts() {
    var items = Perso.liste();
    $('mes-ajouts').hidden = items.length === 0;
    var zone = $('liste-ajouts');
    zone.replaceChildren();
    items.forEach(function (it) {
      var l = document.createElement('div');
      l.className = 'ajout';
      var img = document.createElement('img');
      img.src = it.src;
      img.alt = '';
      var s = document.createElement('span');
      s.textContent = it.mot;
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'btn-retirer-ajout';
      x.textContent = '✕';
      x.setAttribute('aria-label', 'Retirer ' + it.mot);
      x.addEventListener('click', async function () {
        await Perso.retirer(it.uid);
        majListeAjouts();
      });
      l.append(img, s, x);
      zone.appendChild(l);
    });
  }

  /* ============ Réglages ============ */

  function remplirVoix() {
    var sel = $('choix-voix');
    var liste = Voix.liste();
    var actuelle = Voix.courante();
    sel.replaceChildren();

    if (!Voix.disponible()) {
      $('note-voix').textContent =
        'Ce navigateur ne sait pas lire à voix haute. Essaie Chrome ou Safari.';
      sel.disabled = true;
      return;
    }
    if (!liste.length) {
      $('note-voix').textContent = 'Aucune voix trouvée pour l\u2019instant sur cet appareil.';
      return;
    }

    $('note-voix').textContent = '';
    liste.forEach(function (v) {
      var o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = v.name + ' (' + v.lang + ')';
      if (actuelle && v.voiceURI === actuelle.voiceURI) o.selected = true;
      sel.appendChild(o);
    });

    if (!liste.some(function (v) { return v.lang.slice(0, 2) === 'fr'; })) {
      $('note-voix').textContent =
        'Aucune voix française sur cet appareil. Tu peux en ajouter une dans les réglages du téléphone.';
    }
  }

  function remplirLangues() {
    var sel = $('choix-langue');
    if (sel.options.length) return;             // déjà rempli
    var vide = document.createElement('option');
    vide.value = '';
    vide.textContent = 'aucune';
    sel.appendChild(vide);
    Traduction.langues.forEach(function (l) {
      var o = document.createElement('option');
      o.value = l.code;
      o.textContent = l.nom + ' — ' + l.fr;
      sel.appendChild(o);
    });
    sel.value = Traduction.courante() || '';
  }

  function majNoteLangue() {
    var code = Traduction.courante();
    var note = $('note-langue');
    $('trad-etiquettes').disabled = !code;
    if (!code) { note.textContent = ''; return; }
    var inf = Traduction.infos();
    note.textContent = Traduction.voixPour(code)
      ? ''
      : 'Pas de voix ' + (inf ? inf.fr : code) + ' sur cet appareil : le message s\u2019affichera en grand, sans être dit.';
  }

  /* ---- Thème clair / sombre ----
     Par défaut on suit le réglage du téléphone. Dès que l'utilisateur
     appuie sur le bouton, son choix l'emporte et il est mémorisé. */

  function themeActuel() {
    var t = document.documentElement.dataset.theme;
    if (t === 'clair' || t === 'sombre') return t;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches)
      ? 'clair' : 'sombre';
  }

  function majBoutonTheme() {
    var clair = themeActuel() === 'clair';
    // on montre l'icône du thème vers lequel on irait
    $('icone-soleil').hidden = clair;
    $('icone-lune').hidden = !clair;
    $('btn-theme').setAttribute('aria-label',
      clair ? 'Passer en thème sombre' : 'Passer en thème clair');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = clair ? '#EEF2F6' : '#1D2733';
  }

  function appliquerTheme(t) {
    if (t === 'clair' || t === 'sombre') {
      document.documentElement.dataset.theme = t;
      ecrire('theme', t);
    } else {
      delete document.documentElement.dataset.theme;
      try { localStorage.removeItem('comon.theme'); } catch (e) {}
    }
    majBoutonTheme();
  }

  /* Un appareil muet ne dit pas pourquoi. Ce bloc donne de quoi le savoir
     sans avoir à deviner : ce que le navigateur annonce, et ce qui s'est
     réellement passé au dernier essai. */
  function majDiagnostic() {
    var d = Voix.diagnostic();
    $('diagnostic-voix').textContent = [
      'synthèse vocale : ' + (d.disponible ? 'oui' : 'non'),
      'voix trouvées : ' + d.nbVoix + ' (dont ' + d.nbVoixFr + ' en français)',
      'voix choisie : ' + d.voixChoisie,
      'parle en ce moment : ' + d.enCours + ' / en pause : ' + d.enPause,
      'moteur WebKit mobile : ' + (d.webkitMobile ? 'oui' : 'non'),
      'derniers essais : ' + (d.journal.length ? d.journal.join(' → ') : 'aucun'),
      navigator.userAgent
    ].join('\n');
  }

  function testerVoix() {
    Voix.debloquer();
    var r = $('resultat-test');
    r.textContent = 'Essai en cours…';
    majDiagnostic();
    Voix.dire('Bonjour, je suis la voix de Com\u2019On.', function () {
      var j = Voix.diagnostic().journal;
      var dernier = j[j.length - 1] || '';
      r.textContent = (dernier.indexOf('erreur') === 0 || dernier === 'speak refusé')
        ? 'Le téléphone a refusé : ' + dernier
        : 'La voix a parlé. Si tu n\u2019as rien entendu, regarde le volume et l\u2019interrupteur Silence.';
      majDiagnostic();
    });
    setTimeout(majDiagnostic, 800);
  }

  function appliquerTaille(t) {
    document.documentElement.dataset.taille = t;
    ecrire('taille', t);
  }

  /* ============ Démarrage ============ */

  async function demarrer() {
    try { await Perso.pret(); } catch (e) {}

    Tableaux.noyau.forEach(function (d) { elNoyau.appendChild(faireCase(d, true)); });

    var theme = lire('theme', '');
    if (theme === 'clair' || theme === 'sombre') document.documentElement.dataset.theme = theme;
    majBoutonTheme();

    var t = lire('taille', 'moyen');
    $('taille').value = t;
    appliquerTaille(t);

    var v = parseFloat(lire('vitesse', '1'));
    if (!isNaN(v)) { Voix.vitesse(v); $('vitesse').value = v; }
    $('val-vitesse').textContent = Voix.vitesse().toFixed(1).replace('.', ',');

    direAuToucher = lire('toucher', '1') === '1';
    $('dire-au-toucher').checked = direAuToucher;

    remplirLangues();
    $('trad-etiquettes').checked = Traduction.traduireEtiquettes();
    majBoutonLangue();

    rentrer();
    dessinerPhrase();

    // ---- phrase ----
    $('btn-dire').addEventListener('click', function () {
      Voix.debloquer();
      if (!phrase.length) return;
      var b = $('btn-dire');
      b.classList.add('parle');
      Voix.dire(texteDuMessage(), function () { b.classList.remove('parle'); });
    });

    $('btn-traduire').addEventListener('click', direTraduit);
    $('bandeau-trad').addEventListener('click', direTraduit);

    $('btn-retirer').addEventListener('click', function () {
      phrase.pop();
      dessinerPhrase();
    });

    $('btn-vider').addEventListener('click', function () {
      Voix.taire();
      phrase = [];
      dessinerPhrase();
    });

    // ---- navigation et réglages ----
    $('btn-accueil').addEventListener('click', function () {
      Voix.debloquer();
      rentrer();
    });

    $('btn-ouvrir-reglages').addEventListener('click', function () {
      remplirVoix();
      $('reglages').showModal();
    });
    $('btn-ouvrir-langue').addEventListener('click', function () {
      Voix.debloquer();
      majNoteLangue();
      $('panneau-langue').showModal();
    });
    $('btn-fermer-langue').addEventListener('click', function () { $('panneau-langue').close(); });

    $('btn-fermer-reglages').addEventListener('click', function () { $('reglages').close(); });
    $('btn-vie-privee').addEventListener('click', function () {
      $('reglages').close();
      $('vie-privee').showModal();
    });
    $('btn-fermer-vie-privee').addEventListener('click', function () { $('vie-privee').close(); });

    $('choix-voix').addEventListener('change', function (e) {
      Voix.choisir(e.target.value);
      Voix.dire('Bonjour');
    });

    $('vitesse').addEventListener('input', function (e) {
      var val = parseFloat(e.target.value);
      Voix.vitesse(val);
      $('val-vitesse').textContent = val.toFixed(1).replace('.', ',');
    });
    $('vitesse').addEventListener('change', function () { Voix.dire('Voilà ma vitesse'); });

    $('dire-au-toucher').addEventListener('change', function (e) {
      direAuToucher = e.target.checked;
      ecrire('toucher', direAuToucher ? '1' : '0');
    });

    $('taille').addEventListener('change', function (e) { appliquerTaille(e.target.value); });

    $('btn-tester-voix').addEventListener('click', testerVoix);
    $('bloc-diagnostic').addEventListener('toggle', function () {
      if ($('bloc-diagnostic').open) majDiagnostic();
    });

    $('btn-theme').addEventListener('click', function () {
      appliquerTheme(themeActuel() === 'clair' ? 'sombre' : 'clair');
    });

    // tant que l'utilisateur n'a rien choisi, on suit le téléphone
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: light)');
      var suivre = function () { if (!document.documentElement.dataset.theme) majBoutonTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', suivre);
      else if (mq.addListener) mq.addListener(suivre);
    }

    // ---- deuxième langue ----
    $('choix-langue').addEventListener('change', function (e) {
      Traduction.choisir(e.target.value || null);
      if (!e.target.value) $('trad-etiquettes').checked = false;
      majNoteLangue();
      majBoutonLangue();
      majBoutonTraduire();
      cacherBandeau();
      chargerEtiquettesVisibles();
    });

    $('trad-etiquettes').addEventListener('change', function (e) {
      Traduction.traduireEtiquettes(e.target.checked);
      chargerEtiquettesVisibles();
    });

    // ---- ajouter ----
    $('onglet-picto').addEventListener('click', function () { changerVue('picto'); });
    $('onglet-photo').addEventListener('click', function () { changerVue('photo'); });
    $('form-cherche').addEventListener('submit', chercherPictos);
    $('btn-choisir-photo').addEventListener('click', function () { $('fichier-photo').click(); });
    $('fichier-photo').addEventListener('change', prendrePhoto);
    $('btn-fermer-ajouter').addEventListener('click', function () {
      $('ajouter').close();
      if (courant().perso) afficher();        // on revoit ses ajouts tout de suite
    });

    Perso.auChangement(function () {
      if (courant() && courant().perso) afficher();
    });

    // la liste des voix peut arriver après coup (Android, iOS)
    Voix.auChangement(function () {
      if ($('reglages').open) remplirVoix();
      if ($('panneau-langue').open) majNoteLangue();
    });

    // ---- clavier ----
    document.addEventListener('keydown', function (e) {
      if (e.target.matches('input, select, textarea')) return;
      if (e.key === 'Escape' && pile.length > 1) { remonter(); e.preventDefault(); }
      if (e.key === 'Backspace') { phrase.pop(); dessinerPhrase(); e.preventDefault(); }
      if (e.key === 'Enter' && e.ctrlKey) { $('btn-dire').click(); e.preventDefault(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', demarrer);
  } else {
    demarrer();
  }
})();
