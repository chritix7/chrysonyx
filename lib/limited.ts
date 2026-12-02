/**
 * Limited series: a few legendary items made 100 times each, ever. Every copy
 * carries its number ("n° 37 of 100"), given by the server in the order of
 * purchase and kept against the account, so nobody can fake one. Paid in
 * virtual chips like everything else, and never tradable.
 */
export const LIMITED_CAP = 100;
export const LIMITED_IDS = ["av:onyxcrown", "frame:sun", "title:immortal", "card:imperial"] as const;
export type LimitedId = (typeof LIMITED_IDS)[number];
export const isLimited = (id: string): id is LimitedId => (LIMITED_IDS as readonly string[]).includes(id);
