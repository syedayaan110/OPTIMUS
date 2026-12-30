// Shared between the web composer and the research endpoint.
import {
  route as classify,
  searchQuestion as contextualize,
} from "./intelligence.js";
export const sunset =
  /\b(?:sun\s*set(?:s)?|suryast|surya ast)\b|सूर्यास्त|सूरज डूब|غروب آفتاب/iu;
export const sunrise =
  /\b(?:sun\s*rise(?:s)?|suryoday)\b|सूर्योदय|सूरज उग|طلوع آفتاب/iu;
export const currencies =
  /\b(?:usd|inr|eur|gbp|aed|sar|jpy|cad|aud|pkr|bdt|cny|sgd|nzd|chf|rub|zar|us dollars?|indian rupees?|dollars?|rupees?|euros?)\b/gi;
const topic =
  /^(?:write|draft|draw|plan|remind|summari[sz]e|rewrite|compose|create|explain|why|how (?:does|do)|describe|translate|what (?:does|is a|is the meaning of)|history of|research (?:papers|studies)|define)\b/i;
export function liveKind(text) {
  const q = text.trim();
  if (q.includes(" — "))
    return q.split(" — ").reverse().map(liveKind).find(Boolean) || "";
  if (
    topic.test(q) ||
    /\b(?:photography|wallpaper|poem|definition|lyrics|colour|colors?|painting|metaphor|theory|simulation|algorithm|prediction model|history|dataset|studies|research papers)\b/i.test(
      q,
    )
  )
    return "";
  if (
    sunset.test(q) ||
    sunrise.test(q) ||
    /\b(?:sun (?:will )?(?:rise|set)|(?:rise|set) (?:of )?the sun)\b/i.test(q)
  )
    return "sun";
  if (
    /\b(?:weather|mausam|forecast|barish|baarish)\b|मौसम|موسم|बारिश/iu.test(
      q,
    ) ||
    (/\b(?:temperature|temp|rain(?:ing)?|humidity|wind speed)\b/i.test(q) &&
      /\b(?:in|at|today|now|tomorrow|outside|currently|current|tonight)\b/i.test(
        q,
      ))
  )
    return "weather";
  if (
    !/\b(?:history|python|javascript|java|sql|excel|release date|exam date|processing time|travel time|run time|execution time)\b/i.test(
      q,
    ) &&
    (/^(?:(?:please|tell me|show me|what(?:['’]s| is)?|the|current|local|right now|now|and|exact)\s+)*(?:time|date)\s+(?:is it )?(?:now )?(?:in|at|for)\s+/i.test(
      q,
    ) ||
      /(?:local time|time now|current time)[?.! ]*$/i.test(q))
  )
    return "clock";
  if (
    (q.match(currencies) || []).length >= 2 &&
    /\b(?:to|in|convert|equals?|exchange|worth|rate|today|now)\b|[=/]/i.test(q)
  )
    return "fx";
  if (
    /\b(?:live scores?|score now|stock quote|stock price|share price|market price|ticket availability|current price|exchange rate|gold (?:rate|price)|silver (?:rate|price))\b/i.test(
      q,
    )
  )
    return "quote";
  return "";
}
export function route(q, mode, prior, file) {
  const result = classify(q, mode, prior, file);
  if (mode === "offline" || result === "research" || !liveKind(q))
    return result;
  // Preserve attachment, privacy and explicit no-web decisions.
  return classify(q, "research", prior, file) === "research"
    ? "research"
    : result;
}
export function searchQuestion(q, messages) {
  const base = contextualize(q, messages);
  if (base !== q) {
    // A complete new lookup should not inherit an unrelated older query.
    const last = messages.findLast((m) => m.role === "user");
    const before = liveKind(last?.content || "");
    if (
      liveKind(q) &&
      (!["sun", "clock", "weather"].includes(before) ||
        !/^(and|what about|how about|aur)\b/i.test(q))
    )
      return q;
    return base;
  }
  // Bare date follow-ups still have to pass the ordinary privacy gate.
  if (/^(?:tomorrow|today|yesterday|next day|कल|आज|کل)[?.! ]*$/iu.test(q)) {
    const prev = messages.findLast((m) => m.role === "user");
    if (["sun", "weather"].includes(liveKind(prev?.content || "")))
      return contextualize("and " + q, messages);
  }
  return q;
}
