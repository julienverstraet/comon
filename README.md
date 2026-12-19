# Com'On

Une application de **communication alternative et améliorée (CAA)** qui marche dans un
navigateur, sur téléphone comme sur ordinateur, **sans rien installer et sans créer de compte**.

On appuie sur des images, l'application lit le message à voix haute.

## À quoi ça sert

Permettre à une personne qui a du mal à parler de **se faire comprendre**.

Pas besoin de faire une belle phrase : « manger · frites · encore » suffit à dire ce qu'on veut.
Les phrases complètes restent possibles, mais c'est l'idée qui compte.

## Comment ça marche

Appuyer sur une image fait deux choses à la fois :

1. le mot est **dit** et s'ajoute au message, en haut ;
2. si l'image a un **coin corné**, elle **ouvre la suite des idées** qui en découlent.

Par exemple : `je veux` → `manger` → `frites`. On avance d'idée en idée.

En bas de l'écran, une barre qui ne change jamais : **Retour, oui, non, encore, fini, aide-moi**.
Ce sont les mots dont on a besoin tout le temps, toujours au même endroit, sous le pouce.

Chaque mot du message porte une **croix** : on peut en enlever un au milieu, pas
seulement le dernier. Appuyer sur le mot lui-même le redit.

**Taper vite ne fait plus zoomer l'écran.** Sur un iPhone, deux tapes
rapprochées grossissent la page autour du point touché — et taper vite,
c'est tout le geste d'ici : une case, puis une autre, pour faire une phrase.
Les cases étaient déjà protégées ; le fond de la grille ne l'était pas, et
une tape qui les ratait de trois pixels comptait quand même. La règle est
maintenant sur toute la page. **Le zoom à deux doigts reste disponible** :
c'est lui qui sert à grossir les images, et seul le double-tape est retiré.
La même règle est dans les cinq applications.

La **loupe** en haut cherche une image parmi les 13 000 d'ARASAAC et l'ajoute au
tableau **mes images**, où tu peux aussi mettre tes propres photos.

## Clair ou sombre

Le bouton en haut à droite bascule entre le thème clair et le thème sombre.
Au premier lancement, l'application suit le réglage du téléphone ; dès que tu
appuies sur le bouton, ton choix est retenu.

**Les couleurs des pictogrammes ne changent jamais** : jaune pour les personnes,
vert pour les verbes, orange pour les mots-outils. Ce sont les mêmes repères que
sur les tableaux papier, dans les deux thèmes.

## Parler dans une autre langue

Dans les réglages, choisis une **deuxième langue**. Un bouton apparaît alors à côté
de « Dire » : il affiche le message en grand dans cette langue et le prononce, pour
que tu puisses tourner l'écran vers la personne en face.

Tu peux aussi faire écrire le mot étranger **sous** le mot français sur chaque picto.
Les deux restent affichés : tu lis ta langue, l'adulte qui t'accompagne lit le français.

Il n'y a **aucun traducteur en ligne** là-dedans. ARASAAC nomme déjà chaque dessin dans
chaque langue : on demande simplement le nom du même dessin. Rien de ce que tu dis ne
sort de l'appareil. Les mots sont parfois approximatifs — vérifie avant un échange important.

Si l'appareil n'a pas de voix pour cette langue, le message s'affiche quand même en grand.

## Ajouter ses propres mots et ses photos

Le tableau **« mes images »**, sur l'accueil, contient ce que tu ajoutes toi-même :

- **un pictogramme ARASAAC** : tu cherches un mot, tu appuies sur le dessin ;
- **une photo** : ta maison, ton éducateur, un objet précis de l'atelier.

La photo est réduite puis rangée dans la mémoire du navigateur. **Elle ne part nulle part.**
Pense à demander l'accord de la personne photographiée.

Pour retirer un ajout, rouvre « Ajouter » : la liste « Déjà ajoutés » est en bas.

## Corriger une traduction

Les mots en **anglais, espagnol, allemand, chinois, croate et arabe** ont été
relus un par un et les erreurs d'ARASAAC corrigées (`js/corrections.js`).
L'anglais, l'espagnol et l'allemand sont fiables ; le chinois, le croate et
l'arabe gagneraient encore à être relus par quelqu'un qui parle la langue.


Les mots traduits viennent d'ARASAAC et se trompent parfois de sens. Quand le
message traduit s'affiche, le bouton **✎** à côté liste les mots employés et te
laisse les corriger. La correction est gardée sur l'appareil et sert partout
ensuite.

Tu peux aussi **choisir la voix** de la deuxième langue : un appareil en propose
souvent plusieurs, de qualités très différentes. Le bouton « Écouter cette voix »
permet d'essayer avant de décider.

## Vie privée

- **Aucun compte, aucun serveur, aucun cookie, aucune mesure d'audience.**
- Les réglages (voix, vitesse) restent dans le navigateur de l'appareil.
- La voix est celle de l'appareil, et **les voix locales sont proposées en
  premier** : le choix automatique tombe sur l'une d'elles dès qu'il en existe
  une, et rien de ce que vous composez ne quitte alors l'appareil.
  **Mais certaines voix n'en sont pas.** Chrome en expose qui sont fabriquées
  sur Internet — les « Google… » : avec celles-là, le texte à prononcer part
  chez son fournisseur. Elles ne sont pas interdites, parce que sur un appareil
  qui n'en aurait pas d'autres, les écarter rendrait l'application muette, ce
  qui serait pire. Elles portent donc la mention **« passe par Internet »**
  dans la liste des voix, et un message le rappelle si vous en choisissez une.
- Les images viennent d'ARASAAC. L'appareil les télécharge directement : ces demandes ne
  contiennent **que des mots de vocabulaire**, jamais qui vous êtes ni ce que vous dites.

## Essayer

Le plus simple, et le plus fidèle à la version en ligne :

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

puis ouvrir http://localhost:8100/

Ouvrir `index.html` par double-clic marche aussi, à une réserve près : les
navigateurs refusent le stockage des photos sur une page ouverte depuis un
fichier (`file://`). L'ajout de photos est alors désactivé, et l'application
le dit clairement. Tout le reste — pictogrammes, voix, traduction — fonctionne.

## Changer le vocabulaire

Tout est dans **`js/tableaux.js`**, et seulement là. Une case s'écrit :

```js
c('manger', 2349, 'verbe', REPAS)
//  ↑ mot dit  ↑ n° ARASAAC  ↑ couleur  ↑ ce que ça ouvre (facultatif)
```

Les couleurs reprennent la **clé de Fitzgerald**, la même que sur les tableaux papier :

| type | couleur | exemples |
|---|---|---|
| `personne` | jaune | je, tu, maman |
| `verbe` | vert | manger, aller, jouer |
| `action` | vert pâle | s'essuyer, tirer la chasse |
| `nom` | blanc | pain, content, la tête |
| `question` | bleu | qui, quoi, où |
| `outil` | orange | encore, autre chose, aide-moi |
| `oui` / `non` | blanc bordé vert / rouge | oui, non |

Pour trouver le numéro d'un pictogramme : chercher le mot sur
[arasaac.org](https://arasaac.org), le numéro est dans l'adresse de l'image.

## Organisation du code

| fichier | rôle |
|---|---|
| `index.html` | la structure de la page |
| `css/app.css` | l'apparence, pensée pour le téléphone d'abord |
| `js/arasaac.js` | les images ARASAAC : adresses, recherche, étiquettes dans d'autres langues |
| `js/voix.js` | la lecture à voix haute |
| `js/traduction.js` | la deuxième langue : liste des langues, mots traduits, cache |
| `js/perso.js` | les ajouts personnels : pictogrammes et photos, rangés sur l'appareil |
| `js/tableaux.js` | **le vocabulaire et son arborescence** |
| `js/app.js` | l'assemblage |

## Pictogrammes

Pictogrammes : Sergio Palao pour [ARASAAC](https://arasaac.org), gouvernement d'Aragon,
licence **CC BY-NC-SA**. Usage non commercial, attribution obligatoire.

Com'On n'utilise aucun symbole propriétaire (ni PCS/Boardmaker, ni SymbolStix).

## Crédits

Le pied de l'interface porte, à l'écran uniquement :

> **Com'On** — application libre d'accès, pour les professionnels comme pour
> les familles, pour se faire comprendre au quotidien.
>
> Conçu par Julien, éducateur spécialisé — développé avec l'assistance de
> Claude (Anthropic).

Même convention que Pictool, et volontairement : un prénom et une fonction,
sans adresse de contact et sans mention d'établissement. En ligne, l'outil
n'engage que son auteur. Le **nom complet** ne figure qu'à un seul endroit,
le fichier `LICENSE`, où il identifie le titulaire du copyright.

## Licence

Le code de ce dépôt est sous licence **MIT**, au nom de Julien Verstraet — voir
[LICENSE](LICENSE). N'importe qui peut l'utiliser, l'héberger, le modifier et le
redistribuer, sans rien demander ni rien devoir ; en contrepartie il est fourni
sans garantie.

Com'On n'embarque **aucune bibliothèque tierce** : tout le code de ce dépôt est
couvert par cette licence, sans exception.

Les pictogrammes, eux, ne le sont pas. Ils restent sous **CC BY-NC-SA** — voir
la section [Pictogrammes](#pictogrammes) ci-dessus. L'application n'en contient
aucun : elle les télécharge au moment où elle les affiche.
