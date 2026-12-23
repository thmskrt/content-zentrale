module.exports = host => ({
  jobs: {}, asks: {},
  // Makes sure that the scene of a section is there as a film, and answers its file. Also used for the finished video
  film: async (i, sec, ctx) => { throw host.fault('gone', 'Für diesen Abschnitt gibt es noch keine Szene.'); },
});
