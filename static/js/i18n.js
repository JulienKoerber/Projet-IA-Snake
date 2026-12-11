/**
 * Traductions de l'interface (anglais par défaut, français en option).
 * - Les éléments HTML portant data-i18n="clé" reçoivent le texte traduit.
 * - t("clé", { param }) renvoie un texte traduit pour le JavaScript (game.js).
 * - Le choix de langue est mémorisé dans le navigateur (localStorage).
 */
const I18N = {
    en: {
        "page.title": "Snake AI",
        "brand": "Snake AI - Grégory Runser - Marius Keltz - Julien Koerber",
        "nav.project": "ENSISA - AI Project",
        "lang.switch": "Français",
        "lang.switchTitle": "Passer en français",

        "btn.start": "Start",
        "btn.pause": "Pause",
        "btn.resume": "Resume",
        "btn.replay": "Replay",
        "status.loading": "Loading...",
        "status.running": "Running",
        "status.paused": "Paused",
        "key.space": "Space",
        "key.arrows": "Arrows",
        "key.letters": "WASD",

        "stat.score": "Score",
        "stat.highScore": "High Score",
        "stat.generations": "Generations",
        "stat.epsilon": "Exploration (Epsilon)",
        "stat.states": "Stored states (Q-Table)",

        "settings.title": "Simulation settings",
        "settings.mode": "Game mode",
        "mode.ai": "Q-Learning AI",
        "mode.human": "Manual player",
        "settings.learning": "Learning (Q-Learning)",
        "learning.aiOnly": "AI mode only",
        "learning.epsilon": "Exploration ε",
        "learning.alpha": "Learning rate α",
        "learning.decay": "Auto-decay ε (−0.1% per game)",
        "settings.terrain": "Board",
        "terrain.mobileFood": "Moving, evasive apple",
        "terrain.obstacles": "Random obstacles",
        "terrain.obstacleCount": "Number of obstacles",
        "settings.speed": "Observation speed",
        "speed.slow": "Slow",
        "speed.normal": "Normal",
        "speed.fast": "Fast",
        "speed.turbo": "Turbo",
        "btn.saveModel": "Save AI",
        "btn.resetModel": "Reset AI",

        "chart.title": "AI progress (score per game)",
        "chart.gameScore": "Game score",
        "chart.meanScore": "Mean score",
        "chart.xAxis": "Number of generations (games)",
        "chart.yAxis": "Score",

        "footer": "Snake AI Project • Q-Learning Network",

        "msg.saved": "Model saved successfully on the server!\n({generations} generations, {states} states)",
        "msg.confirmReset": "Warning: do you really want to erase the AI's memory and reset the generations to zero?",
        "msg.resetDone": "Memory reset to zero!"
    },
    fr: {
        "page.title": "Snake IA",
        "brand": "Snake IA - Grégory Runser - Marius Keltz - Julien Koerber",
        "nav.project": "ENSISA - Projet IA",
        "lang.switch": "English",
        "lang.switchTitle": "Switch to English",

        "btn.start": "Démarrer",
        "btn.pause": "Pause",
        "btn.resume": "Reprendre",
        "btn.replay": "Rejouer",
        "status.loading": "Chargement...",
        "status.running": "En cours",
        "status.paused": "En pause",
        "key.space": "Espace",
        "key.arrows": "Flèches",
        "key.letters": "ZQSD",

        "stat.score": "Score",
        "stat.highScore": "High Score",
        "stat.generations": "Évolutions",
        "stat.epsilon": "Exploration (Epsilon)",
        "stat.states": "États mémorisés (Q-Table)",

        "settings.title": "Paramètres de simulation",
        "settings.mode": "Mode de jeu",
        "mode.ai": "IA Q-Learning",
        "mode.human": "Joueur Manuel",
        "settings.learning": "Apprentissage (Q-Learning)",
        "learning.aiOnly": "Mode IA uniquement",
        "learning.epsilon": "Exploration ε",
        "learning.alpha": "Taux d'apprentissage α",
        "learning.decay": "Décroissance auto de ε (−0,1 % par partie)",
        "settings.terrain": "Terrain",
        "terrain.mobileFood": "Pomme mobile et esquiveuse",
        "terrain.obstacles": "Obstacles aléatoires",
        "terrain.obstacleCount": "Nombre d'obstacles",
        "settings.speed": "Vitesse d'observation",
        "speed.slow": "Lente",
        "speed.normal": "Normale",
        "speed.fast": "Rapide",
        "speed.turbo": "Turbo",
        "btn.saveModel": "Sauvegarder l'IA",
        "btn.resetModel": "Réinitialiser l'IA",

        "chart.title": "Progression de l'IA (Scores par partie)",
        "chart.gameScore": "Score de la partie",
        "chart.meanScore": "Score moyen",
        "chart.xAxis": "Nombre d'évolutions (Parties)",
        "chart.yAxis": "Score",

        "footer": "Projet IA Snake • Réseau de Q-Learning",

        "msg.saved": "Modèle sauvegardé avec succès sur le serveur !\n({generations} générations, {states} états)",
        "msg.confirmReset": "Attention : Voulez-vous vraiment effacer la mémoire de l'IA et remettre les générations à zéro ?",
        "msg.resetDone": "Mémoire réinitialisée à zéro !"
    }
};

const DEFAULT_LANG = "en";
const LANG_STORAGE_KEY = "snake-ia-lang";

function loadSavedLanguage() {
    try {
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        return I18N[saved] ? saved : DEFAULT_LANG;
    } catch (err) {
        return DEFAULT_LANG; // localStorage indisponible (navigation privée stricte...)
    }
}

let currentLang = loadSavedLanguage();

/** Texte traduit ; les {param} sont remplacés par les valeurs de params. */
function t(key, params = {}) {
    const text = I18N[currentLang][key] ?? I18N[DEFAULT_LANG][key] ?? key;
    return text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? params[name] : match));
}

/** Applique la langue courante à tous les textes statiques de la page. */
function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t("page.title");
    document.querySelectorAll("[data-i18n]").forEach(el => {
        el.textContent = t(el.dataset.i18n);
    });
    const btnLang = document.getElementById("btnLang");
    if (btnLang) {
        btnLang.title = t("lang.switchTitle");
        btnLang.lang = currentLang === "en" ? "fr" : "en"; // le libellé est dans l'autre langue
    }
}

/** Change de langue, la mémorise et prévient game.js (textes dynamiques, graphique). */
function setLanguage(lang) {
    if (!I18N[lang]) return;
    currentLang = lang;
    try {
        localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch (err) {
        // Pas de mémorisation possible : la langue reste valable pour cette page.
    }
    applyTranslations();
    document.dispatchEvent(new CustomEvent("i18n:change", { detail: { lang } }));
}

document.getElementById("btnLang")?.addEventListener("click", () => {
    setLanguage(currentLang === "en" ? "fr" : "en");
});

applyTranslations();
