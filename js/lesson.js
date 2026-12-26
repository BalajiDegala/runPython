// RUN: Python - Lesson Page Logic

(async function() {
  // Redirect legacy hash routes
  if (redirectHashToPath()) {
    location.reload();
    return;
  }

  renderNav('lesson');

  // Get lesson ID from URL
  const pathParts = location.pathname.split('/');
  const lessonId = pathParts[pathParts.length - 1] || 'l1-1';

  // Load course data
  const data = await loadCourseData();
  const all = allLessons;

  // Find current lesson
  const lessonIdx = all.findIndex(x => x.id === lessonId);
  const L = all[lessonIdx] || all[0];

  if (!L) {
    location.href = '/course';
    return;
  }

  // Update navigation
  const prev = all[lessonIdx - 1];
  const next = all[lessonIdx + 1];

  $('prevL').href = prev ? `/lesson/${prev.id}` : '#';
  $('prevL').setAttribute('aria-disabled', !prev);
  $('nextL').href = next ? `/lesson/${next.id}` : '#';
  $('nextL').setAttribute('aria-disabled', !next);
  $('nextT').textContent = next ? `Next: ${next.t}` : 'Next';

  // Update header
  $('lCrumb').textContent = `Part ${L.lv + 1} · ${L.lvName} · ${L.n} of ${L.total}`;
  $('lTitle').textContent = L.t;
  document.title = `${L.t} - RUN: Python`;

  // Check if lesson is built (for now, only l1-1 through l2-7 have content)
  const builtLessons = [
    'l1-1', 'l1-2', 'l1-3', 'l1-3b', 'l1-4', 'l1-5', 'l1-6',
    'l2-1', 'l2-2', 'l2-3', 'l2-4', 'l2-4b', 'l2-5', 'l2-6', 'l2-6b', 'l2-7'
  ];
  const isBuilt = builtLessons.includes(L.id);

  if (!isBuilt) {
    $('lbody').hidden = true;
    $('prog').hidden = true;
    $('soon').hidden = false;
    $('lSub').textContent = `Part of ${L.lvName}: ${data.levels[L.lv].description.toLowerCase()}.`;
    $('soonText').textContent = `"${L.t}" will follow the same see, play, read and write steps as everything else on RUN.`;
    return;
  }

  // For built lessons, load from main index.html (temporary - full migration pending)
  // For now, redirect to the main app with hash
  const redirectUrl = `/?lesson=${L.id}#${L.id}`;

  // Show loading message and redirect
  $('lSub').textContent = 'Loading lesson content...';

  // Actually, let's show a placeholder for now since the full lesson logic is in the monolithic file
  $('lSub').textContent = 'This lesson is available. Click below to view it in the full app.';
  $('p0').innerHTML = `
    <h3>Lesson Loading</h3>
    <p>This multi-page architecture is under development. For now, lessons are served from the main application.</p>
    <div class="next" style="justify-content:flex-start">
      <a class="btn go" href="/#${L.id}">Open this lesson</a>
      <a class="btn" href="/course">Back to map</a>
    </div>
  `;

  // Update progress display
  const done = doneOf(L.id);
  $('prog').textContent = `${done.length} of 4 steps done`;

  // Tab handling
  const tabs = document.querySelectorAll('#tabs button');
  const panes = document.querySelectorAll('.pane');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const paneId = tab.dataset.p;
      tabs.forEach(t => t.setAttribute('aria-selected', 'false'));
      tab.setAttribute('aria-selected', 'true');
      panes.forEach(p => p.classList.remove('on'));
      const pane = document.getElementById('p' + paneId) ||
                   document.getElementById(paneId === '5' ? 'pnote' : paneId === '6' ? 'pprac' : 'p' + paneId);
      if (pane) pane.classList.add('on');
    });
  });

  // Store last visited lesson
  store.set('run.last', L.id);

  // Start auth
  ME.start();
})();
