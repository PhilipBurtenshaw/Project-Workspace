(function(){
  const items = document.querySelectorAll('.tl-item');

  // Reveal timeline items on scroll (fallback: show all if unsupported)
  if('IntersectionObserver' in window){
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if(e.isIntersecting){
          e.target.classList.add('visible');
          io.unobserve(e.target);
        }
      });
    }, {threshold:0.15});
    items.forEach(i => io.observe(i));
  } else {
    items.forEach(i => i.classList.add('visible'));
  }

  // Accordion expand/collapse
  items.forEach(item => {
    const btn = item.querySelector('.tl-btn');
    if(!btn) return;
    btn.setAttribute('aria-expanded', 'false');
    const body = item.querySelector('.tl-body');
    if(body){
      // After the open animation, drop the inline px height so content can grow freely.
      body.addEventListener('transitionend', e => {
        if(e.propertyName === 'max-height') body.style.maxHeight = '';
      });
    }
    btn.addEventListener('click', () => {
      const open = !item.classList.contains('open');
      if(body){
        const animated = parseFloat(getComputedStyle(body).transitionDuration) > 0;
        // Animate between 0 and the content's real height instead of a fixed cap
        body.style.maxHeight = open ? '0px' : body.scrollHeight + 'px';
        item.classList.toggle('open', open);
        void body.offsetHeight; // force reflow so the transition starts from the value above
        body.style.maxHeight = open ? body.scrollHeight + 'px' : '0px';
        if(!animated) body.style.maxHeight = '';
      } else {
        item.classList.toggle('open', open);
      }
      btn.setAttribute('aria-expanded', String(open));
    });
  });

  // Layer tabs (Three Saggarts)
  const layerTabs = document.querySelectorAll('.layer-tab');
  const layerPanels = document.querySelectorAll('.layer-panel');
  layerTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const panel = document.querySelector('.layer-panel[data-layer="' + tab.dataset.layer + '"]');
      if(!panel) return;
      layerTabs.forEach(t => t.classList.remove('active'));
      layerPanels.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      panel.classList.add('active');
    });
  });

  // Era filter
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const era = btn.dataset.era;
      items.forEach(item => {
        item.classList.toggle('hidden-era', era !== 'all' && item.dataset.era !== era);
      });
    });
  });
})();
