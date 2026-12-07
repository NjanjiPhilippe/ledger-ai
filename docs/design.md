# Règles de design — LedgerAI

Ces règles s'appliquent à tout écran du frontend. Les jetons vivent dans `frontend/src/styles.css`.

## Couleurs
| Rôle | Jeton | Pourquoi |
|---|---|---|
| Action principale et brouillons | `accent` (Mandarine, `#c2500a`) | Attire l'œil ; assez soutenu pour porter du texte blanc |
| Navigation, liens, débits | `azure` | Couleur de repérage |
| Crédits (barres) | `#e8710a` | Se distingue de l'Azur ; jamais utilisé pour du texte |
| Succès, comptabilisé | `positive` | |
| Erreur, destruction | `negative` | |
| Fonds et cartes | blanc, `fog`, `mist` | Les chiffres restent au premier plan |

- Débit et crédit ne sont jamais codés en rouge et vert : un débit n'est pas une mauvaise nouvelle.
- Un seul bouton Mandarine (`btn-primary`) par vue. Les actions secondaires, dont « Réessayer », sont en `btn-soft`.
- La couleur n'est jamais la seule information. Les statuts de compte (actif, inactif) ont aussi une icône.
- La Mandarine n'a que trois autres emplois : les brouillons, le bouton de confirmation d'un dialogue et la marque.

## Statuts d'écriture
Toujours via `app-entry-status` : icône, mot et couleur.

| Statut | Libellé | Icône | Couleur |
|---|---|---|---|
| `DRAFT` | Brouillon | crayon | Mandarine |
| `POSTED` | Comptabilisée | coche | vert |
| `REVERSED` | Extournée | flèche retour | gris |

## Tableau de bord
Chaque bloc répond à une question :
1. Où en est-on ? Quatre indicateurs : actif, résultat net, débits (équilibre), brouillons.
2. Que faire ? « À traiter » liste les brouillons.
3. D'où viennent les montants ? Sources des débits et des crédits : 4 comptes, puis « Autres ».
4. Que s'est-il passé ? Écritures récentes.

- Pas de graphique en anneau, de jauge ni de score sans action ou calcul explicable. Pour comparer des comptes, utiliser `app-account-sources` (tableau de bord et balance).
- N'afficher que ce que l'API fournit : pas de période ni de variation tant que la balance ne les gère pas.
- Cartes d'indicateurs blanches, sans dégradé ni icône décorative.

## Chiffres
- Montants en `tabular-nums`, formatés par le pipe `money` ; calculs avec `shared/money/decimal`, jamais en flottants.
- Dans les tableaux, montants alignés à droite.

## Accessibilité et états
- Cibles tactiles d'au moins 44 px.
- Chaque section gère chargement, erreur (avec « Réessayer ») et état vide.
- Tout texte passe par les fichiers de traduction (`fr` et `en`).

## Navigation

- Barre latérale claire (`fog`), sans icônes ni bouton d'action : le lien actif est en Azur pâle, le logo est « Ledger » + « AI » en Mandarine.
- La barre du haut porte les réglages de la personne : sélecteur de langue discret, puis menu utilisateur.
