/* strip: a picture of memory. ['P1', 150] is a process, [null, 90] is a hole. */
window.QUIZ = {
  pretest: [
    {
      q: 'What does contiguous memory allocation require?',
      options: ['Each process occupies one unbroken range of addresses', 'Each process is split into pages of equal size', 'All processes have the same size', 'None of the above'],
      answer: 0, why: 'Contiguous means the whole process sits in a single range, with no gaps.'
    },
    {
      q: 'Which hole does First-Fit choose?',
      options: ['The smallest hole that is large enough', 'The largest hole', 'The first hole found that is large enough', 'The hole freed most recently'],
      answer: 2, why: 'It scans from the start of memory and stops at the first hole that fits.'
    },
    {
      q: 'What is internal fragmentation?',
      options: ['Free memory split into holes between processes', 'Unused memory inside a partition given to a process', 'Memory used by the operating system', 'Both (a) and (b)'],
      answer: 1, why: 'The process owns the whole partition but uses only part of it.'
    },
    {
      q: 'What is external fragmentation?',
      options: ['Free memory split into separate holes, each too small for a request', 'Unused memory inside a partition given to a process', 'Memory lost to hardware faults', 'None of the above'],
      answer: 0, why: 'The total may be enough, but no single hole is.'
    },
    {
      q: 'What does coalescing do?',
      options: ['Moves processes together to make one hole', 'Joins neighbouring free holes into one', 'Splits a hole to fit a process', 'Swaps a process out to disk'],
      answer: 1, why: 'Moving processes is compaction. Coalescing only joins holes that already touch.'
    }
  ],
  posttest: [
    {
      level: 'Beginner',
      q: 'A 212 KB process arrives. Which hole does Best-Fit give it? (sizes in KB)',
      strip: [[null, 100], ['P1', 20], [null, 500], ['P2', 20], [null, 200], ['P3', 20], [null, 300], ['P4', 20], [null, 600]],
      options: ['200 KB', '300 KB', '500 KB', '600 KB'],
      answer: 1, why: '300 KB is the smallest hole that can hold 212 KB. The 200 KB hole is too small.'
    },
    {
      level: 'Beginner',
      q: 'A 148 KB process is loaded into a fixed partition of 200 KB. How much internal fragmentation results?',
      options: ['0 KB', '148 KB', '52 KB', '348 KB'],
      answer: 2, why: '200 − 148 = 52 KB is unused inside the partition.'
    },
    {
      level: 'Beginner',
      q: 'P2 is freed and neighbouring holes are merged. What is left between P1 and P3? (sizes in KB)',
      strip: [['P1', 100], [null, 40], ['P2', 60], [null, 90], ['P3', 110]],
      options: ['Three holes of 40, 60 and 90 KB', 'Two holes of 100 and 90 KB', 'One hole of 190 KB', 'One hole of 130 KB'],
      answer: 2, why: 'P2 touches a hole on each side, so all three join: 40 + 60 + 90 = 190 KB.'
    },
    {
      level: 'Intermediate',
      q: 'Holes of 40, 60 and 50 KB are free and a 120 KB request is refused. What is the external fragmentation, taken as the free memory outside the largest hole?',
      options: ['150 KB', '90 KB', '60 KB', '30 KB'],
      answer: 1, why: '150 KB is free in total and the largest hole is 60 KB, so 150 − 60 = 90 KB.'
    },
    {
      level: 'Intermediate',
      q: 'Requests of 212, 417, 112 and 426 KB arrive in this order. Which policy can place all four? (sizes in KB)',
      strip: [[null, 100], ['P1', 20], [null, 500], ['P2', 20], [null, 200], ['P3', 20], [null, 300], ['P4', 20], [null, 600]],
      options: ['First-Fit', 'Best-Fit', 'Worst-Fit', 'Next-Fit'],
      answer: 1, why: 'Best-Fit uses the 300, 500, 200 and 600 KB holes. The other three have no hole left for 426 KB.'
    },
    {
      level: 'Intermediate',
      q: 'Only two holes are free. Requests of 500, 550 and 125 KB arrive in this order. Which policy refuses the 125 KB request? (sizes in KB)',
      strip: [[null, 650], ['P1', 20], [null, 600]],
      options: ['First-Fit', 'Best-Fit', 'Worst-Fit', 'None of them'],
      answer: 1, why: 'Best-Fit puts 500 in the 600 hole and 550 in the 650 hole, leaving two holes of 100 KB. First-Fit and Worst-Fit are left with a 150 KB hole.'
    }
  ]
};
