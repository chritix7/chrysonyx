/** The app's version and what changed: shown once after each update. */
export const APP_VERSION = "1.5.0";

export type Release = { v: string; date: string; en: string[]; fr: string[] };

export const CHANGELOG: Release[] = [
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
