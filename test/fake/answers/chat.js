// A conversation nobody has written answers for: fills the offer when something shall change, and only talks after a question mark
module.exports = { 'chat:*': (b, { last, fill }) => { const t = last(), v = fill(); return { ...v, text: t.endsWith('?') ? 'Gute Frage.' : 'So könnte es gehen.', offer: t.endsWith('?') ? null : v.offer, rule: /nie|immer/i.test(t) ? 'Nie wieder so.' : null }; } };
