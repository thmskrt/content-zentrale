// The house tab: how the active channels are doing and what came out last. Only for looking, nothing is made here.

function Home() {
  const out = byNew(D().items.filter(i => i.state === 'online')), [some, end] = useSome('online', out);
  return html`<div class="page home">
    ${out.length > 0 && html`<${Shelf} title="Zuletzt online"><div class="grid">${some.map(i => html`<${Card} key=${i.id} i=${i} />`)}${end}</div></${Shelf}>`}
    ${S.phone && html`<${PhoneLine} />`}
    ${S.mode === 'demo' && html`<p class="foot">Alle Videos, Kanäle und Zahlen in diesem Bereich sind erfunden. Unter „Meins“ ist dein eigener Kanal.</p>`}
  </div>`;
}
