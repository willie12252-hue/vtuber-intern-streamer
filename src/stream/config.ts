// Phone-message and wish-box backend (Supabase REST, publishable key only; RLS limits it to insert/select).
// Leave url empty to run fully offline: the phone QR and wish box then keep data on this device only.
export const BACKEND = {
  url: 'https://guzsacdlwxbiqnxhxmqg.supabase.co',
  anonKey: 'sb_publishable_s8QxEQmy57oV9YvzNRfPPA_9ooJmdSA',
  room: 'expo2027',
};

/** Words that never reach the screen (phone messages and wishes). Kept short and obvious. */
export const BLOCK_WORDS = [
  '幹', '靠北', '白癡', '白痴', '智障', '去死', '垃圾', '三小', '機掰', '雞掰', '屁眼', '笨蛋', '低能', '廢物', '色情', '約砲',
  'fuck', 'shit', 'bitch', 'dick', 'sex', 'porn', 'kill',
  'バカ', '死ね', '씨발', '병신',
];

export function cleanText(raw: string, max = 40): string | null {
  const t = raw.replace(/\s+/g, ' ').trim().slice(0, max);
  if (!t) return null;
  const low = t.toLowerCase().replace(/[\s.\-_*]/g, '');
  if (BLOCK_WORDS.some((w) => low.includes(w.toLowerCase()))) return null;
  if (/https?:|www\.|\.com|@/i.test(t)) return null;
  return t;
}
