// How often the numbers and the profile pictures are fetched. No Electron in here, so it can be tested on its own.
//
// Two depths: "quick" asks for the account (figures, profile picture) and for YouTube also for the views of the own videos,
// "deep" asks for everything. One that is due is told by dueOf() every five minutes and when the window comes to the front.
// What that costs in a day, at worst: n videos, w watched channels, the window clicked every five minutes around the clock
//   YouTube Data, 10,000 units a day: quick 1 + 2·⌈n/50⌉. 40 videos: 3 units, 288 times = 900. 500 videos: 21 units = 6,000.
//     deep adds 3·w (once a day 9·w), 24 to 48 times: 10 watched = 800 to 1,500. The radar keeps its 600 (radar.js).
//     Without anybody clicking: 96 quick and 24 deep, 40 videos and 10 watched = about 1,700 with the radar.
//   YouTube Analytics and Reporting: 3 + 2 calls per deep look, 24 to 48 times as before. Their days change once a day anyway, so quick leaves them out.
//   TikTok, 600 calls a minute per address: everything is 2 + ⌈n/20⌉ calls, 27 at most (500 clips). So every look is a deep one.
//   Instagram, 4800 calls a day times impressions: quick 3 calls, 288 times = 900. deep adds up to 6 pages and one call per clip younger than
//     14 days (two a day: 28), 48 times = 1,600, older clips one call a day (up to 270). Together under 2,800 of at least 4,800.
//     Watched accounts, 200 calls an hour: one each, once an hour.
// https://developers.google.com/youtube/v3/determine_quota_cost, https://developers.tiktok.com/doc/tiktok-api-v2-rate-limit,
// https://developers.facebook.com/docs/graph-api/overview/rate-limiting
const MIN = 6e4, HOUR = 60 * MIN;
// A little less than 15, 30 and 60 minutes, because the clock only ticks every five. near: the window comes to the front, the Mac wakes up
const PACE = { yt: { quick: 14 * MIN, deep: 58 * MIN, near: 28 * MIN }, tt: { quick: 14 * MIN, deep: 14 * MIN, near: 5 * MIN }, ig: { quick: 14 * MIN, deep: 28 * MIN, near: 28 * MIN } };
const NEAR = 5 * MIN, WATCH = 55 * MIN, FACE = 6 * HOUR; // watched accounts of Instagram, and the pictures of all watched channels

// at: the last deep look, seen: the last quick one, until: a pause after trouble. Answers 'deep', 'quick' or nothing
function dueOf(p, { at = 0, seen = 0, until = 0 } = {}, near, now = Date.now()) {
  if (now < until) return null; const x = PACE[p];
  return now - at > (near ? x.near : x.deep) ? 'deep' : now - Math.max(at, seen) > (near ? NEAR : x.quick) ? 'quick' : null;
}
// After trouble nothing is asked by itself for a while. What the person asks for goes at once
const restOf = e => e.rest || ({ login: HOUR, quota: HOUR, disabled: HOUR, nochannel: HOUR })[e.kind] || (e.kind || e.status ? 15 * MIN : MIN);

// A channel's own picture. Addresses say nothing: they are signed and change with every answer, or stay while the picture changes.
// So the picture itself is fetched and compared. every: not more often than that. load(url): bytes or null, kept(id): the bytes of a copy, keep(bytes): its id
async function faceOf(url, old, { load, kept, keep, every = 0, now = Date.now() }) {
  if (!url || (old?.id && every && now - old.at < every)) return old || null;
  const b = await load(url); if (!b) return old || null;
  const was = old?.id && await kept(old.id); return was && Buffer.compare(was, b) === 0 ? { id: old.id, at: now } : { id: keep(b), at: now };
}
module.exports = { PACE, WATCH, FACE, dueOf, restOf, faceOf };
