## GREG — Mathématiques, algorithme et entraînement du Q-learning


1. Expliquer l’apprentissage par renforcement : état, action, récompense et apprentissage par essais-erreurs.
2. Présenter l’état utilisé par l’agent : **11 critères booléens** décrivant les dangers, la direction du serpent et la position de la pomme.
3. Expliquer la table Q, l’équation de Bellman et le rôle de `α`, `γ` et de la stratégie `ε-greedy`.
4. Décrire les récompenses et les mécanismes de sécurité : actions possibles, prévention des demi-tours et recherche d’espace libre par **BFS / Flood Fill**.
5. Montrer comment l’agent s’entraîne et comment son modèle est enregistré.
6. Comparer les versions Python et JavaScript : elles reprennent les mêmes principes, mais certains détails du filtrage des actions diffèrent.

### Fichiers sous sa responsabilité

| Fichier | Rôle |
|---|---|
| `q_learning.py` | Agent Python : états, choix d’action, mise à jour Q et sauvegarde. |
| `headless_train.py` | Entraînement accéléré sans interface graphique. |
| `static/js/q_learning.js` | Agent JavaScript utilisé dans le navigateur. |
| `q_model.json` | Modèle sauvegardé contenant la Q-table et le nombre de générations. |
| `OPTIMISATIONS_IA.md` | Optimisations de l’algorithme et de l’IA. |



## MARIUS — Application Web, interface et déploiement


1. Présenter la page Web et ses éléments : plateau, statistiques, commandes, paramètres et graphique.
Aussi pourquoi on est passé àé une version sur le web
2. Expliquer le rôle du HTML et du CSS : structure de la page, composants et adaptation aux écrans.
3. Présenter Flask : affichage de la page et API permettant de lire, sauvegarder ou réinitialiser le modèle et de gérer le meilleur score.
4. Expliquer les échanges entre le navigateur et les routes API.
5. Présenter le lancement de l’application et le rôle de WSGI pour le déploiement.

### Fichiers sous sa responsabilité

| Fichier | Rôle |
|---|---|
| `templates/index.html` | Structure et composants de la page. |
| `static/css/style.css` | Mise en forme et responsive design. |
| `app.py` | Serveur Flask et routes API. |
| `wsgi.py` | Point d’entrée pour le déploiement. |
| `requirements.txt` | Dépendances nécessaires au projet. |
| `README.md` | Documentation générale, utilisation et déploiement. |
| `.gitignore` | Fichiers et dossiers exclus du suivi Git. |
| `highscore.txt` | Valeur sauvegardée du meilleur score, utilisée par le serveur et l’application. |


---

## Ju — Intégration de l’IA au moteur Snake


1. Présenter les éléments du jeu : grille, tête, corps, pomme et obstacles.
2. Décrire un tour de jeu : lire l’état, demander une action à l’agent, déplacer le serpent, détecter les collisions et calculer la récompense.
3. Montrer comment le moteur transmet les transitions à l’agent pour l’apprentissage.
4. Comparer les deux moteurs : la version bureau avec Turtle et la version Web avec Canvas.
5. Expliquer les commandes, les vitesses de jeu et l’affichage des scores et de la progression.

### Fichiers sous sa responsabilité

| Fichier | Rôle |
|---|---|
| `snake-game.py` | Moteur historique Turtle : déplacements, terrain, collisions et intégration de l’agent Python. |
| `static/js/game.js` | Moteur Canvas : simulation, rendu, commandes, récompenses et appels à l’agent JavaScript. |

connaître les méthodes de `static/js/q_learning.js` (c'est le fichier de greg)
