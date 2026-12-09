/**
 * Moteur de jeu Snake & Visualiseur d'IA Q-Learning
 * Compatible desktop & mobile, rendu Canvas 600x600, graphiques Chart.js en direct.
 */

// --- CONFIGURATION DE LA GRILLE (Identique à Turtle) ---
const CELL_SIZE = 20;
const GRID_MIN = -280;
const GRID_MAX = 280;
const CANVAS_SIZE = 600;
const MARGIN = 10; // (600 - 580) / 2 = 10px

// Couleurs du thème Snake Google / Turtle
const COLOR_BG_1 = "#aad751";
const COLOR_BG_2 = "#a2d149";
const COLOR_HEAD = "#388a34";
const COLOR_BODY = "#4caf50";
const COLOR_BODY_BORDER = "#388a34";
const COLOR_FOOD = "#e74c3c";
const COLOR_MOBILE_FOOD = "#ff9800";
const COLOR_OBSTACLE = "#57534e";
const COLOR_EYES = "#ffffff";
const COLOR_PUPILS = "#1b4d18";
const FOOD_MOVE_INTERVAL = 4;
const FOOD_EVASION_RANGE = 60;
const FOOD_EVASION_CHANCE = 0.7;
const DEFAULT_OBSTACLE_COUNT = 10;

// --- ÉTAT DU JEU ---
let head = { x: 0, y: 0, direction: "stop" };
let pendingDirection = null;
let segments = [];
let food = { x: 0, y: 100 };
let obstacles = [];
let mobileFoodEnabled = true;
let obstaclesEnabled = true;
let obstacleCount = DEFAULT_OBSTACLE_COUNT;
let score = 0;
let stepCounter = 0;
let highScore = 0;
let isRunning = false;
let gameMode = "ai"; // "ai" ou "human"
let speedMode = "normal"; // "slow", "normal", "turbo"

// Taux de rafraîchissement selon la vitesse (en ms)
const SPEEDS = {
    slow: 70,    // Lente : observation détaillée (14 pas/sec)
    normal: 25,  // Normale : dynamique et réactive (40 pas/sec)
    fast: 8,     // Rapide : très fluide et rapide (120 pas/sec)
    turbo: 0     // Turbo : batching multi-pas (~400 pas/sec, équivalent Turtle delay=0.0)
};

// Vitesses jouables par un humain (les vitesses IA sont bien trop rapides)
const HUMAN_SPEEDS = {
    slow: 160,
    normal: 110,
    fast: 75,
    turbo: 50
};

// Agent IA
const agent = new QLearningAgent();

// Variables de progression pour le graphique
let plotScores = [];
let plotMeanScores = [];
let totalScore = 0;
let chartInstance = null;

// Timer de boucle
let gameTimer = null;

// Éléments du DOM
const canvas = document.getElementById("snakeCanvas");
const ctx = canvas.getContext("2d");

const elScore = document.getElementById("valScore");
const elHighScore = document.getElementById("valHighScore");
const elGenerations = document.getElementById("valGenerations");
const elEpsilon = document.getElementById("valEpsilon");
const elStatesCount = document.getElementById("valStatesCount");
const elStatusBadge = document.getElementById("statusBadge");

const btnPlayPause = document.getElementById("btnPlayPause");
const btnReset = document.getElementById("btnReset");
const btnSave = document.getElementById("btnSave");
const btnResetModel = document.getElementById("btnResetModel");
const mobileFoodToggle = document.getElementById("mobileFoodToggle");
const obstaclesToggle = document.getElementById("obstaclesToggle");
const obstacleCountInput = document.getElementById("obstacleCount");
const obstacleCountValue = document.getElementById("obstacleCountValue");
const epsilonInput = document.getElementById("epsilonInput");
const epsilonValue = document.getElementById("epsilonValue");
const epsilonDecayToggle = document.getElementById("epsilonDecayToggle");
const alphaInput = document.getElementById("alphaInput");
const alphaValue = document.getElementById("alphaValue");
const learningSettings = document.getElementById("learningSettings");
mobileFoodToggle.checked = mobileFoodEnabled;
obstaclesToggle.checked = obstaclesEnabled;
obstacleCountInput.value = obstacleCount;

// --- CONVERSIONS DE COORDONNÉES TURTLE <-> CANVAS ---
// Turtle: (0,0) au centre, x [-280..280], y [-280..280]
// Canvas: (0,0) en haut à gauche
function turtleToCanvas(x, y) {
    const cx = (x + 300) - (CELL_SIZE / 2);
    const cy = (300 - y) - (CELL_SIZE / 2);
    return { cx, cy };
}

// --- INITIALISATION DU JEU ---
function initGame() {
    head = { x: 0, y: 0, direction: "stop" };
    pendingDirection = null;
    segments = [
        { x: 0, y: -20 },
        { x: 0, y: -40 }
    ];
    stepCounter = 0;
    score = 0;
    placeObstacles();
    spawnFood();
    updateStatsDisplay();
    draw();
}

function spawnFood() {
    const availableCells = [];
    for (let x = GRID_MIN; x <= GRID_MAX; x += CELL_SIZE) {
        for (let y = GRID_MIN; y <= GRID_MAX; y += CELL_SIZE) {
            if (!isCellOccupied(x, y)) {
                availableCells.push({ x, y });
            }
        }
    }
    if (availableCells.length === 0) return false;
    food = availableCells[Math.floor(Math.random() * availableCells.length)];
    return true;
}

function isCellOccupied(x, y, includeHead = true) {
    if (obstacles.some(obstacle => obstacle.x === x && obstacle.y === y)) return true;
    if (includeHead && head.x === x && head.y === y) return true;
    return segments.some(segment => segment.x === x && segment.y === y);
}

function placeObstacles() {
    obstacles = [];
    if (!obstaclesEnabled || obstacleCount === 0) return;

    const availableCells = [];
    for (let x = GRID_MIN; x <= GRID_MAX; x += CELL_SIZE) {
        for (let y = GRID_MIN; y <= GRID_MAX; y += CELL_SIZE) {
            if (Math.abs(x) < 80 && Math.abs(y) < 80) continue;
            if (isCellOccupied(x, y)) continue;
            if (food && food.x === x && food.y === y) continue;
            availableCells.push({ x, y });
        }
    }

    while (obstacles.length < obstacleCount && availableCells.length > 0) {
        const index = Math.floor(Math.random() * availableCells.length);
        obstacles.push(availableCells.splice(index, 1)[0]);
    }
}

function moveFood() {
    if (!mobileFoodEnabled) return;

    const directions = [
        { x: CELL_SIZE, y: 0 },
        { x: -CELL_SIZE, y: 0 },
        { x: 0, y: CELL_SIZE },
        { x: 0, y: -CELL_SIZE }
    ];
    const validMoves = directions
        .map(direction => ({ x: food.x + direction.x, y: food.y + direction.y }))
        .filter(position =>
            position.x >= GRID_MIN && position.x <= GRID_MAX &&
            position.y >= GRID_MIN && position.y <= GRID_MAX &&
            !isCellOccupied(position.x, position.y, false)
        );

    if (validMoves.length === 0) return;

    const distanceToHead = Math.abs(food.x - head.x) + Math.abs(food.y - head.y);
    if (distanceToHead <= FOOD_EVASION_RANGE && Math.random() < FOOD_EVASION_CHANCE) {
        food = validMoves.reduce((farthest, position) => {
            const distance = Math.abs(position.x - head.x) + Math.abs(position.y - head.y);
            const farthestDistance = Math.abs(farthest.x - head.x) + Math.abs(farthest.y - head.y);
            return distance > farthestDistance ? position : farthest;
        });
    } else {
        food = validMoves[Math.floor(Math.random() * validMoves.length)];
    }
}

// --- RENDU GRAPHIQUE ---
function drawGrid() {
    for (let x = GRID_MIN; x <= GRID_MAX; x += CELL_SIZE) {
        for (let y = GRID_MIN; y <= GRID_MAX; y += CELL_SIZE) {
            const { cx, cy } = turtleToCanvas(x, y);
            const isAlt = ((x / CELL_SIZE) + (y / CELL_SIZE)) % 2 === 0;
            ctx.fillStyle = isAlt ? COLOR_BG_2 : COLOR_BG_1;
            ctx.fillRect(cx, cy, CELL_SIZE, CELL_SIZE);
        }
    }
}

function drawApple() {
    const { cx, cy } = turtleToCanvas(food.x, food.y);
    const radius = CELL_SIZE / 2 - 2;
    const centerX = cx + CELL_SIZE / 2;
    const centerY = cy + CELL_SIZE / 2;

    // Corps de la pomme
    ctx.beginPath();
    ctx.fillStyle = mobileFoodEnabled ? COLOR_MOBILE_FOOD : COLOR_FOOD;
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();

    // Tige de la pomme
    ctx.beginPath();
    ctx.strokeStyle = "#795548";
    ctx.lineWidth = 2;
    ctx.moveTo(centerX, centerY - radius + 1);
    ctx.lineTo(centerX + 2, centerY - radius - 3);
    ctx.stroke();

    // Petite feuille verte
    ctx.beginPath();
    ctx.fillStyle = "#27ae60";
    ctx.ellipse(centerX + 4, centerY - radius - 2, 3, 1.5, Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
}

function drawObstacles() {
    obstacles.forEach(obstacle => {
        const { cx, cy } = turtleToCanvas(obstacle.x, obstacle.y);
        ctx.fillStyle = COLOR_OBSTACLE;
        roundRect(ctx, cx + 1, cy + 1, CELL_SIZE - 2, CELL_SIZE - 2, 3);
        ctx.fill();
    });
}

function drawSnake() {
    // Corps
    segments.forEach((seg, idx) => {
        const { cx, cy } = turtleToCanvas(seg.x, seg.y);
        ctx.fillStyle = COLOR_BODY;
        roundRect(ctx, cx + 1, cy + 1, CELL_SIZE - 2, CELL_SIZE - 2, 4);
        ctx.fill();
    });

    // Tête
    const { cx, cy } = turtleToCanvas(head.x, head.y);
    ctx.fillStyle = COLOR_HEAD;
    roundRect(ctx, cx + 1, cy + 1, CELL_SIZE - 2, CELL_SIZE - 2, 5);
    ctx.fill();

    // Yeux du serpent orientés selon la direction
    drawSnakeEyes(cx, cy, head.direction);
}

function drawSnakeEyes(cx, cy, direction) {
    const eyeRadius = 3;
    const pupilRadius = 1.5;
    let eye1 = { x: cx + 6, y: cy + 6 };
    let eye2 = { x: cx + 14, y: cy + 6 };
    let pupilOffset = { dx: 0, dy: 0 };

    if (direction === "up") {
        eye1 = { x: cx + 5, y: cy + 5 };
        eye2 = { x: cx + 15, y: cy + 5 };
        pupilOffset = { dx: 0, dy: -1 };
    } else if (direction === "down") {
        eye1 = { x: cx + 5, y: cy + 15 };
        eye2 = { x: cx + 15, y: cy + 15 };
        pupilOffset = { dx: 0, dy: 1 };
    } else if (direction === "left") {
        eye1 = { x: cx + 5, y: cy + 5 };
        eye2 = { x: cx + 5, y: cy + 15 };
        pupilOffset = { dx: -1, dy: 0 };
    } else if (direction === "right") {
        eye1 = { x: cx + 15, y: cy + 5 };
        eye2 = { x: cx + 15, y: cy + 15 };
        pupilOffset = { dx: 1, dy: 0 };
    }

    // Dessin yeux
    [eye1, eye2].forEach(pos => {
        ctx.beginPath();
        ctx.fillStyle = COLOR_EYES;
        ctx.arc(pos.x, pos.y, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = COLOR_PUPILS;
        ctx.arc(pos.x + pupilOffset.dx, pos.y + pupilOffset.dy, pupilRadius, 0, Math.PI * 2);
        ctx.fill();
    });
}

function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function draw() {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    drawGrid();
    drawObstacles();
    drawApple();
    drawSnake();
}

// --- TAILLE DU PLATEAU ---
// Quand le jeu et les paramètres sont côte à côte, le plateau est redimensionné
// pour que le bas de la barre de boutons du jeu soit aligné avec le bas du
// panneau "Simulation settings" (les deux colonnes ont la même hauteur).
const topSection = document.querySelector(".top-section");
const gameContainer = document.querySelector(".game-container");
const gameControls = document.querySelector(".game-controls");
const paramsCol = document.querySelector(".params-col");
const settingsCard = document.querySelector(".settings-card");
const stackedLayout = window.matchMedia("(max-width: 991.98px)"); // même seuil que style.css
const MIN_BOARD_SIZE = 240;

function syncBoardSize() {
    const root = document.documentElement;
    if (stackedLayout.matches) {
        // Paramètres sous le jeu : on garde la taille par défaut du CSS
        root.style.removeProperty("--board-size");
    } else {
        // Largeur maximale : le plateau ne doit pas faire déborder la page
        const gap = parseFloat(getComputedStyle(topSection).columnGap) || 0;
        const frame = gameContainer.getBoundingClientRect().width - canvas.getBoundingClientRect().width;
        const pageWidth = root.clientWidth - 2 * gap; // .main-wrapper : max-width = 100% - 2 × gap
        const maxSize = pageWidth - gap - paramsCol.getBoundingClientRect().width - frame;

        // Quelques passes suffisent : changer la taille peut modifier le retour
        // à la ligne de la barre de boutons, donc la hauteur de la colonne du jeu.
        for (let pass = 0; pass < 4; pass++) {
            const offset = settingsCard.getBoundingClientRect().bottom - gameControls.getBoundingClientRect().bottom;
            if (Math.abs(offset) < 0.5) break;
            const current = canvas.getBoundingClientRect().height;
            const size = Math.max(MIN_BOARD_SIZE, Math.min(maxSize, current + offset));
            if (Math.abs(size - current) < 0.5) break; // bloqué par la largeur de la fenêtre
            root.style.setProperty("--board-size", `${size}px`);
        }
    }
    updateCanvasResolution();
}

// Le canvas est dessiné à la résolution réelle de l'écran (taille affichée ×
// densité de pixels) pour rester net quelle que soit la taille du plateau.
// Le dessin garde ses coordonnées 600 × 600 grâce à la mise à l'échelle.
function updateCanvasResolution() {
    const displayed = canvas.getBoundingClientRect().width;
    const pixels = Math.round(displayed * (window.devicePixelRatio || 1));
    if (pixels <= 0 || canvas.width === pixels) return;
    canvas.width = pixels;
    canvas.height = pixels;
    const scale = pixels / CANVAS_SIZE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
}

// Recalcul quand la colonne des paramètres change de hauteur (polices chargées,
// textes traduits...) ou quand la fenêtre change de taille
new ResizeObserver(syncBoardSize).observe(paramsCol);
window.addEventListener("resize", syncBoardSize);

// --- LOGIQUE DU JEU & ÉTAPE RL ---
function simulationStep() {
    let stateKey = null;
    let action = null;

    if (gameMode === "human" && pendingDirection) {
        head.direction = pendingDirection;
        pendingDirection = null;
    }

    // 1. Choix de l'action si IA (avec analyse spatiale & Flood Fill)
    if (gameMode === "ai") {
        stateKey = agent.getStateKey(head, food, segments, head.direction, obstacles);
        // Q-Learning pur (comme la version Python) : sans le filet de sécurité Flood Fill,
        // l'IA part de ~0 et on voit réellement la courbe d'apprentissage monter.
        // Pour réactiver le filet : agent.getAction(stateKey, head, segments, head.direction, obstacles)
        action = agent.getAction(stateKey);

        // Empêcher demi-tour immédiat
        if (action === "up" && head.direction !== "down") head.direction = "up";
        if (action === "down" && head.direction !== "up") head.direction = "down";
        if (action === "left" && head.direction !== "right") head.direction = "left";
        if (action === "right" && head.direction !== "left") head.direction = "right";
    }

    // Serpent à l'arrêt (mode manuel, avant la première touche) : on ne fait rien,
    // sinon le corps se replie sur la tête et provoque une collision immédiate.
    if (head.direction === "stop") return;

    // Déplacement du corps
    for (let i = segments.length - 1; i > 0; i--) {
        segments[i].x = segments[i - 1].x;
        segments[i].y = segments[i - 1].y;
    }
    if (segments.length > 0) {
        segments[0].x = head.x;
        segments[0].y = head.y;
    }

    // Distance avant mouvement
    const oldDistance = Math.hypot(head.x - food.x, head.y - food.y);

    // Déplacement de la tête
    if (head.direction === "up") head.y += CELL_SIZE;
    if (head.direction === "down") head.y -= CELL_SIZE;
    if (head.direction === "left") head.x -= CELL_SIZE;
    if (head.direction === "right") head.x += CELL_SIZE;

    stepCounter += 1;
    if (mobileFoodEnabled && head.direction !== "stop" && stepCounter % FOOD_MOVE_INTERVAL === 0) {
        moveFood();
    }

    // Distance après mouvement
    const newDistance = Math.hypot(head.x - food.x, head.y - food.y);

    // Récompense équilibrée : +1.5 en rapprochement, -0.5 en éloignement (permet les détours stratégiques)
    let reward = (newDistance < oldDistance) ? 1.5 : -0.5;
    let gameOver = false;

    // Collision murs
    if (head.x > GRID_MAX || head.x < GRID_MIN || head.y > GRID_MAX || head.y < GRID_MIN) {
        gameOver = true;
        reward = -15;
    }

    // Collision corps
    for (let seg of segments) {
        if (Math.hypot(seg.x - head.x, seg.y - head.y) < 10) {
            gameOver = true;
            reward = -15;
            break;
        }
    }

    // Collision obstacles
    if (obstacles.some(obstacle => obstacle.x === head.x && obstacle.y === head.y)) {
        gameOver = true;
        reward = -15;
    }

    // Manger la pomme
    if (!gameOver && Math.hypot(head.x - food.x, head.y - food.y) < 15) {
        const hasMoreFood = spawnFood();
        segments.push({ x: head.x, y: head.y });
        const bonus = mobileFoodEnabled ? 15 : 10;
        score += bonus;
        reward = bonus;
        if (!hasMoreFood) gameOver = true;

        if (score > highScore) {
            highScore = score;
            saveHighScoreToServer(highScore);
        }
        updateStatsDisplay();
    }

    // 2. Entraînement de l'IA (mise à jour Q-Table)
    if (gameMode === "ai" && stateKey && action) {
        const nextStateKey = agent.getStateKey(head, food, segments, head.direction, obstacles);
        agent.train(stateKey, action, reward, nextStateKey, gameOver);
    }

    // 3. Gestion fin de partie
    if (gameOver) {
        if (gameMode === "ai") {
            updatePlot(score, agent.generations);
            // Pas de sauvegarde automatique : q_model.json n'est modifié que par
            // les boutons "Sauvegarder l'IA" et "Réinitialiser l'IA".
        }
        initGame();
    }
}

// Boucle principale d'exécution
function step() {
    if (!isRunning) return;

    if (speedMode === "turbo" && gameMode === "ai") {
        // En mode Turbo : batching de 5 pas par frame (comme le delay=0.0 de Turtle)
        const batchSize = 5;
        for (let i = 0; i < batchSize; i++) {
            simulationStep();
        }
        draw();
        gameTimer = setTimeout(step, 6);
    } else {
        simulationStep();
        draw();
        const speeds = gameMode === "human" ? HUMAN_SPEEDS : SPEEDS;
        const delay = speeds[speedMode] !== undefined ? speeds[speedMode] : 25;
        gameTimer = setTimeout(step, delay);
    }
}

function scheduleNextStep() {
    if (!isRunning) return;
    clearTimeout(gameTimer);
    step();
}

// --- GESTION DU GRAPHIQUE PROGRESSION (CHART.JS) ---
function initChart() {
    Chart.defaults.font.size = 13; // graphique en grand : textes plus lisibles
    const ctxChart = document.getElementById("progressChart").getContext("2d");
    chartInstance = new Chart(ctxChart, {
        type: "line",
        data: {
            datasets: [
                {
                    label: t("chart.gameScore"),
                    data: [],
                    borderColor: "#a2d149",
                    borderWidth: 1.5,
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: t("chart.meanScore"),
                    data: [],
                    borderColor: "#388a34",
                    borderWidth: 2.5,
                    pointRadius: 0,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            parsing: false,       // données déjà au format {x, y} (requis par la décimation)
            normalized: true,
            interaction: { mode: "nearest", axis: "x", intersect: false },
            scales: {
                x: {
                    type: "linear",   // axe numérique : 0, 20, 40... comme matplotlib
                    min: 0,
                    title: { display: true, text: t("chart.xAxis") },
                    ticks: { precision: 0 },
                    grid: { color: "rgba(0,0,0,0.05)" }
                },
                y: {
                    title: { display: true, text: t("chart.yAxis") },
                    beginAtZero: true,
                    suggestedMax: 200,   // l'axe démarre à 200 puis s'agrandit avec les scores
                    grid: { color: "rgba(0,0,0,0.05)" }
                }
            },
            plugins: {
                legend: { position: "top", align: "start", labels: { font: { size: 14 } } },
                // Garde le graphique fluide quand il y a des milliers d'évolutions
                decimation: { enabled: true, algorithm: "lttb", samples: 500 }
            }
        }
    });
}

// Retraduit les légendes et les titres d'axes après un changement de langue
function applyChartLabels() {
    if (!chartInstance) return;
    const [gameScoreDataset, meanScoreDataset] = chartInstance.data.datasets;
    gameScoreDataset.label = t("chart.gameScore");
    meanScoreDataset.label = t("chart.meanScore");
    chartInstance.options.scales.x.title.text = t("chart.xAxis");
    chartInstance.options.scales.y.title.text = t("chart.yAxis");
    chartInstance.update();
}

// Arrondit un pas brut à une valeur "ronde" : 1, 2, 5, 10, 20, 50, 100...
function niceStep(rawStep) {
    if (rawStep <= 1) return 1;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const residual = rawStep / magnitude;
    const nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
    return nice * magnitude;
}

function updatePlot(currentScore, generation) {
    plotScores.push(currentScore);
    totalScore += currentScore;
    // Moyenne sur les parties de cette session (agent.generations inclut les parties
    // des sessions précédentes chargées depuis le serveur, ce qui écrasait la moyenne vers 0)
    const meanScore = Number((totalScore / plotScores.length).toFixed(1));
    plotMeanScores.push(meanScore);

    // Toutes les évolutions sont affichées depuis la partie 0 (comme matplotlib) :
    // l'axe X s'étire au fur et à mesure au lieu de glisser.
    // (On réassigne des tableaux complets : avec la décimation, dataset.data renvoie
    // la version allégée, un push dessus perdrait des points.)
    if (chartInstance) {
        chartInstance.data.datasets[0].data = plotScores.map((y, x) => ({ x, y }));
        chartInstance.data.datasets[1].data = plotMeanScores.map((y, x) => ({ x, y }));
        // Axe des évolutions adaptatif : il s'arrête à la dernière partie et le pas
        // des graduations grandit avec le nombre de parties (1, 2, 5, 10, 20, 50...)
        const xScale = chartInstance.options.scales.x;
        xScale.max = Math.max(1, plotScores.length - 1);
        xScale.ticks.stepSize = niceStep(xScale.max / 8);   // ~6 à 8 graduations
        chartInstance.update();
    }

    updateStatsDisplay();
}

function updateStatsDisplay() {
    elScore.textContent = score;
    elHighScore.textContent = highScore;
    elGenerations.textContent = agent.generations;
    elEpsilon.textContent = formatEpsilon(agent.getCurrentEpsilon());
    elStatesCount.textContent = Object.keys(agent.q_table).length;
    updateLearningControls();
}

function formatEpsilon(value) {
    return (value * 100).toFixed(1) + "%";
}

// Curseurs epsilon / alpha : suivent les valeurs de l'agent (epsilon baisse
// à chaque partie quand la décroissance automatique est active)
function updateLearningControls() {
    epsilonInput.value = agent.epsilon;
    epsilonValue.textContent = formatEpsilon(agent.epsilon);
    epsilonDecayToggle.checked = agent.epsilonDecay;
    alphaInput.value = agent.alpha;
    alphaValue.textContent = agent.alpha.toFixed(2);
    updateRangeFill(epsilonInput);
    updateRangeFill(alphaInput);
}

// Remplit la piste d'un curseur jusqu'à sa valeur (variable CSS --fill, voir style.css)
function updateRangeFill(input) {
    const min = Number(input.min);
    const max = Number(input.max);
    const percent = max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0;
    input.style.setProperty("--fill", `${percent}%`);
}

// --- CONTRÔLES ET ÉVÉNEMENTS ---
// false tant que l'application n'a pas démarré (badge "Loading...", bouton "Start")
let hasStarted = false;

// Libellés du bouton Play/Pause et du badge d'état, dans la langue courante
function renderPlayState() {
    if (!hasStarted) {
        btnPlayPause.innerHTML = `<i class="bi bi-play-fill"></i> ${t("btn.start")}`;
        elStatusBadge.textContent = t("status.loading");
    } else if (isRunning) {
        btnPlayPause.innerHTML = `<i class="bi bi-pause-fill"></i> ${t("btn.pause")}`;
        btnPlayPause.className = "btn btn-warning";
        elStatusBadge.textContent = t("status.running");
        elStatusBadge.className = "badge bg-success";
    } else {
        btnPlayPause.innerHTML = `<i class="bi bi-play-fill"></i> ${t("btn.resume")}`;
        btnPlayPause.className = "btn btn-success";
        elStatusBadge.textContent = t("status.paused");
        elStatusBadge.className = "badge bg-secondary";
    }
}

function togglePlayPause() {
    isRunning = !isRunning;
    hasStarted = true;
    renderPlayState();
    if (isRunning) {
        scheduleNextStep();
    } else {
        clearTimeout(gameTimer);
    }
}

function setSpeed(newSpeed) {
    speedMode = newSpeed;
    document.querySelectorAll(".btn-speed").forEach(b => {
        b.classList.remove("active");
        if (b.dataset.speed === newSpeed) b.classList.add("active");
    });
    if (isRunning) {
        scheduleNextStep();
    }
}

function setMode(newMode) {
    gameMode = newMode;
    pendingDirection = null;
    document.querySelectorAll(".btn-mode").forEach(b => {
        b.classList.remove("active");
        if (b.dataset.mode === newMode) b.classList.add("active");
    });
    // Les réglages d'apprentissage ne concernent que l'IA
    learningSettings.disabled = newMode !== "ai";
    initGame();
}

function queueHumanDirection(direction) {
    // On interdit la direction qui ramènerait la tête sur le cou (segments[0]).
    // Plus fiable que de comparer avec head.direction : marche aussi au départ
    // (direction "stop") et en cas de deux appuis rapides dans le même tick.
    const deltas = { up: [0, CELL_SIZE], down: [0, -CELL_SIZE], left: [-CELL_SIZE, 0], right: [CELL_SIZE, 0] };
    const [dx, dy] = deltas[direction];
    const neck = segments[0];
    if (neck && neck.x === head.x + dx && neck.y === head.y + dy) return;
    pendingDirection = direction;
}

// Clavier : flèches, ZQSD / WASD, Espace (Turbo), P (Pause)
window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();

    // Empêcher les flèches de faire défiler la page (sauf dans un champ, ex. le slider d'obstacles)
    const tag = e.target.tagName;
    const inField = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
    if (!inField && ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
    }

    // Turbo toggle avec Espace
    if (e.code === "Space") {
        e.preventDefault();
        setSpeed(speedMode === "turbo" ? "normal" : "turbo");
        return;
    }

    // Pause avec P
    if (k === "p") {
        togglePlayPause();
        return;
    }

    // Direction (manuel ou humain)
    if (gameMode === "human") {
        if (k === "arrowup" || k === "z" || k === "w") {
            queueHumanDirection("up");
        } else if (k === "arrowdown" || k === "s") {
            queueHumanDirection("down");
        } else if (k === "arrowleft" || k === "q" || k === "a") {
            queueHumanDirection("left");
        } else if (k === "arrowright" || k === "d") {
            queueHumanDirection("right");
        }
    }
});

// Boutons directionnels à l'écran (mobile / souris)
document.querySelectorAll(".d-pad-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        const dir = btn.dataset.dir;
        if (gameMode === "human") {
            queueHumanDirection(dir);
        }
    });
});

// Boutons d'action
btnPlayPause.addEventListener("click", togglePlayPause);
// Remet toute la session à zéro : IA vierge, évolutions, score, high score et graphique
function resetSession() {
    agent.reset();
    highScore = 0;
    plotScores = [];
    plotMeanScores = [];
    totalScore = 0;
    if (chartInstance) {
        chartInstance.data.datasets[0].data = [];
        chartInstance.data.datasets[1].data = [];
        chartInstance.options.scales.x.max = undefined;
        chartInstance.options.scales.x.ticks.stepSize = undefined;
        chartInstance.update();
    }
    initGame(); // remet aussi le score à 0 et met à jour l'affichage
}

// "Rejouer" relance seulement une nouvelle partie : l'apprentissage de l'IA,
// le high score et le graphique sont conservés. Pour tout effacer, utiliser
// le bouton "Réinitialiser l'IA" (qui demande confirmation).
btnReset.addEventListener("click", initGame);

btnSave.addEventListener("click", () => saveModelToServer(true));
btnResetModel.addEventListener("click", resetModelOnServer);

document.querySelectorAll(".btn-speed").forEach(b => {
    b.addEventListener("click", () => setSpeed(b.dataset.speed));
});

document.querySelectorAll(".btn-mode").forEach(b => {
    b.addEventListener("click", () => setMode(b.dataset.mode));
});

function updateTerrainControls() {
    obstacleCountInput.disabled = !obstaclesEnabled;
    obstacleCountValue.textContent = obstaclesEnabled ? obstacleCount : "0";
    updateRangeFill(obstacleCountInput);
}

mobileFoodToggle.addEventListener("change", () => {
    mobileFoodEnabled = mobileFoodToggle.checked;
    initGame();
});

obstaclesToggle.addEventListener("change", () => {
    obstaclesEnabled = obstaclesToggle.checked;
    updateTerrainControls();
    initGame();
});

obstacleCountInput.addEventListener("input", () => {
    obstacleCount = Number(obstacleCountInput.value);
    updateTerrainControls();
});

obstacleCountInput.addEventListener("change", initGame);
updateTerrainControls();

// Hyperparamètres de l'IA, appliqués immédiatement (pas besoin de relancer la partie)
epsilonInput.addEventListener("input", () => {
    agent.setEpsilon(Number(epsilonInput.value));
    updateStatsDisplay();
});

alphaInput.addEventListener("input", () => {
    agent.setAlpha(Number(alphaInput.value));
    updateStatsDisplay();
});

epsilonDecayToggle.addEventListener("change", () => {
    agent.epsilonDecay = epsilonDecayToggle.checked;
});

// Changement de langue (bouton de la barre de navigation, voir i18n.js)
document.addEventListener("i18n:change", () => {
    renderPlayState();
    applyChartLabels();
    syncBoardSize(); // les textes sous le plateau changent de longueur
});

// --- INTERACTIONS AVEC L'API FLASK ---
async function saveModelToServer(showToast = true) {
    try {
        const payload = agent.exportModel();
        const res = await fetch("/api/model", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok && showToast) {
            alert(t("msg.saved", {
                generations: payload.generations,
                states: Object.keys(payload.q_table).length
            }));
        }
    } catch (err) {
        console.error("Erreur lors de la sauvegarde du modèle :", err);
    }
}

async function saveHighScoreToServer(scoreVal) {
    try {
        await fetch("/api/highscore", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ score: scoreVal })
        });
    } catch (err) {
        console.warn("Erreur synchronisation highscore :", err);
    }
}

async function resetModelOnServer() {
    if (!confirm(t("msg.confirmReset"))) {
        return;
    }
    try {
        const res = await fetch("/api/model/reset", { method: "POST" });
        if (res.ok) {
            resetSession();
            alert(t("msg.resetDone"));
        }
    } catch (err) {
        console.error("Erreur réinitialisation :", err);
    }
}

// --- DÉMARRAGE DE L'APPLICATION ---
async function startApp() {
    renderPlayState();
    initChart();
    resetSession();
    // Recharge le modèle sauvegardé sur le serveur (q_model.json) pour reprendre
    // l'apprentissage là où il en était. Sans ça, la sauvegarde automatique
    // écraserait le bon modèle par une IA vierge au bout de quelques parties.
    try {
        const res = await fetch("/api/model");
        if (res.ok) {
            agent.loadModel(await res.json());
        }
    } catch (err) {
        console.warn("Impossible de charger le modèle depuis le serveur :", err);
    }
    updateStatsDisplay();
    // Démarrage automatique
    togglePlayPause();
}

window.addEventListener("DOMContentLoaded", startApp);
