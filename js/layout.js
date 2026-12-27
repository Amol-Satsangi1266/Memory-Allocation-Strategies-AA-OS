/* Header, side menu and footer shared by every page. */
(function () {
  'use strict';

  // Fill these in once the contributor details are final.
  const SITE = {
    title: 'Analyze contiguous memory allocation strategies and fragmentation.',
    phone: '',          // e.g. '0562-0000000'
    email: '',          // e.g. 'name@example.com'
    twitter: '', facebook: '', youtube: '', linkedin: ''
  };

  const PAGES = [
    ['aim', 'Aim', 'index.html'],
    ['theory', 'Theory', 'theory.html'],
    ['pretest', 'Pretest', 'pretest.html'],
    ['procedure', 'Procedure', 'procedure.html'],
    ['simulation', 'Simulation', 'simulation.html'],
    ['posttest', 'Posttest', 'posttest.html'],
    ['references', 'References', 'references.html'],
    ['contributors', 'Contributors', 'contributors.html'],
    ['feedback', 'Feedback', 'feedback.html']
  ];

  const ICONS = {
    twitter: 'M5.026 15c6.038 0 9.341-5.003 9.341-9.334q.002-.211-.006-.422A6.7 6.7 0 0 0 16 3.542a6.7 6.7 0 0 1-1.889.518 3.3 3.3 0 0 0 1.447-1.817 6.5 6.5 0 0 1-2.087.793A3.286 3.286 0 0 0 7.875 6.03a9.32 9.32 0 0 1-6.767-3.429 3.29 3.29 0 0 0 1.018 4.382A3.3 3.3 0 0 1 .64 6.575v.045a3.29 3.29 0 0 0 2.632 3.218 3.2 3.2 0 0 1-.865.115 3 3 0 0 1-.614-.057 3.28 3.28 0 0 0 3.067 2.277A6.6 6.6 0 0 1 .78 13.58a6 6 0 0 1-.78-.045A9.34 9.34 0 0 0 5.026 15',
    facebook: 'M16 8.049c0-4.446-3.582-8.05-8-8.05C3.58 0-.002 3.603-.002 8.05c0 4.017 2.926 7.347 6.75 7.951v-5.625h-2.03V8.05H6.75V6.275c0-2.017 1.195-3.131 3.022-3.131.876 0 1.791.157 1.791.157v1.98h-1.009c-.993 0-1.303.621-1.303 1.258v1.51h2.218l-.354 2.326H9.25V16c3.824-.604 6.75-3.934 6.75-7.951',
    youtube: 'M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.108-.082 2.06l-.008.105-.009.104c-.05.572-.124 1.14-.235 1.558a2.01 2.01 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.01 2.01 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31 31 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.01 2.01 0 0 1 1.415-1.42c.487-.13 1.544-.21 2.654-.26l.17-.007.172-.006.086-.003.171-.007A100 100 0 0 1 7.858 2zM6.4 5.209v4.818l4.157-2.408z',
    linkedin: 'M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854zm4.943 12.248V6.169H2.542v7.225zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248S2.4 3.226 2.4 3.934c0 .694.521 1.248 1.327 1.248zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016l.016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225z'
  };

  const page = document.body.dataset.page;
  const isSim = page === 'simulation';
  const content = document.getElementById('content');

  const nav = PAGES.map(function (p) {
    return '<a href="' + p[2] + '"' + (p[0] === page ? ' aria-current="page"' : '') + '>' + p[1] + '</a>';
  }).join('');

  document.title = PAGES.find(function (p) { return p[0] === page; })[1] + ' | Virtual Labs';

  const header = document.createElement('header');
  header.className = 'site-header' + (isSim ? ' compact' : '');
  header.innerHTML =
    '<button class="burger" type="button" aria-label="Open menu" aria-expanded="false"><i></i><i></i><i></i></button>' +
    '<a class="logo" href="index.html"><img src="assets/logo.png" alt="Virtual Labs"></a>' +
    (isSim ? '<h1 class="bar-title">' + SITE.title + '</h1>' : '') +
    '<div class="stars" role="group" aria-label="Star rating">' +
      [1, 2, 3, 4, 5].map(function (n) {
        return '<button type="button" data-star="' + n + '" aria-label="' + n + (n > 1 ? ' stars' : ' star') + '" aria-pressed="false">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 7.3 7.9.6-6 5.1 1.9 7.7-6.8-4.2-6.8 4.2 1.9-7.7-6-5.1 7.9-.6z"/></svg></button>';
      }).join('') +
    '</div>' +
    '<button class="pill rate" type="button">Rate Me</button>' +
    '<button class="pill bug" type="button">Report a Bug</button>';
  document.body.insertBefore(header, document.body.firstChild);

  const drawer = document.createElement('div');
  drawer.className = 'drawer';
  drawer.hidden = true;
  drawer.innerHTML = '<nav aria-label="Lab pages">' + nav + '</nav>';
  header.after(drawer);

  if (!isSim) {
    const crumbs = document.createElement('p');
    crumbs.className = 'crumbs';
    const arrow = '<svg viewBox="0 0 10 16" aria-hidden="true"><path d="M2 1.5 8 8l-6 6.5"/></svg>';
    crumbs.innerHTML = '<a href="index.html">Computer Science</a>' + arrow +
      '<a href="index.html">Operating Systems</a>' + arrow + '<a href="index.html">Experiments</a>';
    drawer.after(crumbs);

    const shell = document.createElement('div');
    shell.className = 'shell';
    crumbs.after(shell);
    shell.innerHTML = '<nav class="side" aria-label="Lab pages">' + nav + '</nav>';
    const h1 = document.createElement('h1');
    h1.className = 'lab-title';
    h1.textContent = SITE.title;
    content.prepend(h1);
    shell.appendChild(content);

    const footer = document.createElement('footer');
    const pending = '<span class="pending">to be added</span>';
    footer.innerHTML =
      '<div class="foot-cols">' +
        '<section><h2>Community Links</h2>' +
          '<a href="https://www.vlabs.ac.in/" target="_blank" rel="noopener">Virtual Labs Portal</a>' +
          '<a href="https://pages.cs.wisc.edu/~remzi/OSTEP/" target="_blank" rel="noopener">OSTEP, free OS textbook</a>' +
          '<a href="https://www.os-book.com/" target="_blank" rel="noopener">Operating System Concepts</a></section>' +
        '<section><h2>Contact Us</h2>' +
          '<p>Phone: General Information: ' + (SITE.phone || pending) + '</p>' +
          '<p>Email: ' + (SITE.email ? '<a class="inline" href="mailto:' + SITE.email + '">' + SITE.email + '</a>' : pending) + '</p></section>' +
        '<section><h2>Follow Us</h2><div class="social">' +
          Object.keys(ICONS).map(function (k) {
            const svg = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + ICONS[k] + '"/></svg>';
            const label = k.charAt(0).toUpperCase() + k.slice(1);
            return SITE[k]
              ? '<a class="' + k + '" href="' + SITE[k] + '" target="_blank" rel="noopener" aria-label="' + label + '">' + svg + '</a>'
              : '<span class="' + k + '" title="' + label + ' link to be added">' + svg + '</span>';
          }).join('') +
        '</div></section>' +
      '</div>' +
      '<p class="licence"><a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener">AGPL 3.0</a> &nbsp;&amp;&nbsp; ' +
      '<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">Creative Commons (CC BY-NC-SA 4.0)</a><span class="note">Student assignment for Operating Systems, not an official Virtual Labs page</span></p>';
    document.body.appendChild(footer);
  }

  /* menu */
  const burger = header.querySelector('.burger');
  function setMenu(open) {
    drawer.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) drawer.querySelector('a').focus();
  }
  burger.addEventListener('click', function () { setMenu(drawer.hidden); });
  drawer.addEventListener('click', function (e) { if (e.target === drawer) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !drawer.hidden) { setMenu(false); burger.focus(); }
  });

  /* rating and messages are kept in this browser only, there is no server */
  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (err) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (err) { return false; }
  }

  let toastTimer;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  function say(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 3200);
  }

  const stars = Array.from(header.querySelectorAll('[data-star]'));
  let rating = load('mal-rating', 0);
  function paintStars(n) {
    stars.forEach(function (s, i) {
      s.classList.toggle('on', i < n);
      s.setAttribute('aria-pressed', String(i < n));
    });
  }
  paintStars(rating);
  stars.forEach(function (s) {
    s.addEventListener('click', function () { rating = Number(s.dataset.star); paintStars(rating); });
  });
  header.querySelector('.rate').addEventListener('click', function () {
    if (!rating) { say('Pick a number of stars first.'); return; }
    say(save('mal-rating', rating) ? 'Rating of ' + rating + ' saved in this browser.' : 'This browser does not allow saving.');
  });

  const dialog = document.createElement('dialog');
  dialog.className = 'form-dialog';
  dialog.innerHTML =
    '<form method="dialog"><h2></h2><label for="msg"></label><textarea id="msg" rows="5" required></textarea>' +
    '<div class="row"><button class="outline" type="button" value="cancel">Cancel</button><button class="pill" type="submit"></button></div></form>';
  document.body.appendChild(dialog);
  let kind = 'bug';
  function openForm(which) {
    kind = which;
    const bug = which === 'bug';
    dialog.querySelector('h2').textContent = bug ? 'Report a Bug' : 'Share Your Experience';
    dialog.querySelector('label').textContent = bug
      ? 'What went wrong, and on which page?'
      : 'What helped you understand the topic, and what was confusing?';
    dialog.querySelector('[type=submit]').textContent = SITE.email ? 'Send by email' : 'Save';
    dialog.querySelector('textarea').value = '';
    dialog.showModal();
  }
  dialog.querySelector('[value=cancel]').addEventListener('click', function () { dialog.close(); });
  dialog.querySelector('form').addEventListener('submit', function () {
    const text = dialog.querySelector('textarea').value.trim();
    if (!text) return;
    if (SITE.email) {
      location.href = 'mailto:' + SITE.email + '?subject=' +
        encodeURIComponent(kind === 'bug' ? 'Bug report: memory allocation lab' : 'Feedback: memory allocation lab') +
        '&body=' + encodeURIComponent(text);
      return;
    }
    const all = load('mal-messages', []);
    all.push({ kind: kind, page: page, text: text, at: new Date().toISOString() });
    say(save('mal-messages', all) ? 'Saved in this browser.' : 'This browser does not allow saving.');
  });
  header.querySelector('.bug').addEventListener('click', function () { openForm('bug'); });
  const share = document.getElementById('share');
  if (share) share.addEventListener('click', function () { openForm('feedback'); });
})();
