// Remembers how numbers grew. YouTube and Instagram tell of other channels only where they stand today, so every visit
// writes down today's value and the days become a curve. No Electron in here, so it can be tested on its own.
const DAY = 864e5, day = d => new Date(d).toLocaleDateString('sv-SE');
const KEEP = 800, YOUNG = 60 * DAY; // days kept per channel, and how long a video is followed

// One row per day, the last visit of a day counts
function addDay(days, row, now = Date.now()) {
  const d = day(now), l = (days || []).filter(r => r.d < d); l.push({ d, ...row }); return l.slice(-KEEP);
}
// { video: [[day, views], ...] }, only for videos that still move
function addViews(trail, videos, now = Date.now()) {
  const d = day(now), out = {};
  for (const v of videos) {
    if (v.views == null || now - new Date(v.at) > YOUNG) continue;
    const l = (trail?.[v.vid] || []).filter(r => r[0] < d); l.push([d, v.views]); out[v.vid] = l;
  }
  return out;
}
module.exports = { addDay, addViews };
