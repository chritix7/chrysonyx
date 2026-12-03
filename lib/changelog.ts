/** The app's version and what changed: shown once after each update. */
export const APP_VERSION = "1.16.0";

export type Release = { v: string; date: string; en: string[]; fr: string[] };

export const CHANGELOG: Release[] = [
  {
    v: "1.16.0",
    date: "2026-12-03",
    en: [
      "Quick games breathe: the table now sizes itself to your screen, bigger cards, and on computers the chips and buttons sit in their own rack on the side",
      "Focus mode for the quick games too: the table alone, full screen (F on a computer)",
    ],
    fr: [
      "Les jeux rapides respirent : la table s'adapte à ton écran, des cartes plus grandes, et sur ordinateur les jetons et les boutons ont leur propre panneau sur le côté",
      "Mode focus aussi pour les jeux rapides : la table seule, en plein écran (touche F sur ordinateur)",
    ],
  },
  {
    v: "1.15.0",
    date: "2026-12-03",
    en: [
      "“Collect all”: one gold button picks up everything waiting — daily bonus, challenges, season tiers, weekly chest, advent doors, album pack, gifts and prizes",
      "Change game without the lobby: touch the game's name at the top",
      "Computers: Ctrl+F (⌘F on Mac) opens a search bar — type the first letters and pick a game, a machine or a screen",
    ],
    fr: [
      "« Tout récupérer » : un bouton doré ramasse tout ce qui attend — bonus du jour, défis, paliers de saison, coffre de la semaine, cases de l'Avent, paquet de l'album, cadeaux et prix",
      "Change de jeu sans repasser par le lobby : touche le nom du jeu en haut",
      "Ordinateur : Ctrl+F (⌘F sur Mac) ouvre une barre de recherche — tape les premières lettres et choisis un jeu, une machine ou un écran",
    ],
  },
  {
    v: "1.14.0",
    date: "2026-12-03",
    en: [
      "New “My space” button at the top of every screen: profile, friends, ranking, album, achievements, season pass, challenges and rewards in one tap",
      "A much smoother shop on computers",
    ],
    fr: [
      "Nouveau bouton « Mon espace » en haut de chaque écran : profil, amis, classement, album, succès, pass de saison, défis et récompenses en un geste",
      "Une boutique beaucoup plus fluide sur ordinateur",
    ],
  },
  {
    v: "1.13.0",
    date: "2026-12-03",
    en: [
      "Quick games dressed up: real casino chips, gold-framed felt, a lit video poker paytable and the Royal Scratch ticket",
      "Royal Bells: a richer bell bonus — gold-framed bells, a shine on each new bell and a grander total",
      "Every slot symbol now has depth and light, lighter to draw on phones",
      "Phones: a lighter shop, and items that only show on computers are no longer listed",
    ],
    fr: [
      "Jeux rapides relookés : vrais jetons de casino, tapis encadré d'or, table de paiement lumineuse au vidéo poker et ticket Royal Scratch",
      "Royal Bells : un bonus des cloches plus riche — cloches serties d'or, un reflet sur chaque nouvelle cloche et un total plus grandiose",
      "Tous les symboles des machines ont du relief et de la lumière, et sont plus légers à afficher sur téléphone",
      "Téléphones : une boutique plus légère, et les articles visibles seulement sur ordinateur ne sont plus proposés",
    ],
  },
  {
    v: "1.12.0",
    date: "2026-12-02",
    en: [
      "Four new slot machines: Jade Dragon, Viking Treasure, Golden Egypt and Samurai",
      "Each with its own symbols, room and bonus — they also count for duels and the machine of the day",
    ],
    fr: [
      "Quatre nouvelles machines à sous : Dragon de jade, Trésor viking, Égypte dorée et Samouraï",
      "Chacune avec ses symboles, sa salle et son bonus — elles comptent aussi pour les duels et la machine du jour",
    ],
  },
  {
    v: "1.11.0",
    date: "2026-12-02",
    en: [
      "New: the Quick games hall with Baccarat, Video poker (Jacks or Better), Hi-Lo and Scratch tickets",
      "A free scratch ticket every day",
      "VIP salon from level 10: bets up to ◈ 5M, a black-and-gold room and XP ×1.5",
    ],
    fr: [
      "Nouveau : la salle des Jeux rapides avec Baccarat, Vidéo poker (Jacks or Better), Hi-Lo et Tickets à gratter",
      "Un ticket à gratter offert chaque jour",
      "Salon VIP dès le niveau 10 : mises jusqu'à ◈ 5M, une salle noir et or et XP ×1,5",
    ],
  },
  {
    v: "1.10.0",
    date: "2026-12-02",
    en: [
      "Royal Jackpot: one pot shared by every player, fed by 1% of every stake — it can drop on any round",
      "Card album: 45 cards to collect on 5 pages, a free pack every day, prizes for full pages",
      "Achievements: 75 medals in bronze, silver, gold and platinum — pin 3 to your player card",
    ],
    fr: [
      "Jackpot Royal : une cagnotte commune à tous les joueurs, remplie par 1 % de chaque mise — elle peut tomber à chaque manche",
      "Album de cartes : 45 cartes à collectionner sur 5 pages, un paquet offert chaque jour, des prix pour chaque page complète",
      "Succès : 75 médailles en bronze, argent, or et platine — épingles-en 3 sur ta fiche joueur",
    ],
  },
  {
    v: "1.9.0",
    date: "2026-12-02",
    en: [
      "Daily shop: six items, new every midnight, one at −30%",
      "Animated frames around your avatar, seen by everyone in the ranking and duels",
      "Lobby themes: Monaco by night, Vegas neon, Macau red & gold, Winter chalet, Emerald salon",
      "Limited series: four legendary items, 100 numbered copies each, ever",
      "New boosts: Super XP ×3, season points ×2 and the streak freeze",
      "Your purchases are now kept safe between your devices",
    ],
    fr: [
      "Boutique du jour : six articles renouvelés à minuit, dont un à −30 %",
      "Cadres animés autour de ton avatar, visibles par tous dans le classement et les duels",
      "Thèmes du lobby : Monaco de nuit, Néons de Vegas, Macao rouge et or, Chalet d'hiver, Salon émeraude",
      "Séries limitées : quatre objets légendaires, 100 exemplaires numérotés chacun, pour toujours",
      "Nouveaux boosts : Super XP ×3, points de saison ×2 et le gel de série",
      "Tes achats sont maintenant protégés entre tes appareils",
    ],
  },
  {
    v: "1.8.0",
    date: "2026-11-30",
    en: [
      "Welcome screens for new players",
      "Install Chrysonyx on your home screen in a few taps (step-by-step on iPhone)",
      "No network? An elegant offline screen, and you can keep playing",
      "Responsible play: a gentle break reminder after each hour of play",
    ],
    fr: [
      "Des écrans de bienvenue pour les nouveaux joueurs",
      "Installe Chrysonyx sur ton écran d'accueil en quelques gestes (pas à pas sur iPhone)",
      "Pas de réseau ? Un écran hors ligne élégant, et tu peux continuer à jouer",
      "Jeu responsable : un rappel de pause tout en douceur après chaque heure de jeu",
    ],
  },
  {
    v: "1.7.0",
    date: "2026-11-30",
    en: [
      "See how many players are online right now",
      "Weekend happy hour: XP ×2 every Friday, Saturday and Sunday from 8 to 10 pm",
      "Machine of the day: XP ×2 on one slot machine, a new one every day",
      "Friends show which machine they are playing",
    ],
    fr: [
      "Vois combien de joueurs sont en ligne en ce moment",
      "Happy hour du week-end : XP ×2 chaque vendredi, samedi et dimanche de 20 h à 22 h",
      "Machine du jour : XP ×2 sur une machine à sous, une nouvelle chaque jour",
      "Tes amis affichent la machine sur laquelle ils jouent",
    ],
  },
  {
    v: "1.6.0",
    date: "2026-11-30",
    en: [
      "7-day login streak: a bigger bonus every day, a chest with a mystery item on day 7",
      "Winter season pass: 30 free tiers and exclusive rewards",
      "Invite a friend: you both get ◈ 50,000",
      "iPhone: nothing hides under the camera bar or the home bar any more",
    ],
    fr: [
      "Série de connexion sur 7 jours : un bonus qui grandit chaque jour, un coffre avec un objet mystère au jour 7",
      "Passe de saison Hiver : 30 paliers gratuits et des récompenses exclusives",
      "Invite un ami : vous gagnez ◈ 50 000 chacun",
      "iPhone : plus rien ne passe sous la barre de l'appareil photo ni sous la barre de balayage",
    ],
  },
  {
    v: "1.5.0",
    date: "2026-11-30",
    en: [
      "Friends: add players by nickname, send a daily gift, see who's online",
      "Duels: 30 spins each with the very same draws, the best total wins",
      "A real app: tab bar on phones, a new Profile screen, swipe to go back",
      "Notification centre, and push notifications on your phone",
    ],
    fr: [
      "Amis : ajoute des joueurs par pseudo, offre un cadeau chaque jour, vois qui est en ligne",
      "Duels : 30 tours chacun avec exactement les mêmes tirages, le meilleur total gagne",
      "Une vraie appli : barre d'onglets sur mobile, nouvel écran Profil, balayage pour revenir",
      "Centre de notifications, et notifications sur ton téléphone",
    ],
  },
  {
    v: "1.4.0",
    date: "2026-11-28",
    en: ["Advent calendar and the limited Winter Royale machine", "Weekly trophies and podium prizes", "Unique nicknames and the real weekly ranking"],
    fr: ["Calendrier de l'Avent et la machine limitée Winter Royale", "Trophées de la semaine et primes du podium", "Pseudos uniques et vrai classement de la semaine"],
  },
];

const KEY = "chrysonyx:seen-version";

/** True once per new version (never on a player's very first visit). */
export function shouldShowWhatsNew(firstVisit: boolean) {
  try {
    const seen = localStorage.getItem(KEY);
    if (seen === APP_VERSION) return false;
    localStorage.setItem(KEY, APP_VERSION);
    return !firstVisit;
  } catch {
    return false;
  }
}
