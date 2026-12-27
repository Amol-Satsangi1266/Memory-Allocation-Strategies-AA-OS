/*
 * Simulation page. The whole picture is a function of three things: the
 * inputs, the request list and the cursor (how many requests have been run).
 * Any change replays the list through Engine.simulate and redraws.
 */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const A = function (name, size) { return { op: 'A', name: name, size: size }; };
  const F = function (name) { return { op: 'F', name: name }; };
  const POLICIES = Engine.POLICIES;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function parse(text) {
    return text.split(' ').map(function (t) {
      return t[0] === '-' ? F(t.slice(1)) : A(t.split(':')[0], Number(t.split(':')[1]));
    });
  }

  // "P1:80" allocates 80 KB to P1, "-P1" frees it.
  const PRESETS = [
    {
      id: 'mixed', name: 'Arrivals and exits', memory: 1000, parts: [80, 120, 200, 250, 350],
      reqs: 'P1:80 P2:90 P3:120 P4:40 P5:150 P6:250 -P2 P7:90 P8:200 -P4 -P6 P9:60 P10:250 P11:40'
    },
    {
      id: 'holes', name: 'Textbook: holes of 100, 500, 200, 300, 600', memory: 1780, parts: [100, 500, 200, 300, 600], only: 'variable',
      reqs: 'A:100 a:20 B:500 b:20 C:200 c:20 D:300 d:20 E:600 -A -B -C -D -E P1:212 P2:417 P3:112 P4:426'
    },
    {
      id: 'bestfails', name: 'A sequence where Best-Fit fails', memory: 1300, parts: [650, 600, 50], only: 'variable',
      reqs: 'P1:650 P2:20 P3:600 -P1 -P3 P4:500 P5:550 P6:125'
    },
    {
      id: 'checker', name: 'Alternate processes leave', memory: 640, parts: [80, 80, 160, 320], only: 'variable',
      reqs: 'P1:80 P2:80 P3:80 P4:80 P5:80 P6:80 P7:80 P8:80 -P1 -P3 -P5 -P7 P9:120 -P4 P10:240'
    },
    {
      id: 'parts', name: 'Textbook: 212, 417, 112, 426 KB', memory: 1700, count: 5, parts: [100, 500, 200, 300, 600], only: 'fixed',
      reqs: 'P1:212 P2:417 P3:112 P4:426 -P2 P5:90 -P3 P6:280 P7:480'
    },
    {
      id: 'tiny', name: 'Small processes in large partitions', memory: 1000, count: 5, parts: [60, 100, 140, 300, 400], only: 'fixed',
      reqs: 'P1:50 P2:90 P3:55 -P1 P4:130 P5:45 P6:240 -P3 P7:95 P8:60'
    },
    { id: 'random', name: 'Random sequence' },
    { id: 'own', name: 'My own requests' }
  ];

  const state = {
    mode: 'variable', scheme: 'variable', policy: 'first', merge: true,
    memory: 1000, count: 5, parts: [80, 120, 200, 250, 350],
    reqs: [], cursor: 0, live: false
  };
  let runs = [];       // one { policy, sim, map } per map on screen
  let playing = false;
  let animating = false;
  let job = 0;         // changes whenever a running animation must stop

  /* ---------- model ---------- */

  function config(policy) {
    if (state.scheme === 'variable') return { scheme: 'variable', policy: policy, memory: state.memory, coalesce: state.merge };
    let parts = state.parts;
    if (state.scheme === 'equal') {
      const each = Math.floor(state.memory / state.count);
      parts = Array(state.count).fill(each);
      parts[parts.length - 1] += state.memory - each * state.count;
    }
    return { scheme: 'fixed', policy: policy, partitions: parts };
  }
  function shownPolicies() {
    return state.mode === 'compare' ? POLICIES : POLICIES.filter(function (p) { return p.id === state.policy; });
  }
  function at(run) { return state.cursor ? run.sim.steps[state.cursor - 1] : run.sim.start; }

  function aliveAtEnd() {
    const names = [];
    state.reqs.forEach(function (r) {
      if (r.op === 'A') names.push(r.name);
      else if (names.indexOf(r.name) >= 0) names.splice(names.indexOf(r.name), 1);
    });
    return names;
  }
  function nextName() {
    let n = 1;
    state.reqs.forEach(function (r) { const m = /^P(\d+)$/.exec(r.name); if (m) n = Math.max(n, Number(m[1]) + 1); });
    return 'P' + n;
  }
  function randomReqs() {
    const total = Engine.memorySize(config('first'));
    const largest = state.scheme === 'variable' ? total * 0.3 : Math.max.apply(null, config('first').partitions);
    const list = [], alive = [];
    for (let i = 0, n = 1; i < 16; i++) {
      if (i > 4 && alive.length > 1 && Math.random() < 0.42) {
        list.push(F(alive.splice(Math.floor(Math.random() * alive.length), 1)[0]));
      } else {
        const size = Math.max(10, Math.round((0.12 + 0.88 * Math.random()) * largest / 10) * 10);
        list.push(A('P' + n, size)); alive.push('P' + n); n++;
      }
    }
    return list;
  }

  /* ---------- wording ---------- */

  const kb = function (n) { return n + ' KB'; };
  const pct = function (x) { return (x * 100).toFixed(1) + '%'; };
  const plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  function why(step, cfg) {
    const s = step.stats;
    switch (step.reason) {
      case 'full': return 'only ' + kb(s.free) + ' is free';
      case 'external': return kb(s.free) + ' is free, but the largest hole is ' + kb(s.largest);
      case 'unmerged': return 'neighbouring holes are large enough together, but they are not merged';
      case 'busy': return 'every partition that is large enough is occupied';
      case 'too-big': return 'the largest partition is ' + kb(Math.max.apply(null, cfg.partitions));
      case 'duplicate': return step.req.name + ' is already in memory';
      default: return step.req.name + ' is not in memory';
    }
  }
  function outcome(step, cfg) {
    const r = step.req;
    if (!step.ok) return (step.reason === 'absent' || step.reason === 'duplicate' ? 'skipped: ' : 'refused: ') + why(step, cfg);
    if (r.op === 'A') {
      const left = step.from - r.size;
      const rest = left === 0 ? 'exact fit'
        : cfg.scheme === 'variable' ? 'a ' + kb(left) + ' hole remains' : kb(left) + ' wasted inside the partition';
      return 'placed at address ' + step.addr + ', ' + rest;
    }
    if (cfg.scheme === 'fixed') return 'partition of ' + kb(step.freed) + ' is free again';
    if (step.joins) return 'freed and merged into a ' + kb(step.hole.size) + ' hole at ' + step.hole.addr;
    return 'freed, ' + kb(step.freed) + ' hole at ' + step.addr;
  }
  function command(r) { return r.op === 'A' ? 'allocate ' + r.name + ', ' + kb(r.size) : 'free ' + r.name; }

  /* ---------- memory map ---------- */

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function MemoryMap(mem, lane, axis) {
    this.mem = mem; this.lane = lane; this.axis = axis; this.height = mem.clientHeight;
  }
  MemoryMap.prototype.draw = function (snap, total, opts) {
    const H = this.height, mem = this.mem, px = function (v) { return v / total * H; };
    mem.textContent = '';
    if (this.lane) this.lane.textContent = '';
    snap.blocks.forEach(function (b) {
      const h = px(b.size);
      const node = el(b.owner ? 'button' : 'div', 'blk ' + (b.owner ? 'proc' : 'hole'));
      node.style.top = px(b.addr) + 'px';
      const range = b.addr + ' to ' + (b.addr + b.size);
      if (b.owner) {
        const hu = px(b.used);
        node.type = 'button';
        node.style.height = hu + 'px';
        node.dataset.name = b.owner;
        node.title = b.owner + ', ' + kb(b.used) + ', addresses ' + range + '. Click to free.';
        node.setAttribute('aria-label', 'Free ' + b.owner + ', ' + kb(b.used));
        if (hu >= 11) node.textContent = b.owner + ' ' + b.used;
        if (hu < 14) node.classList.add('tiny');
        if (opts.fresh === b.owner) node.classList.add('fresh');
        mem.append(node);
        if (b.size > b.used) {
          const w = el('div', 'blk waste'), hw = px(b.size - b.used);
          w.style.top = px(b.addr + b.used) + 'px';
          w.style.height = hw + 'px';
          if (hw >= 17) w.append(el('b', '', String(b.size - b.used)));
          mem.append(w);
        }
      } else {
        node.style.height = h + 'px';
        node.title = 'Free, ' + kb(b.size) + ', addresses ' + range;
        if (h >= 11) node.textContent = 'free ' + b.size;
        if (h < 14) node.classList.add('tiny');
        if (opts.joined === b.addr) node.classList.add('joined');
        mem.append(node);
      }
    });
    if (opts.pointer) {
      const p = el('div', 'ptr');
      p.style.top = px(snap.pointer) + 'px';
      p.title = 'Next search starts at ' + snap.pointer;
      mem.append(p);
    }
    if (this.axis) {
      this.axis.textContent = '';
      const marks = opts.detail ? snap.blocks.map(function (b) { return b.addr; }) : [0, .25, .5, .75].map(function (f) { return Math.round(f * total); });
      let last = -99;
      marks.concat(total).forEach(function (m) {
        const y = px(m);
        if (m !== total && (y - last < 12 || H - y < 12)) return;
        last = y;
        const s = el('span', '', String(m));
        s.style.top = y + 'px';
        this.axis.append(s);
      }, this);
    }
  };
  // Moves the request past every free block the policy looks at.
  MemoryMap.prototype.search = async function (step, total, pause, alive, onLook) {
    const H = this.height, px = function (v) { return v / total * H; };
    const g = el('div', 'ghost'), h = Math.max(px(step.req.size), 6);
    const first = step.examined[0];
    g.style.height = h + 'px';
    g.style.top = px(first ? first.addr : 0) + 'px';
    const wide = Boolean(this.lane);
    (this.lane || this.mem).append(g);
    const label = function (note) {
      g.textContent = '';
      if (h < 14) return;
      g.append(el('span', '', step.req.name + (wide ? ' ' + step.req.size : '')));
      if (h >= 32) g.firstChild.append(el('small', '', note));
    };
    label('');
    for (let i = 0; i < step.examined.length; i++) {
      const e = step.examined[i];
      g.style.top = px(e.addr) + 'px';
      await pause(i ? 0.6 : 0.3);
      if (!alive()) return;
      g.classList.toggle('no', !e.fits);
      label(e.fits ? 'leaves ' + e.left : (-e.left) + ' over');
      onLook(i);
      await pause(1);
      if (!alive()) return;
    }
    if (step.ok) {
      g.classList.remove('no');
      label('leaves ' + (step.from - step.req.size));
      if (step.examined[step.examined.length - 1].addr !== step.addr) {
        g.style.top = px(step.addr) + 'px';
        await pause(0.8);
        if (!alive()) return;
      }
      g.classList.add('in');
      await pause(0.75);
    } else {
      g.classList.add('no');
      label('refused');
      await pause(1);
    }
  };
  // Leaves the refused request standing next to memory until the next step.
  MemoryMap.prototype.refused = function (step, total) {
    if (!this.lane || step.examined.length === 0 && step.reason === 'duplicate') return;
    const h = Math.max(step.req.size / total * this.height, 6);
    const g = el('div', 'ghost no');
    g.style.height = h + 'px';
    g.style.top = '0px';
    if (h >= 14) g.append(el('span', '', step.req.name + ' ' + step.req.size));
    if (h >= 32) g.firstChild.append(el('small', '', 'refused'));
    this.lane.append(g);
  };

  /* ---------- drawing the page ---------- */

  function buildMaps() {
    const host = $('maps');
    host.textContent = '';
    const list = shownPolicies();
    const four = list.length > 1;
    const box = el('div', four ? 'four' : 'single');
    host.append(box);
    if (four) { box.append(el('span')); list.forEach(function (p) { box.append(el('h3', '', p.name)); }); }
    const axis = el('div', 'axis');
    box.append(axis);
    runs = list.map(function (p, i) {
      const mem = el('div', 'mem');
      box.append(mem);
      let lane = null;
      if (!four) { lane = el('div', 'lane'); box.append(lane); }
      return { policy: p, map: new MemoryMap(mem, lane, i === 0 ? axis : null) };
    });
    const stats = el(four ? 'div' : 'dl', four ? '' : 'stats');
    stats.id = 'stats';
    (four ? host : box).append(stats);
  }

  function simulateAll() {
    runs.forEach(function (r) {
      r.cfg = config(r.policy.id);
      r.sim = Engine.simulate(r.cfg, state.reqs);
    });
  }

  function drawMaps(freshStep) {
    runs.forEach(function (r) {
      const s = at(r), total = s.stats.total;
      r.map.draw(s, total, {
        detail: runs.length === 1,
        pointer: r.policy.id === 'next',
        fresh: s.req && s.ok && s.req.op === 'A' ? s.req.name : null,
        joined: freshStep && s.joins ? s.hole.addr : null
      });
      if (s.req && s.req.op === 'A' && !s.ok) r.map.refused(s, total);
    });
  }

  function failuresSoFar(run) {
    return run.sim.steps.slice(0, state.cursor).filter(function (s) { return s.req.op === 'A' && !s.ok && s.reason !== 'duplicate'; });
  }

  function drawStats() {
    const host = $('stats');
    host.textContent = '';
    if (runs.length === 1) {
      const s = at(runs[0]), m = s.stats, fails = failuresSoFar(runs[0]);
      const row = function (name, value, note, cls) {
        const d = el('div', cls);
        const dd = el('dd', '', value);
        if (note) dd.append(' ', el('small', '', note));
        d.append(el('dt', '', name), dd);
        host.append(d);
        return dd;
      };
      row('Utilization', pct(m.utilization), kb(m.used) + ' of ' + m.total);
      row('Internal fragmentation', kb(m.internal), m.internal ? 'in partitions' : '');
      row('External fragmentation', kb(m.external), m.external ? pct(m.externalRatio) + ' of free' : '');
      row(state.scheme === 'variable' ? 'Largest hole' : 'Largest free partition', kb(m.largest),
        kb(m.free) + ' free in ' + plural(m.holes, state.scheme === 'variable' ? 'hole' : 'partition', state.scheme === 'variable' ? 'holes' : 'partitions'));
      row(state.scheme === 'variable' ? 'Holes examined' : 'Partitions examined', String(s.searched), 'in total');
      const dd = row('Allocation failures', fails.length
        ? fails.map(function (f) { return f.req.name + ' (' + kb(f.req.size) + ')'; }).join(', ') : 'none', '', 'fails');
      if (!fails.length) dd.className = 'none';
      return;
    }
    const rows = [
      ['Failures', function (s) { return s.failures; }, String, -1],
      ['Utilization', function (s) { return s.stats.utilization; }, pct, 1],
      ['Internal frag.', function (s) { return s.stats.internal; }, kb, -1],
      ['External frag.', function (s) { return s.stats.external; }, kb, -1],
      [state.scheme === 'variable' ? 'Largest hole' : 'Largest free', function (s) { return s.stats.largest; }, kb, 0],
      ['Examined', function (s) { return s.searched; }, String, -1]
    ];
    const table = el('table', 'cmp');
    const head = el('tr');
    head.append(el('th', '', 'After this request'));
    runs.forEach(function (r) { const th = el('th', '', r.policy.name); th.scope = 'col'; head.append(th); });
    const thead = el('thead'), body = el('tbody');
    thead.append(head);
    rows.forEach(function (r) {
      const values = runs.map(function (run) { return r[1](at(run)); });
      const target = r[3] > 0 ? Math.max.apply(null, values) : Math.min.apply(null, values);
      const differ = r[3] !== 0 && values.some(function (v) { return v !== values[0]; });
      const tr = el('tr'), th = el('th', '', r[0]);
      th.scope = 'row';
      tr.append(th);
      values.forEach(function (v) { tr.append(el('td', differ && v === target ? 'best' : '', r[2](v))); });
      body.append(tr);
    });
    table.append(thead, body);
    host.append(table);
  }

  function drawHistory() {
    const host = $('history');
    host.textContent = '';
    if (!state.reqs.length) return;
    host.append(el('h3', '', runs.length === 1 ? 'Memory after each request' : 'Result of each request'));
    const jump = function (i) {
      return function () { if (state.live) { halt(); state.cursor = i + 1; render(); } };
    };
    if (runs.length === 1) {
      const film = el('div', 'film');
      runs[0].sim.steps.forEach(function (s, i) {
        const b = el('button', i >= state.cursor ? 'todo' : i === state.cursor - 1 ? 'here' : '');
        b.type = 'button';
        b.title = (i + 1) + '. ' + command(s.req);
        b.setAttribute('aria-label', 'Go to request ' + (i + 1) + ', ' + command(s.req));
        let rects = '';
        if (i < state.cursor) {
          s.blocks.forEach(function (k) {
            if (!k.owner) return;
            rects += '<rect data-name="' + k.owner + '" x="0" width="10" y="' + (k.addr + s.stats.total * .004) + '" height="' + Math.max(k.used - s.stats.total * .008, 1) + '"/>';
            if (k.size > k.used) rects += '<rect class="w" x="0" width="10" y="' + (k.addr + k.used) + '" height="' + (k.size - k.used) + '"/>';
          });
        }
        b.innerHTML = '<svg viewBox="0 0 10 ' + s.stats.total + '" preserveAspectRatio="none" aria-hidden="true">' + rects + '</svg>';
        const bad = i < state.cursor && s.req.op === 'A' && !s.ok;
        b.append(el('span', bad ? 'bad' : '', bad ? '✕' : String(i + 1)));
        b.addEventListener('click', jump(i));
        film.append(b);
      });
      host.append(film);
      return;
    }
    const grid = el('div', 'grid4');
    grid.style.gridTemplateColumns = '68px repeat(' + state.reqs.length + ', minmax(0, 1fr))';
    grid.append(el('span'));
    state.reqs.forEach(function (r, i) {
      const b = el('button', i === state.cursor - 1 ? 'here' : '', String(i + 1));
      b.type = 'button';
      b.title = (i + 1) + '. ' + command(r);
      b.setAttribute('aria-label', 'Go to request ' + (i + 1) + ', ' + command(r));
      b.addEventListener('click', jump(i));
      grid.append(b);
    });
    runs.forEach(function (run) {
      grid.append(el('span', '', run.policy.name));
      run.sim.steps.forEach(function (s, i) {
        const bad = s.req.op === 'A' && !s.ok;
        const c = el('i', i >= state.cursor ? 't' : bad ? 'x' : s.req.op === 'F' ? 'f' : '', i < state.cursor && bad ? '✕' : '');
        c.title = i < state.cursor ? run.policy.name + ': ' + command(s.req) + ', ' + outcome(s, run.cfg) : command(s.req);
        grid.append(c);
      });
    });
    host.append(grid);
  }

  function scanLines(step, cfg) {
    const word = cfg.scheme === 'variable' ? 'hole' : 'partition';
    return step.examined.map(function (e) {
      const picked = step.ok && e.addr === step.addr;
      return {
        cls: picked ? 'pick' : 'no',
        text: word + ' at ' + String(e.addr).padEnd(5) + kb(String(e.size).padStart(4)) + '  ' +
          (e.fits ? 'leaves ' + e.left + (picked ? ', chosen' : '') : 'too small by ' + (-e.left))
      };
    });
  }

  // openIndex is the request being animated; its scan lines appear one by one.
  function drawLines(openIndex) {
    const host = $('lines');
    host.textContent = '';
    state.reqs.forEach(function (r, i) {
      const done = i < state.cursor;
      const now = openIndex === undefined ? i === state.cursor : i === openIndex;
      const li = el('li', now ? 'now' : done ? 'done' : '');
      const cmd = el('div', 'cmd');
      cmd.append(el('span', '', command(r)));
      if (!done && !now || now && openIndex === undefined) {
        const x = el('button', '', '✕');
        x.type = 'button';
        x.setAttribute('aria-label', 'Remove ' + command(r));
        x.addEventListener('click', function () { halt(); state.reqs.splice(i, 1); own(); refresh(); });
        cmd.append(x);
      }
      li.append(cmd);
      const latest = i === state.cursor - 1 && openIndex === undefined;
      if (done || now && openIndex !== undefined) {
        const out = el('div', 'out');
        if (runs.length === 1) {
          const step = runs[0].sim.steps[i], cfg = runs[0].cfg;
          if (latest || now) scanLines(step, cfg).forEach(function (l) { out.append(el('div', l.cls + (now ? ' wait' : ''), l.text)); });
          if (done) out.append(el('div', step.ok ? '' : 'bad', outcome(step, cfg)));
        } else if (done) {
          const said = runs.map(function (run) { return shortOutcome(run.sim.steps[i], run.cfg); });
          const same = said.every(function (t) { return t === said[0]; });
          runs.slice(0, same ? 1 : 4).forEach(function (run, k) {
            const row = el('div', 'cols');
            row.append(el('span', '', same ? 'all four' : run.policy.name), el('span', run.sim.steps[i].ok ? '' : 'bad', said[k]));
            out.append(row);
          });
        }
        li.append(out);
      }
      host.append(li);
    });
    if (!state.reqs.length) host.append(el('li', '', 'No requests yet. Add one from User Inputs.'));
    const mark = host.querySelector('.now') || host.lastElementChild, paper = $('paper');
    if (state.cursor === 0 && openIndex === undefined) paper.scrollTop = 0;
    else {
      const y = mark.offsetTop - paper.offsetTop;
      const bottom = y + mark.offsetHeight;
      if (bottom + 60 > paper.scrollTop + paper.clientHeight || y < paper.scrollTop) paper.scrollTop = bottom - paper.clientHeight * 0.72;
    }
  }
  function shortOutcome(step, cfg) {
    if (step.req.op === 'A' && step.ok) return 'at ' + step.addr + ', leaves ' + (step.from - step.req.size);
    if (step.req.op === 'A') return 'refused, ' + (cfg.scheme === 'variable' ? 'largest hole ' + kb(step.stats.largest) : 'largest free ' + kb(step.stats.largest));
    if (!step.ok) return 'skipped, not in memory';
    return cfg.scheme === 'variable' ? 'hole of ' + kb(step.hole.size) + ' at ' + step.hole.addr : 'partition of ' + kb(step.freed) + ' free';
  }

  function andList(items) {
    return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  function drawConclusions() {
    const host = $('conclusions');
    host.textContent = '';
    const n = state.reqs.length;
    if (!state.live || !n || state.cursor < n) { host.append(el('p', '', 'Conclusions will show here')); return; }
    const p = function (t) { host.append(el('p', '', t)); };
    const asked = state.reqs.filter(function (r) { return r.op === 'A'; }).length;

    if (runs.length === 1) {
      const run = runs[0], m = at(run).stats, fails = failuresSoFar(run);
      p(run.policy.name + ' placed ' + (asked - fails.length) + ' of ' + plural(asked, 'allocation request', 'allocation requests') +
        ' and examined ' + plural(at(run).searched, run.cfg.scheme === 'variable' ? 'hole' : 'partition', run.cfg.scheme === 'variable' ? 'holes' : 'partitions') + ' to do it.');
      fails.slice(0, 4).forEach(function (f) {
        p(f.req.name + ' (' + kb(f.req.size) + ') was refused at request ' + (run.sim.steps.indexOf(f) + 1) + ': ' + why(f, run.cfg) +
          (f.reason === 'external' ? '. This is external fragmentation.' : '.'));
      });
      if (fails.length > 4) p((fails.length - 4) + ' more requests were refused.');
      if (run.cfg.scheme === 'fixed') {
        p('Memory ends ' + pct(m.utilization) + ' utilized, with ' + kb(m.internal) + ' lost to internal fragmentation inside occupied partitions.');
      } else {
        p('Memory ends ' + pct(m.utilization) + ' utilized. ' + (m.free
          ? kb(m.free) + ' is free in ' + plural(m.holes, 'hole', 'holes') + (m.external ? ', and ' + kb(m.external) + ' of it lies outside the largest hole.' : '.')
          : 'No memory is free.'));
      }
      p('Choose another placement policy to replay the same ' + n + ' requests.');
      return;
    }

    const names = function (list) { return andList(list.map(function (r) { return r.policy.name; })); };
    const f = function (r) { return at(r).failures; };
    const least = Math.min.apply(null, runs.map(f)), most = Math.max.apply(null, runs.map(f));
    if (least === most) {
      p('All four policies had the same number of failures (' + least + ') on this sequence.');
    } else {
      const good = runs.filter(function (r) { return f(r) === least; }), bad = runs.filter(function (r) { return f(r) === most; });
      p(names(good) + ' did best on this sequence with ' + plural(least, 'failure', 'failures') + '. ' +
        names(bad) + ' did worst with ' + most + '.');
    }
    const key = function (s) { return s.blocks.map(function (b) { return b.addr + (b.owner || '-'); }).join(); };
    let split = -1;
    for (let i = 0; i < n && split < 0; i++) {
      if (runs.some(function (r) { return key(r.sim.steps[i]) !== key(runs[0].sim.steps[i]); })) split = i;
    }
    p(split < 0 ? 'The memory maps never differ, so the choice of policy did not matter here.'
      : split === 0 ? 'The policies choose different ' + (state.scheme === 'variable' ? 'holes' : 'partitions') + ' from the first request, ' + command(state.reqs[0]) + '.'
      : 'The maps are identical until request ' + (split + 1) + ' (' + command(state.reqs[split]) + '), where the policies first choose different ' +
        (state.scheme === 'variable' ? 'holes.' : 'partitions.'));
    const blamed = runs.filter(function (r) { return failuresSoFar(r).some(function (s) { return s.reason === 'external'; }); });
    if (blamed.length) p(names(blamed) + ' refused at least one request although enough memory was free in total. This is external fragmentation.');
    if (state.scheme !== 'variable') {
      const w = runs.map(function (r) { return at(r).stats.internal; });
      const lo = Math.min.apply(null, w), hi = Math.max.apply(null, w);
      p(lo === hi ? 'Internal fragmentation ends at ' + kb(lo) + ' under every policy.'
        : 'Internal fragmentation ends between ' + kb(lo) + ' (' + names(runs.filter(function (r) { return at(r).stats.internal === lo; })) + ') and ' +
          kb(hi) + ' (' + names(runs.filter(function (r) { return at(r).stats.internal === hi; })) + '). Compare it together with failures, since a refused process wastes nothing.');
    }
    const q = runs.map(function (r) { return at(r).searched; }), quick = Math.min.apply(null, q);
    if (q.some(function (v) { return v !== quick; })) {
      p(names(runs.filter(function (r) { return at(r).searched === quick; })) + ' examined the fewest ' +
        (state.scheme === 'variable' ? 'holes' : 'partitions') + ' (' + quick + '). The most examined by any policy was ' + Math.max.apply(null, q) + '.');
    }
  }

  function drawInputs() {
    const s = state;
    document.querySelectorAll('#scheme label').forEach(function (l) {
      const v = l.dataset.for;
      l.hidden = s.mode === 'variable' || s.mode === 'fixed' && v === 'variable';
      l.firstChild.checked = v === s.scheme;
    });
    $('scheme').hidden = s.mode === 'variable';
    $('row-memory').hidden = s.scheme === 'unequal';
    $('row-count').hidden = s.scheme !== 'equal';
    $('row-parts').hidden = s.scheme !== 'unequal';
    $('row-merge').hidden = s.scheme !== 'variable';
    $('row-policy').hidden = s.mode === 'compare';
    document.querySelectorAll('#policy input').forEach(function (i) { i.checked = i.value === s.policy; });
    $('memory').value = s.memory; $('o-memory').textContent = kb(s.memory);
    $('count').value = s.count; $('o-count').textContent = s.count + ' of ' + kb(Math.floor(s.memory / s.count));
    if (document.activeElement !== $('parts')) {
      $('parts').value = s.parts.join(', ');
      $('o-parts').textContent = 'total ' + kb(Engine.memorySize({ partitions: s.parts }));
      $('o-parts').className = '';
    }
    $('merge').checked = s.merge;
    $('shuffle').hidden = $('preset').value !== 'random';
    $('next-name').textContent = nextName();
    $('o-size').textContent = kb(Number($('size').value));
    $('add').textContent = 'Allocate ' + nextName();
    const alive = aliveAtEnd(), v = $('victim'), was = v.value;
    v.textContent = '';
    alive.forEach(function (n) { v.append(new Option(n, n)); });
    if (alive.indexOf(was) >= 0) v.value = was;
    v.disabled = $('free').disabled = !alive.length;
    document.querySelectorAll('.inputs input[type=range]').forEach(function (r) {
      const f = (r.value - r.min) / (r.max - r.min);
      r.style.setProperty('--fill', 'calc(' + f * 100 + '% + ' + (10 - 20 * f) + 'px)');
    });
    $('k-waste').hidden = s.scheme === 'variable';
    $('k-pointer').hidden = s.mode !== 'compare' && s.policy !== 'next';
  }

  function drawButtons() {
    const end = state.cursor >= state.reqs.length;
    $('run').disabled = !state.live || end;
    $('all').disabled = !state.live || end && !playing;
    $('all').textContent = playing ? 'Pause' : 'Run all';
    $('back').disabled = $('restart').disabled = !state.live || state.cursor === 0;
    $('calc').classList.toggle('off', !state.live);
    $('results').classList.toggle('off', !state.live);
    $('where').textContent = !state.live ? ''
      : (runs.length === 1 ? runs[0].policy.name + ', ' : '') + (state.cursor
        ? 'after request ' + state.cursor + ' of ' + state.reqs.length + ' (' + command(state.reqs[state.cursor - 1]) + ')'
        : 'memory is empty');
  }

  function render(freshStep) {
    drawMaps(freshStep); drawStats(); drawHistory(); drawLines(); drawConclusions(); drawButtons();
  }
  // After any change to inputs or requests.
  function refresh() {
    state.cursor = Math.min(state.cursor, state.reqs.length);
    simulateAll(); drawInputs(); render();
  }
  function rebuild() { drawInputs(); buildMaps(); refresh(); }

  /* ---------- running ---------- */

  function stop() { job++; playing = false; }

  async function advance() {
    if (state.cursor >= state.reqs.length) return;
    const mine = ++job;
    const alive = function () { return mine === job; };
    const i = state.cursor;
    const beat = playing ? 210 : 330;
    const pause = function (k) { return new Promise(function (done) { setTimeout(done, beat * k); }); };

    if (!calm.matches && !document.hidden) {
      drawLines(i); drawButtons();
      const waiting = $('lines').querySelectorAll('.wait');
      runs.forEach(function (r) { if (r.map.lane) r.map.lane.textContent = ''; });
      await Promise.all(runs.map(async function (r) {
        const step = r.sim.steps[i];
        if (step.req.op === 'A') {
          await r.map.search(step, step.stats.total, pause, alive, function (k) {
            if (runs.length === 1 && waiting[k]) waiting[k].classList.remove('wait');
          });
        } else {
          const b = r.map.mem.querySelector('[data-name="' + step.req.name + '"]');
          if (b) b.classList.add('leaving');
          await pause(0.8);
        }
      }));
      if (!alive()) return;
    }
    state.cursor = i + 1;
    animating = false;
    render(true);
  }

  $('run').addEventListener('click', async function () {
    if (animating) { stop(); animating = false; state.cursor++; render(true); return; }  // second press skips ahead
    playing = false;
    animating = true;
    await advance();
  });
  $('all').addEventListener('click', async function () {
    if (playing) { stop(); animating = false; render(); return; }
    playing = true;
    animating = true;
    drawButtons();
    while (playing && state.cursor < state.reqs.length) {
      const before = state.cursor;
      animating = true;
      await advance();
      if (state.cursor === before || !playing) return;
      const mine = job;
      await new Promise(function (done) { setTimeout(done, 420); });
      if (mine !== job) return;
    }
    playing = false;
    drawButtons();
  });
  function halt() { stop(); animating = false; }
  $('back').addEventListener('click', function () { const was = animating; halt(); if (!was) state.cursor = Math.max(0, state.cursor - 1); render(); });
  $('restart').addEventListener('click', function () { halt(); state.cursor = 0; render(); });

  /* ---------- inputs ---------- */

  function own() { $('preset').value = 'own'; }

  function fillPresets() {
    const s = $('preset');
    s.textContent = '';
    PRESETS.forEach(function (p) {
      if (p.only && state.mode !== 'compare' && p.only !== state.mode) return;
      s.append(new Option(p.name, p.id));
    });
  }
  function loadPreset(id) {
    const p = PRESETS.find(function (x) { return x.id === id; });
    if (p.reqs) {
      state.reqs = parse(p.reqs);
      state.memory = p.memory;
      state.parts = p.parts.slice();
      if (p.count) state.count = p.count;
      if (state.mode === 'compare') state.scheme = p.only === 'fixed' ? 'unequal' : 'variable';
    } else if (id === 'random') state.reqs = randomReqs();
    else state.reqs = [];
    state.cursor = 0;
  }
  function setMode(mode) {
    halt();
    state.mode = mode;
    state.scheme = mode === 'fixed' ? 'unequal' : 'variable';
    state.live = false;
    state.merge = true;
    fillPresets();
    $('preset').value = mode === 'fixed' ? 'parts' : 'mixed';
    loadPreset($('preset').value);
    rebuild();
  }

  $('select').addEventListener('click', function () { setMode($('mode').value); });
  $('submit').addEventListener('click', function () {
    halt();
    state.live = true;
    state.cursor = 0;
    render();
    if (innerWidth <= 760) $('calc').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    $('run').focus({ preventScroll: true });
  });

  POLICIES.forEach(function (p) {
    const l = el('label'), i = el('input');
    i.type = 'radio'; i.name = 'policy'; i.value = p.id;
    l.append(i, p.name);
    $('policy').append(l);
  });
  $('policy').addEventListener('change', function (e) { halt(); state.policy = e.target.value; rebuild(); });
  $('scheme').addEventListener('change', function (e) { halt(); state.scheme = e.target.value; refresh(); });
  $('memory').addEventListener('input', function (e) { halt(); state.memory = Number(e.target.value); refresh(); });
  $('count').addEventListener('input', function (e) { halt(); state.count = Number(e.target.value); refresh(); });
  $('merge').addEventListener('change', function (e) { halt(); state.merge = e.target.checked; refresh(); });
  $('size').addEventListener('input', drawInputs);
  $('parts').addEventListener('input', function (e) {
    const list = e.target.value.split(/[\s,]+/).filter(Boolean).map(Number);
    const bad = !list.length ? 'enter at least one size'
      : list.length > 16 ? 'use at most 16 partitions'
      : list.some(function (n) { return !Number.isInteger(n) || n < 10 || n > 2000; }) ? 'use whole numbers from 10 to 2000' : '';
    $('o-parts').textContent = bad || 'total ' + kb(list.reduce(function (a, b) { return a + b; }, 0));
    $('o-parts').className = bad ? 'bad' : '';
    if (!bad) { halt(); state.parts = list; refresh(); }
  });
  $('parts').addEventListener('blur', drawInputs);
  $('shuffle').addEventListener('click', function () { halt(); loadPreset('random'); refresh(); });
  $('preset').addEventListener('change', function (e) { halt(); loadPreset(e.target.value); refresh(); });

  // A request added after the sequence has finished runs straight away.
  function append(req) {
    const finished = state.live && state.cursor === state.reqs.length;
    halt();
    state.reqs.push(req);
    own();
    refresh();
    if (finished) { animating = true; advance(); }
  }
  $('add').addEventListener('click', function () { append(A(nextName(), Number($('size').value))); });
  $('free').addEventListener('click', function () { if ($('victim').value) append(F($('victim').value)); });

  $('maps').addEventListener('click', function (e) {
    const b = e.target.closest('.proc');
    if (!b || !state.live) return;
    halt();
    state.reqs.splice(state.cursor, 0, F(b.dataset.name));
    // Drop the later request that would have freed the same process.
    const again = state.reqs.findIndex(function (r, i) { return i > state.cursor && r.op === 'F' && r.name === b.dataset.name; });
    if (again > 0) state.reqs.splice(again, 1);
    own();
    refresh();
    animating = true;
    advance();
  });

  // Pointing at a process marks it everywhere it appears.
  function mark(name) {
    document.querySelectorAll('#results [data-name]').forEach(function (n) { n.classList.toggle('hot', n.dataset.name === name); });
  }
  ['mouseover', 'focusin'].forEach(function (t) {
    $('results').addEventListener(t, function (e) { const b = e.target.closest('.proc'); mark(b ? b.dataset.name : null); });
  });
  ['mouseleave', 'focusout'].forEach(function (t) { $('results').addEventListener(t, function () { mark(null); }); });

  setMode('variable');
})();
