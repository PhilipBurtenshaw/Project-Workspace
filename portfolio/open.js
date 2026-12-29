/* A gallery picture grows into its project, and shrinks back onto the wall when you leave.
   Each project loads this with data-stage naming the part of the page the picture becomes.
   Browsers without this feature simply change page, and so do people who ask for less motion. */
(() => {
  const css = document.createElement('style');
  css.textContent = `@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}
::view-transition-group(exhibit){animation-duration:.55s;animation-timing-function:cubic-bezier(.3,0,.1,1)}
::view-transition-image-pair(exhibit){overflow:clip}
::view-transition-old(exhibit),::view-transition-new(exhibit){width:100%;height:100%;object-fit:cover;animation-duration:.55s}
::view-transition-old(root),::view-transition-new(root){animation-duration:.4s}`;
  document.head.append(css);
  const stage = document.currentScript.dataset.stage, gallery = url => /\/portfolio\/(index\.html)?$/.test(new URL(url, location).pathname);
  // in a project the picture is the stage. In the gallery it is the one whose link or room matches the other page
  const picture = other => {
    if (stage) return other && !gallery(other) ? null : document.querySelector(stage);
    const path = other && new URL(other, location).pathname;
    const room = path ? [...document.querySelectorAll('.hung')].find(r => r.querySelector('.go a').pathname === path) : document.querySelector('.hung' + (location.hash || '#none'));
    return room && room.querySelector('.frame canvas');
  };
  const carry = (transition, other) => {
    const el = transition && picture(other); if (!el) return;
    el.style.viewTransitionName = 'exhibit'; const done = () => { el.style.viewTransitionName = ''; }; transition.finished.then(done, done);
  };
  addEventListener('pageswap', e => carry(e.viewTransition, e.activation && e.activation.entry && e.activation.entry.url));
  addEventListener('pagereveal', e => carry(e.viewTransition, window.navigation && navigation.activation && navigation.activation.from && navigation.activation.from.url));
})();
