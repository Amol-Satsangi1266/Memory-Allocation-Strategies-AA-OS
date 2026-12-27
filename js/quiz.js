/* Renders a test from questions.js, checks the answers and shows why. */
(function () {
  'use strict';
  const root = document.querySelector('[data-quiz]');
  const questions = window.QUIZ[root.dataset.quiz];
  const levels = questions.map(function (q) { return q.level; })
    .filter(function (l, i, all) { return l && all.indexOf(l) === i; });

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  const bar = el('div', 'levels');
  if (levels.length) {
    bar.append(el('span', '', 'Choose difficulty:'));
    levels.forEach(function (l) {
      const label = el('label');
      const box = el('input');
      box.type = 'checkbox'; box.checked = true; box.value = l;
      box.addEventListener('change', filter);
      label.append(box, l);
      bar.append(label);
    });
  }
  root.append(bar);

  const form = el('form');
  root.append(form);
  const blocks = questions.map(function (q, qi) {
    const set = el('fieldset');
    set.append(el('legend', '', q.q));
    if (q.strip) {
      const strip = el('div', 'strip');
      q.strip.forEach(function (b) {
        const s = el('span', b[0] ? '' : 'free', b[0] ? (b[1] >= 40 ? b[0] + ', ' + b[1] : '') : String(b[1]));
        s.style.flex = b[1] + ' 1 0';
        s.title = (b[0] || 'free') + ', ' + b[1] + ' KB';
        strip.append(s);
      });
      set.append(strip);
    }
    q.options.forEach(function (text, oi) {
      const label = el('label', 'opt');
      const input = el('input');
      input.type = 'radio'; input.name = 'q' + qi; input.value = oi;
      label.append(input, 'abcd'[oi] + ': ' + text);
      set.append(label);
    });
    const why = el('p', 'why');
    why.hidden = true;
    set.append(why);
    form.append(set);
    return { q: q, set: set, why: why };
  });

  const submit = el('button', 'outline', 'Submit Quiz');
  submit.type = 'submit';
  const score = el('span', 'score');
  score.setAttribute('role', 'status');
  form.append(submit, score);

  function shown() { return blocks.filter(function (b) { return !b.set.hidden; }); }
  function filter() {
    const on = Array.from(bar.querySelectorAll('input:checked')).map(function (b) { return b.value; });
    blocks.forEach(function (b) { b.set.hidden = on.indexOf(b.q.level) < 0; });
    submit.hidden = shown().length === 0;
    score.textContent = submit.hidden ? 'Choose at least one difficulty level.' : '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    let right = 0, blank = 0;
    shown().forEach(function (b) {
      const picked = b.set.querySelector('input:checked');
      const labels = b.set.querySelectorAll('.opt');
      labels.forEach(function (l) { l.classList.remove('right', 'wrong'); });
      b.why.hidden = !picked;
      if (!picked) { blank++; return; }
      const ok = Number(picked.value) === b.q.answer;
      if (ok) right++;
      picked.parentNode.classList.add(ok ? 'right' : 'wrong');
      b.why.textContent = (ok ? 'Correct. ' : 'Not correct. ') + b.q.why;
    });
    score.textContent = right + ' out of ' + shown().length + ' correct' + (blank ? ', ' + blank + ' not answered' : '');
  });
})();
