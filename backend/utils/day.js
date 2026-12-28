// The shop's day is the Indian day (UTC+5:30, no daylight saving).
const IST_MS = 5.5 * 60 * 60 * 1000;
const dayKey = (d = Date.now()) => new Date(new Date(d).getTime() + IST_MS).toISOString().slice(0, 10); // YYYY-MM-DD

module.exports = { dayKey };
