import turtle
import time
import random
import os
import matplotlib
matplotlib.use("TkAgg")  # Correction macOS : le backend natif _macosx crashe avec plt.pause() (erreur GIL)
import matplotlib.pyplot as plt
from q_learning import QLearningAgent

# --- PARAMÈTRES ---
ACTIVER_IA = True  # Mets sur False pour jouer toi-même au clavier
VITESSE_IA = 0.05  # Vitesse d'observation. Appuie sur ESPACE en jeu pour passer à 0.0 (Vitesse max)
RESET_IA = True    # True = Efface la mémoire et remet les évolutions à 0 au démarrage
NB_OBSTACLES = 10  # Nombre d'obstacles aléatoires à chaque nouvelle partie
POMME_MOBILE = True  # True = La pomme se déplace et tente d'esquiver le serpent
FREQUENCE_POMME = 4  # La pomme bouge tous les N déplacements du serpent

step_counter = 0  # Compteur de pas pour rythmer les déplacements de la pomme

delay = VITESSE_IA if ACTIVER_IA else 0.1

# --- REMISE À ZÉRO DE L'IA ---
if RESET_IA and os.path.exists("q_model.json"):
    os.remove("q_model.json")

plot_scores = []
plot_mean_scores = []
total_score = 0

# --- SCORES ET IA ---
score = 0
try:
    with open("highscore.txt", "r") as f:
        high_score = int(f.read())
except:
    high_score = 0

# Initialisation de l'agent si l'IA est activée
agent = QLearningAgent() if ACTIVER_IA else None

# --- CRÉATION DE LA FENÊTRE TURTLE (EN PREMIER) ---
wn = turtle.Screen()
wn.title("Jeu Snake - IA Q-Learning (Espace = Turbo)")
wn.bgcolor("#aad751")
wn.setup(width=600, height=600)
wn.tracer(0)

# --- INITIALISATION MATPLOTLIB (APRÈS TURTLE) ---
plt.ion()  # Active le mode interactif pour le graphique en direct
fig = plt.figure()

# --- DESSIN DU DAMIER ---
grid_pen = turtle.Turtle()
grid_pen.speed(0)
grid_pen.hideturtle()

def draw_grid():
    grid_pen.up()
    # Grille parfaitement centrée sur des multiples de 20 (de -280 à 280)
    for x in range(-280, 281, 20):
        for y in range(-280, 281, 20):
            grid_pen.goto(x, y)
            grid_pen.down()
            grid_pen.shape("square")
            grid_pen.shapesize(1, 1)
            
            if ((x / 20) + (y / 20)) % 2 == 0:
                grid_pen.color("#a2d149")
            else:
                grid_pen.color("#aad751")
            
            grid_pen.stamp()
            grid_pen.up()

draw_grid()

# --- ÉLÉMENTS DU JEU ---
segments = []

# Tête
head = turtle.Turtle()
head.speed(0)
head.shape("square")
head.color("#388a34")
head.penup()
head.goto(0, 0)
head.direction = "stop"

# Corps initial
for _ in range(2):
    seg = turtle.Turtle()
    seg.speed(0)
    seg.shape("square")
    seg.color("#4caf50")
    seg.penup()
    seg.goto(0, -20 * (len(segments) + 1))
    segments.append(seg)

# Nourriture
food = turtle.Turtle()
food.speed(0)
food.shape("square")
food.color("#ff9800" if POMME_MOBILE else "#e74c3c")  # Orange si mobile, rouge si fixe
food.penup()
food.goto(0, 100)

# --- OBSTACLES ALÉATOIRES ---
obstacles = []          # Coordonnées [(x, y), ...] des obstacles de la partie en cours
obstacle_sprites = []   # Tortues graphiques associées (pour pouvoir les effacer)

def place_obstacles():
    """Tire NB_OBSTACLES positions aléatoires valides et les dessine.
    Évite : la zone de départ du serpent, la pomme, et les doublons."""
    # On efface les obstacles de la partie précédente
    for t in obstacle_sprites:
        t.hideturtle()
    obstacle_sprites.clear()
    obstacles.clear()
    
    while len(obstacles) < NB_OBSTACLES:
        x = random.randrange(-280, 281, 20)
        y = random.randrange(-280, 281, 20)
        # On ne place jamais d'obstacle près du centre (zone de départ du serpent)
        if abs(x) < 80 and abs(y) < 80:
            continue
        # Pas de doublon ni sur la pomme
        if (x, y) in obstacles or food.distance(x, y) < 20:
            continue
        obstacles.append((x, y))
        
        t = turtle.Turtle()
        t.speed(0)
        t.shape("square")
        t.color("#57534e")
        t.penup()
        t.goto(x, y)
        obstacle_sprites.append(t)

place_obstacles()

# --- POMME (placement et déplacement) ---
def is_cell_occupied(x, y, include_head=True):
    """Vérifie si une case (x, y) est occupée par un obstacle ou le serpent."""
    if (x, y) in obstacles:
        return True
    if include_head and head.distance(x, y) < 15:
        return True
    for seg in segments:
        if seg.distance(x, y) < 15:
            return True
    return False

def spawn_food():
    """Place la pomme sur une case libre (hors obstacles et hors serpent)."""
    while True:
        x = random.randrange(-280, 281, 20)
        y = random.randrange(-280, 281, 20)
        if not is_cell_occupied(x, y):
            food.goto(x, y)
            return

def move_food():
    """Déplace la pomme d'une case : elle fuit si le serpent est proche,
    sinon elle se déplace au hasard vers une case libre."""
    fx, fy = round(food.xcor()), round(food.ycor())
    hx, hy = round(head.xcor()), round(head.ycor())

    valid_moves = []
    for dx, dy in [(20, 0), (-20, 0), (0, 20), (0, -20)]:
        nx, ny = fx + dx, fy + dy
        # Rester dans la grille, éviter obstacles et corps du serpent
        if -280 <= nx <= 280 and -280 <= ny <= 280 and not is_cell_occupied(nx, ny, include_head=False):
            valid_moves.append((nx, ny))
    if not valid_moves:
        return

    # Serpent à 3 cases ou moins (distance de Manhattan) : 70% de chance d'esquiver
    if abs(fx - hx) + abs(fy - hy) <= 60 and random.random() < 0.7:
        nx, ny = max(valid_moves, key=lambda p: abs(p[0] - hx) + abs(p[1] - hy))
    else:
        nx, ny = random.choice(valid_moves)
    food.goto(nx, ny)

# Affichage du score sur l'écran de jeu
pen = turtle.Turtle()
pen.speed(0)
pen.shape("square")
pen.color("#2c5e1a")
pen.penup()
pen.hideturtle()
pen.goto(0, 260)

def update_score():
    pen.clear()
    texte = f"Score: {score}  High: {high_score}"
    if ACTIVER_IA:
        texte += f"  Évolutions: {agent.generations}"
    pen.write(texte, align="center", font=("Courier", 14, "bold"))

update_score()

# --- FONCTIONS DE DÉPLACEMENT ET CONTRÔLES ---
def go_up():
    if head.direction != "down": head.direction = "up"
def go_down():
    if head.direction != "up": head.direction = "down"
def go_left():
    if head.direction != "right": head.direction = "left"
def go_right():
    if head.direction != "left": head.direction = "right"

def move():
    if head.direction == "up": head.sety(head.ycor() + 20)
    if head.direction == "down": head.sety(head.ycor() - 20)
    if head.direction == "left": head.setx(head.xcor() - 20)
    if head.direction == "right": head.setx(head.xcor() + 20)

# Fonction pour basculer la vitesse avec ESPACE
def toggle_speed():
    global delay
    if not ACTIVER_IA: return # On ne l'active que si l'IA joue
    
    if delay == 0.0:
        delay = VITESSE_IA # Retour à la vitesse d'observation
    else:
        delay = 0.0 # Vitesse Turbo d'entraînement

# --- CONTRÔLES CLAVIER ---
wn.listen()
wn.onkeypress(go_up, "w")
wn.onkeypress(go_down, "s")
wn.onkeypress(go_left, "a")
wn.onkeypress(go_right, "d")
wn.onkeypress(go_up, "Up")
wn.onkeypress(go_down, "Down")
wn.onkeypress(go_left, "Left")
wn.onkeypress(go_right, "Right")
wn.onkeypress(toggle_speed, "space") # La touche Espace est maintenant liée !

# --- FONCTION GRAPHIQUE ---
def update_plot(current_score, generation):
    global total_score
    
    plot_scores.append(current_score)
    total_score += current_score
    if generation > 0:
        mean_score = total_score / generation
    else:
        mean_score = 0
    plot_mean_scores.append(mean_score)
    
    plt.clf()
    plt.title('Progression de l\'IA Q-Learning')
    plt.xlabel('Nombre d\'évolutions (Parties)')
    plt.ylabel('Score')
    
    plt.plot(plot_scores, label='Score de la partie', color='#a2d149')
    plt.plot(plot_mean_scores, label='Score moyen', color='#388a34', linewidth=2)
    
    plt.legend()
    plt.pause(0.001)

# --- RÉINITIALISATION ---
def reset_game():
    global score, delay, step_counter
    step_counter = 0
    head.goto(0, 0)
    head.direction = "stop"
    
    for segment in segments:
        segment.goto(1000, 1000)
    segments.clear()
    
    for _ in range(2):
        seg = turtle.Turtle()
        seg.speed(0)
        seg.shape("square")
        seg.color("#4caf50")
        seg.penup()
        seg.goto(0, -20 * (len(segments) + 1))
        segments.append(seg)
        
    # Nouveau terrain : on regénère des obstacles aléatoires et on replace la pomme
    place_obstacles()
    spawn_food()
    
    score = 0
    # Si un humain joue, on remet le delay à 0.1 pour réinitialiser la difficulté
    if not ACTIVER_IA:
        delay = 0.1 
    # (Si l'IA joue, on ne touche pas au 'delay' pour conserver le choix du Turbo ou non)
    
    update_score()

# --- FERMETURE PROPRE ---
# Sans ça, fermer la fenêtre avec la croix détruit le canevas pendant que la boucle
# tourne encore -> "_tkinter.TclError: invalid command name '.!canvas'"
running = True

def on_close():
    global running
    running = False

wn.getcanvas().winfo_toplevel().protocol("WM_DELETE_WINDOW", on_close)

# --- BOUCLE PRINCIPALE ---
while running:
    wn.update()
    
    # 1. État avant le mouvement (Pour l'IA)
    state = None
    if ACTIVER_IA:
        state = agent.get_state(head, food, segments, head.direction, obstacles)
        action = agent.get_action(state)
        # L'IA donne une action, on empêche le demi-tour immédiat
        if action == "up" and head.direction != "down": head.direction = "up"
        if action == "down" and head.direction != "up": head.direction = "down"
        if action == "left" and head.direction != "right": head.direction = "left"
        if action == "right" and head.direction != "left": head.direction = "right"

    # Déplacer le corps
    for index in range(len(segments)-1, 0, -1):
        x = segments[index-1].xcor()
        y = segments[index-1].ycor()
        segments[index].goto(x, y)
    if len(segments) > 0:
        x = head.xcor()
        y = head.ycor()
        segments[0].goto(x, y)

    # --- ON MESURE LA DISTANCE AVANT DE BOUGER ---
    old_distance = head.distance(food)

    move()
    step_counter += 1

    # Déplacement périodique de la pomme (uniquement si la partie a démarré)
    if POMME_MOBILE and head.direction != "stop" and step_counter % FREQUENCE_POMME == 0:
        move_food()

    # --- ON MESURE LA DISTANCE APRES AVOIR BOUGÉ ---
    new_distance = head.distance(food)
    
    # Évaluation pour l'IA
    if new_distance < old_distance:
        reward = 1    # Récompense : On se rapproche de la pomme !
    else:
        reward = -2   # Punition : On s'éloigne ou on tourne en rond !
        
    game_over = False

    # Collision avec les murs
    if head.xcor() > 280 or head.xcor() < -280 or head.ycor() > 280 or head.ycor() < -280:
        game_over = True
        reward = -10  # Grosse punition pour la mort

    # Collision avec le corps
    for segment in segments:
        if segment.distance(head) < 10:
            game_over = True
            reward = -10  # Grosse punition pour la mort

    # Collision avec un obstacle
    for (ox, oy) in obstacles:
        if head.distance(ox, oy) < 15:
            game_over = True
            reward = -10  # Grosse punition pour la mort

    # Manger la pomme
    if not game_over and head.distance(food) < 15:
        # Nouvelle pomme sur une case libre (ni obstacle, ni serpent)
        spawn_food()

        new_segment = turtle.Turtle()
        new_segment.speed(0)
        new_segment.shape("square")
        new_segment.color("#4caf50")
        new_segment.penup()
        # Placé sur le dernier segment (sinon il apparaît une frame en (0, 0))
        new_segment.goto(segments[-1].xcor(), segments[-1].ycor())
        segments.append(new_segment)
        
        score += 10
        reward = 10  # Grosse récompense pour avoir mangé
        if score > high_score:
            high_score = score
            with open("highscore.txt", "w") as f:
                f.write(str(high_score))
        update_score()

    # 2. Entraînement de l'IA (mise à jour de la Q-table)
    if ACTIVER_IA:
        next_state = agent.get_state(head, food, segments, head.direction, obstacles)
        agent.train(state, action, reward, next_state, game_over)

    # Gestion de la fin de partie
    if game_over:
        if ACTIVER_IA:
            update_plot(score, agent.generations)
        else:
            time.sleep(1) # Pause si le joueur humain meurt
        reset_game()

    # Pause pour régler la vitesse visuelle (IA ou Humain)
    if delay > 0:
        time.sleep(delay)

# Fenêtre fermée : on sauvegarde l'IA et on ferme tout proprement
if ACTIVER_IA:
    agent.save_model()
plt.close("all")
wn.bye()