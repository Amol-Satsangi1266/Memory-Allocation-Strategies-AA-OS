/*
 * Allocation engine. No DOM code in here.
 *
 * simulate(config, requests) replays the whole request list from an empty
 * memory and returns one record per request. Because it is a pure function,
 * replaying the same sequence under another policy is just another call.
 *
 * config   { scheme: 'variable' | 'fixed', policy: 'first' | 'best' | 'worst' | 'next',
 *            memory: KB, partitions: [KB, ...], coalesce: true | false }
 * requests { op: 'A', name: 'P1', size: 120 }  allocate
 *          { op: 'F', name: 'P1' }             free
 */
(function (root) {
  'use strict';

  const POLICIES = [
    { id: 'first', name: 'First-Fit' },
    { id: 'best', name: 'Best-Fit' },
    { id: 'worst', name: 'Worst-Fit' },
    { id: 'next', name: 'Next-Fit' }
  ];

  // A block is { addr, size, owner, used }. owner === null means it is free.
  function initialBlocks(cfg) {
    if (cfg.scheme === 'variable') {
      return [{ addr: 0, size: cfg.memory, owner: null, used: 0 }];
    }
    let addr = 0;
    return cfg.partitions.map(function (size) {
      const block = { addr: addr, size: size, owner: null, used: 0 };
      addr += size;
      return block;
    });
  }

  function memorySize(cfg) {
    return cfg.scheme === 'variable'
      ? cfg.memory
      : cfg.partitions.reduce(function (a, b) { return a + b; }, 0);
  }

  // Order in which free blocks are looked at. Next-Fit starts from the block
  // that contains the pointer (or the first one after it) and wraps around.
  function scanOrder(blocks, policy, pointer) {
    const free = blocks.filter(function (b) { return b.owner === null; });
    if (policy !== 'next') return free;
    const at = free.findIndex(function (b) { return b.addr + b.size > pointer; });
    return at <= 0 ? free : free.slice(at).concat(free.slice(0, at));
  }

  // Returns the free blocks examined and the one the policy picks (or null).
  function choose(blocks, policy, pointer, size) {
    const examined = [];
    let pick = null;
    for (const b of scanOrder(blocks, policy, pointer)) {
      const fits = b.size >= size;
      examined.push({ addr: b.addr, size: b.size, fits: fits, left: b.size - size });
      if (!fits) continue;
      if (policy === 'first' || policy === 'next') { pick = b; break; }
      if (pick === null) pick = b;
      else if (policy === 'best' && b.size < pick.size) pick = b;
      else if (policy === 'worst' && b.size > pick.size) pick = b;
    }
    return { examined: examined, pick: pick };
  }

  // Joins neighbouring free blocks. Returns how many joins were made.
  function coalesce(blocks) {
    let joins = 0;
    for (let i = 0; i < blocks.length - 1;) {
      if (blocks[i].owner === null && blocks[i + 1].owner === null) {
        blocks[i].size += blocks[i + 1].size;
        blocks.splice(i + 1, 1);
        joins++;
      } else i++;
    }
    return joins;
  }

  function largestRun(blocks) {
    let best = 0, run = 0;
    for (const b of blocks) {
      run = b.owner === null ? run + b.size : 0;
      if (run > best) best = run;
    }
    return best;
  }

  function measure(cfg, blocks) {
    const total = memorySize(cfg);
    let used = 0, internal = 0, free = 0, largest = 0, holes = 0;
    for (const b of blocks) {
      if (b.owner === null) {
        free += b.size;
        holes++;
        if (b.size > largest) largest = b.size;
      } else {
        used += b.used;
        internal += b.size - b.used;
      }
    }
    // Free memory outside the largest hole. Fixed partitions are never split
    // or joined, so (as textbooks do) no external fragmentation is charged.
    const external = cfg.scheme === 'variable' ? free - largest : 0;
    return {
      total: total, used: used, free: free, largest: largest, holes: holes,
      internal: internal, external: external,
      utilization: total ? used / total : 0,
      externalRatio: free ? external / free : 0
    };
  }

  function failureReason(cfg, blocks, size) {
    const m = measure(cfg, blocks);
    if (cfg.scheme === 'fixed') {
      return size > Math.max.apply(null, cfg.partitions) ? 'too-big' : 'busy';
    }
    if (m.free < size) return 'full';
    if (largestRun(blocks) >= size) return 'unmerged';
    return 'external';
  }

  function simulate(cfg, requests) {
    let blocks = initialBlocks(cfg);
    let pointer = 0;
    let failures = 0, searched = 0;
    const copy = function () { return blocks.map(function (b) { return Object.assign({}, b); }); };
    const start = { blocks: copy(), pointer: pointer, stats: measure(cfg, blocks), failures: 0, searched: 0 };

    const steps = requests.map(function (req) {
      const step = { req: req, ok: false, examined: [], addr: null, reason: null, joins: 0 };

      if (req.op === 'A') {
        if (blocks.some(function (b) { return b.owner === req.name; })) {
          step.reason = 'duplicate';
        } else {
          const found = choose(blocks, cfg.policy, pointer, req.size);
          step.examined = found.examined;
          searched += found.examined.length;
          const b = found.pick;
          if (b === null) {
            step.reason = failureReason(cfg, blocks, req.size);
            failures++;
          } else {
            step.ok = true;
            step.addr = b.addr;
            step.from = b.size;
            if (cfg.scheme === 'variable' && b.size > req.size) {
              const at = blocks.indexOf(b);
              blocks.splice(at + 1, 0, { addr: b.addr + req.size, size: b.size - req.size, owner: null, used: 0 });
              b.size = req.size;
            }
            b.owner = req.name;
            b.used = req.size;
            pointer = b.addr + b.size;
            if (pointer >= memorySize(cfg)) pointer = 0;
          }
        }
      } else {
        const b = blocks.find(function (x) { return x.owner === req.name; });
        if (!b) step.reason = 'absent';
        else {
          step.ok = true;
          step.addr = b.addr;
          step.freed = b.size;
          b.owner = null;
          b.used = 0;
          if (cfg.scheme === 'variable' && cfg.coalesce) step.joins = coalesce(blocks);
          const now = blocks.find(function (x) { return x.addr <= step.addr && x.addr + x.size > step.addr; });
          step.hole = { addr: now.addr, size: now.size };
        }
      }

      step.blocks = copy();
      step.pointer = pointer;
      step.stats = measure(cfg, blocks);
      step.failures = failures;
      step.searched = searched;
      return step;
    });

    return { start: start, steps: steps };
  }

  const api = { POLICIES: POLICIES, simulate: simulate, memorySize: memorySize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window === 'undefined' ? globalThis : window);
