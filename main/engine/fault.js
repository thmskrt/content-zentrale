// An error with a kind, so that the page knows what to do and jobs know whether waiting helps.
// login, money, limit, quota, ok: the person has to do something. later, offline: another try may work. stopped: he stopped it. Anything else is final.
const fault = (kind, message, more) => Object.assign(new Error(message), { kind, ...more });
const NEEDS = ['login', 'money', 'limit', 'quota', 'ok'], AGAIN = ['later', 'offline'];
module.exports = { fault, NEEDS, AGAIN };
