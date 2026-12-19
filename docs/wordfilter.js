// The offensive-word check for Report an Issue. A report that trips it is still sent, marked
// "flagged": only the owner's account can read a flagged report; Devs and Mods never see it.
// The database rules hold a shorter copy of this list, so a report sent some other way still gets flagged.
// The Mac app has the same check (OffensiveWords in Calendhr.swift).

// Found anywhere, even inside a longer word.
const BAD_PARTS = ['fuck', 'fuk', 'fck', 'fvck', 'phuck', 'shit', 'cunt', 'nigg', 'nigga', 'bitch', 'whore',
  'slut', 'fagg', 'retard', 'porn', 'dildo', 'motherf', 'asshole', 'arsehole', 'jackass', 'dumbass',
  'kike', 'tranny', 'kill yourself', 'kill urself', 'killyourself', 'go die', 'hope you die', 'bullshit',
  'pedophile', 'paedophile', 'cocksuck', 'blowjob', 'handjob', 'jerkoff', 'jizz', 'wanker', 'twat', 'nazi', 'hitler'];
// Found only as whole words, so "class", "Dickens" or "grape" are fine.
const BAD_WORDS = ['ass', 'arse', 'cock', 'dick', 'dicks', 'fag', 'fags', 'kys', 'cum', 'tits', 'titties',
  'wank', 'spic', 'chink', 'dyke', 'rape', 'raped', 'raping', 'rapist', 'pedo', 'pedos', 'pussy', 'bastard', 'boobs', 'penis', 'stfu',
  'gtfo', 'wtf', 'milf', 'hoe', 'hoes', 'thot', 'screw you', 'piss off', 'damn you', 'idiot', 'moron', 'loser'];

const LEET = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g' };
// Letters only, one space between words, and a letter typed 3+ times in a row cut to two ("fuuuuck" → "fuuck").
const plain = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[0-9!|@$+]/g, c => LEET[c] || ' ').replace(/[^a-z]+/g, ' ').trim().replace(/([a-z])\1{2,}/g, '$1$1');
const squeeze = s => s.replace(/([a-z])\1+/g, '$1');
// "f u c k" or "f.u.c.k" → "fuck": runs of single letters are joined up.
const joinSpelled = s => s.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, m => m.replace(/ /g, ''));
const hits = (t, parts, words) => parts.some(w => t.includes(w)) || words.some(w => (' ' + t + ' ').includes(' ' + w + ' '));
// Words without a doubled letter are also looked for with doubled letters squeezed ("fuuck" → "fuck");
// the others aren't, so "ass" never turns into "as".
const single = w => squeeze(w) === w;
const PARTS1 = BAD_PARTS.filter(single), WORDS1 = BAD_WORDS.filter(single);

// Starred-out swears: f*ck, f**k, sh*t, b*tch, c*nt.
const STARRED = /\b(f[*#%]+c?k|f[*#%]+ck|fu[*#%]+k|sh[*#%]+t|s[*#%]+it|b[*#%]+tch|bi[*#%]+ch|c[*#%]+nt)/i;

function reportIsOffensive(text) {
  const t = joinSpelled(plain(String(text || '')));
  return STARRED.test(String(text || '')) || hits(t, BAD_PARTS, BAD_WORDS) || hits(squeeze(t), PARTS1, WORDS1);
}
