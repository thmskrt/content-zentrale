// What the engine has been taught about a channel: its style, what it has been fed with, and the rules it has learned.
module.exports = host => {
  const box = host.shelf('stil');
  const part = {
    // The style as text for Claude. what: 'titel', 'verpackung', 'skript', 'stimme', 'schnitt' or nothing for all of it
    brief: (channel, what) => `The videos of this channel are in English.`,
    // How writing and pictures look: { font, second, paper, ink, accent, bw }. font is one of app/css/fonts.css
    look: channel => ({ font: 'Playfair Display', second: 'Archivo Black', paper: '#000000', ink: '#ffffff', accent: '#ffffff', bw: true }),
    // The voice of the channel: { id, name, settings } or null
    voice: channel => box.get()[channel]?.voice || null,
    setVoice: (channel, voice) => { box.set({ ...box.get(), [channel]: { ...box.get()[channel], voice } }); host.say('style', part.state(channel)); },
    // Pictures that show the style, as bytes. like: true for "so ja", false for "so nicht"
    pictures: async (channel, like = true) => [],
    // A rule the engine believes to have learned. Counts only after the person's yes
    propose: (i, rule, from) => {},
    // Something was rated: { step, what, v: 1 or -1, note }
    rated: (i, rate) => {},
    // What the page gets
    state: channel => ({ id: channel, look: part.look(channel), voice: part.voice(channel) }),
    asks: { get: channel => part.state(channel), voice: (channel, voice) => part.setVoice(channel, voice) },
  };
  return part;
};
