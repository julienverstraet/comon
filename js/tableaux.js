/* tableaux.js — le vocabulaire et son arborescence.

   C'est le seul fichier à modifier pour changer ce que dit l'application.
   Chaque case s'écrit :  c('mot', idArasaac, 'type', suite)

   Les types donnent la couleur, reprise de la clé de Fitzgerald utilisée
   sur les TLA papier de l'IME, pour que les repères soient les mêmes :
     personne  jaune    je, tu, maman…
     verbe     vert     actions principales
     action    vert pâle  actions secondaires
     nom       blanc    objets, descripteurs, ressentis
     question  bleu     qui, quoi, où…
     outil     orange   mots-outils (encore, autre, aide-moi…)
     oui / non  blanc bordé de vert ou de rouge

   Une case qui a une `suite` ouvre d'autres idées quand on appuie dessus :
   elle est dite ET elle ouvre. C'est ça, l'enchaînement.
   Une case marquée `categorie` ne fait qu'ouvrir, sans rien dire
   (c'est un rangement, pas un mot). */
(function (global) {
  'use strict';

  function c(mot, picto, type, suite) {
    return { mot: mot, picto: picto, type: type || 'nom', suite: suite || null };
  }

  function cat(mot, picto, type, suite) {
    var o = c(mot, picto, type, suite);
    o.categorie = true;
    return o;
  }

  /* Le tableau « à moi » n'est pas écrit ici : l'application le remplit
     avec ce que l'utilisateur a ajouté (pictogrammes ARASAAC et photos). */
  function perso(mot, picto) {
    var o = cat(mot, picto, 'personne', []);
    o.perso = true;
    return o;
  }

  /* ---------- Sous-tableaux ---------- */

  var BOISSONS = [
    c('eau', 2248, 'nom'),
    c('lait', 2445, 'nom'),
    c('chaud', 2300, 'nom'),
    c('froid', 4652, 'nom'),
    c('encore', 37163, 'outil'),
    c('fini', 5358, 'outil')
  ];

  var REPAS = [
    c("j'ai faim", 7272, 'nom'),
    c("j'ai soif", 7273, 'nom'),
    c('boire', 2276, 'verbe', BOISSONS),
    c('pain', 2494, 'nom'),
    c('pâtes', 8652, 'nom'),
    c('riz', 6911, 'nom'),
    c('viande', 2316, 'nom'),
    c('poisson', 2520, 'nom'),
    c('légumes', 7130, 'nom'),
    c('frites', 2505, 'nom'),
    c('fromage', 2541, 'nom'),
    c('yaourt', 2618, 'nom'),
    c('fruit', 28339, 'nom'),
    c('pomme', 2462, 'nom'),
    c('gâteau', 2502, 'nom'),
    c('soupe', 2573, 'nom'),
    c('bon', 32340, 'nom'),
    c("j'aime pas", 30964, 'nom'),
    c('chaud', 2300, 'nom'),
    c('froid', 4652, 'nom'),
    c('couper', 2720, 'action'),
    c('aide-moi', 4570, 'outil'),
    c('encore', 37163, 'outil'),
    c('fini', 5358, 'outil')
  ];

  var TOILETTES = [
    c('faire pipi', 3429, 'verbe'),
    c('faire caca', 3428, 'verbe'),
    c('papier', 37261, 'nom'),
    c("s'asseoir", 6611, 'action'),
    c('se lever', 3175, 'action'),
    c('baisser le pantalon', 10143, 'action'),
    c("s'essuyer", 27869, 'action'),
    c('tirer la chasse', 36601, 'action'),
    c('se laver les mains', 8975, 'action'),
    c('aide-moi', 4570, 'outil'),
    c('tout seul', 7253, 'nom'),
    c('fini', 5358, 'outil')
  ];

  var MAL = [
    c('la tête', 2673, 'nom'),
    c('le ventre', 2786, 'nom'),
    c('la gorge', 3332, 'nom'),
    c('les dents', 10267, 'nom'),
    c("l'oreille", 2871, 'nom'),
    c('le bras', 2669, 'nom'),
    c('la jambe', 8666, 'nom'),
    c('la main', 2928, 'nom'),
    c('le pied', 2841, 'nom'),
    c('le dos', 2748, 'nom'),
    c("l'œil", 6573, 'nom'),
    c('le cœur', 2715, 'nom'),
    c('malade', 3308, 'nom'),
    c('le docteur', 2467, 'personne'),
    c("l'infirmière", 2375, 'personne'),
    c('aide-moi', 4570, 'outil')
  ];

  var SENTIMENTS = [
    c('content', 3245, 'nom'),
    c('triste', 2606, 'nom'),
    c('en colère', 35567, 'nom'),
    c('peur', 10261, 'nom'),
    c('fatigué', 2314, 'nom'),
    c('tout seul', 7253, 'nom'),
    c('malade', 3308, 'nom'),
    c('calme', 31310, 'nom'),
    c('bien', 5397, 'nom'),
    c('mal', 5504, 'nom'),
    c('pleurer', 3239, 'verbe'),
    c('trop', 25708, 'outil')
  ];

  var AUTOUR = [
    c('trop de bruit', 36165, 'nom'),
    c('la lumière', 8619, 'nom'),
    c('chaud', 2300, 'nom'),
    c('froid', 4652, 'nom'),
    c('la porte', 3244, 'nom'),
    c('une chaise', 3155, 'nom'),
    c('la table', 3129, 'nom'),
    c('mon manteau', 2242, 'nom'),
    c('mes chaussures', 2622, 'nom'),
    c('calme', 31310, 'nom'),
    c('trop', 25708, 'outil'),
    c('stop', 8289, 'outil')
  ];

  var ACTIVITES = [
    c('la musique', 24795, 'nom'),
    c('la télé', 25498, 'nom'),
    c('un jeu vidéo', 21945, 'nom'),
    c("l'ordinateur", 2487, 'nom'),
    c('un livre', 2450, 'nom'),
    c('dessiner', 5506, 'verbe'),
    c('un puzzle', 2540, 'nom'),
    c('le ballon', 2269, 'nom'),
    c('le vélo', 2277, 'nom'),
    c('danser', 2652, 'verbe'),
    c('chanter', 2315, 'verbe'),
    c('du sport', 7010, 'nom'),
    c('une promenade', 35111, 'nom'),
    c('dehors', 5475, 'nom'),
    c('une pause', 27339, 'nom'),
    c('le travail', 16087, 'nom')
  ];

  var LIEUX = [
    c('dehors', 5475, 'nom'),
    c('à la maison', 2317, 'nom'),
    c("à l'école", 3082, 'nom'),
    c('en classe', 5913, 'nom'),
    c('à la cuisine', 5965, 'nom'),
    c('dans ma chambre', 5988, 'nom'),
    c('à la salle de bain', 6930, 'nom'),
    c('aux toilettes', 2430, 'nom'),
    c('au jardin', 2434, 'nom'),
    c('à la piscine', 3142, 'nom'),
    c('au magasin', 9116, 'nom'),
    c('en voiture', 2339, 'nom'),
    c('en bus', 38090, 'nom')
  ];

  var SOCIAL = [
    c('bonjour', 6009, 'outil'),
    c('au revoir', 5896, 'outil'),
    c('merci', 8128, 'outil'),
    c("s'il te plaît", 38907, 'outil'),
    c('je ne sais pas', 7180, 'outil'),
    c("c'est mon tour", 7158, 'outil'),
    c('parler', 3345, 'verbe'),
    c('écouter', 2381, 'verbe'),
    c('regarder', 2474, 'verbe'),
    c('attends', 8109, 'outil'),
    c('viens', 2432, 'verbe'),
    c('aide-moi', 4570, 'outil')
  ];

  var PERSONNES = [
    c('je', 2617, 'personne'),
    c('tu', 2608, 'personne'),
    c('maman', 2458, 'personne'),
    c('papa', 2497, 'personne'),
    c('le docteur', 2467, 'personne'),
    c("l'infirmière", 2375, 'personne'),
    c('un monsieur', 4744, 'personne'),
    c('une dame', 4745, 'personne'),
    c('une fille', 2484, 'personne'),
    c('un garçon', 2485, 'personne'),
    c('des copains', 2255, 'personne')
  ];

  var QUESTIONS = [
    c('qui ?', 9853, 'question'),
    c('quoi ?', 22620, 'question'),
    c('où ?', 7764, 'question'),
    c('quand ?', 22621, 'question'),
    c('pourquoi ?', 24763, 'question'),
    c('comment ?', 22619, 'question'),
    c("aujourd'hui", 7131, 'nom'),
    c('demain', 7152, 'nom')
  ];

  var JE_VEUX = [
    c('manger', 2349, 'verbe', REPAS),
    c('boire', 2276, 'verbe', BOISSONS),
    c('aller', 2432, 'verbe', LIEUX),
    c('jouer', 2439, 'verbe', ACTIVITES),
    c('la musique', 24795, 'nom'),
    c('la télé', 25498, 'nom'),
    c('une pause', 27339, 'nom'),
    c('dormir', 2369, 'verbe'),
    c('aller aux toilettes', 2430, 'nom', TOILETTES),
    c('encore', 37163, 'outil'),
    c("c'est mon tour", 7158, 'outil'),
    c('autre chose', 17054, 'outil')
  ];

  /* ---------- Écran d'accueil ---------- */

  var ACCUEIL = [
    c('je veux', 5441, 'verbe', JE_VEUX),
    c('je me sens', 12359, 'verbe', SENTIMENTS),
    c("j'ai mal", 30620, 'nom', MAL),
    c('manger', 2349, 'verbe', REPAS),
    c('aux toilettes', 2430, 'nom', TOILETTES),
    c('jouer', 2439, 'verbe', ACTIVITES),
    perso('à moi', 30012),
    c('aller', 2432, 'verbe', LIEUX),
    c('bonjour', 6009, 'outil', SOCIAL),
    cat('autour de moi', 36165, 'nom', AUTOUR),
    cat('les gens', 7116, 'personne', PERSONNES),
    cat('les questions', 22620, 'question', QUESTIONS)
  ];

  /* ---------- Noyau : toujours sous le pouce ---------- */

  var NOYAU = [
    { nav: 'retour',  mot: 'Retour',  icone: '‹' },
    c('oui', 5583, 'oui'),
    c('non', 5525, 'non'),
    c('encore', 37163, 'outil'),
    c('fini', 5358, 'outil'),
    c('aide-moi', 4570, 'outil')
  ];

  global.Tableaux = {
    accueil: { titre: 'Accueil', cases: ACCUEIL },
    noyau: NOYAU
  };
})(window);
