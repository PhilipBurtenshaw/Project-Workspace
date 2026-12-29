/* Shared header nav and footer for every Saggart page: edit once here. */
(function () {
  const PAGES = [
    ['index.html', 'Home'],
    ['timeline.html', 'The Chronicle'],
    ['modern.html', '20th &amp; 21st C.'],
    ['people.html', 'People'],
    ['today.html', 'Saggart Today']
  ];
  const SOURCES = [
    'South Dublin County History — southdublinhistory.ie, Saggart history &amp; chronology',
    'John Grenham, <em>Irish Ancestors</em> — johngrenham.com, Saggart civil parish surname and townland index',
    'National Archives of Ireland — census search, 1901 / 1911 / 1926',
    'Samuel Lewis, <em>A Topographical Dictionary of Ireland</em> (1837), entry for Saggard/Tassaggard',
    'Wikishire and Ireland Wiki (Fandom), Saggart entries',
    'GENUKI, National Gazetteer of Great Britain and Ireland (1868), Saggart'
  ];
  const NOTE = "Some dates come from local tradition and antiquarian sources rather than contemporary record, particularly the AD 458 battle and the earliest monastic founding — they're included as the village remembers them, not as settled archaeological fact.";

  const current = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const nav = document.querySelector('[data-nav]');
  if (nav) {
    nav.className = 'site-nav';
    nav.innerHTML = '<div class="wrap"><a class="home" href="../portfolio/more.html#teach-sacra">← Portfolio</a><a class="brand" href="index.html">Teach <em>Sacra</em></a>' +
      '<nav class="nav-links" aria-label="Site">' +
      PAGES.map(([href, label]) =>
        `<a class="nav-link${href === current ? ' current' : ''}" href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`).join('') +
      '</nav></div>';
  }

  const foot = document.querySelector('[data-footer]');
  if (foot) {
    foot.className = 'wrap';
    foot.innerHTML = '<details class="fold"><summary>Sources and further reading</summary><ul>' +
      SOURCES.map(s => `<li>${s}</li>`).join('') + '</ul>' +
      `<p class="note">${NOTE}</p></details>` +
      '<div class="footer-nav">' + PAGES.map(([h, l]) => `<a href="${h}">${l}</a>`).join('') + '</div>';
  }
})();
