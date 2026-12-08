// One-off developer tool: copies the FFP screens' original demo data (App.jsx, MemberSearch.jsx, programmeData.js)
// into backend/app/seed_data/reference.json, which the API seeds its database from.
//   node backend/scripts/extract_reference.mjs      (run from pss_ffp)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "../../src");
const prog = await import(pathToFileURL(path.join(src, "programmeData.js")).href);
const app = readFileSync(path.join(src, "App.jsx"), "utf8");
const ms = readFileSync(path.join(src, "MemberSearch.jsx"), "utf8");

/** Returns the source of the array/object literal assigned to `const name`. */
function literal(text, name) {
  const at = text.search(new RegExp(`const ${name}\\s*=\\s*[\\[{]`));
  if (at < 0) throw new Error(`${name} not found`);
  let i = text.indexOf("=", at) + 1;
  while (/\s/.test(text[i])) i++;
  const open = text[i], close = open === "[" ? "]" : "}";
  let depth = 0, quote = null;
  for (let j = i; j < text.length; j++) {
    const c = text[j];
    if (quote) { if (c === "\\") j++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return text.slice(i, j + 1);
  }
  throw new Error(`${name}: unterminated literal`);
}
const ctx = { ...prog };
const ev = (text, name) => (ctx[name] = new Function(...Object.keys(ctx), `return (${literal(text, name)});`)(...Object.values(ctx)));

const msMembers = ev(ms, "MEMBERS_DATA");
delete ctx.MEMBERS_DATA;
const appMembers = ev(app, "MEMBERS_DATA");
["REDEMPTION_RULES_DATA", "EMD_DATA", "TIER_HISTORY_DATA", "CAMPAIGNS_DATA", "AUDIT_LOG"].forEach(n => ev(app, n));
const out = {
  // Member Search's record (balances, tiers) plus the profile fields only the dashboard's copy had.
  members: msMembers.map(m => ({ ...(appMembers.find(a => a.id === m.id) || {}), ...m })),
  tiers: prog.TIERS,
  tierColors: prog.TIER_COLORS,
  levels: prog.LEVELS_DATA,
  awards: ev(app, "AWARDS_EXT"),
  redemptionRules: ev(app, "RULES_EXT"),
  partners: ev(app, "PARTNERS_EXTENDED"),
  // With the defaults the Campaigns page filled in.
  campaigns: ev(app, "CAMPAIGNS_EXT").map(c => ({ ...c, targetCount: c.targetCount || 5000, redemptions: c.redemptions || 0, budget: c.budget || 100000 })),
  emds: ev(app, "EMD_INITIAL"),
  tierChanges: ctx.TIER_HISTORY_DATA,
  tierHistory: ev(app, "TIER_HISTORY_FULL"),
  programmeRules: ev(app, "DEFAULT_RULES"),
  // The Audit Log page's own entries (AUDIT_LOG plus the ones it added), without the live ones.
  legacyAudit: (ctx.liveAudit = [], ev(app, "AUDIT_EXT")),
};
const dest = path.resolve(here, "../app/seed_data");
mkdirSync(dest, { recursive: true });
writeFileSync(path.join(dest, "reference.json"), JSON.stringify(out, null, 1));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length : Object.keys(v).length}`).join(", "));
