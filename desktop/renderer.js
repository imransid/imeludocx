(function () {
  let backendUrl = 'http://localhost:3847';
  let selectedProjectId = null;
  let activeCategory = 'all'; // 'all' | 'release' | 'backend' | 'frontend' | 'technical'
  let allDocs = [];
  let selectedDocId = null;

  // DOM refs
  const projectListEl = document.getElementById('projectList');
  const listStatusEl = document.getElementById('listStatus');
  const addProjectBtn = document.getElementById('addProject');
  const generateForFolderBtn = document.getElementById('generateForFolder');
  const browseFolderBtn = document.getElementById('browseFolder');
  const projectNameEl = document.getElementById('projectName');
  const projectPathEl = document.getElementById('projectPath');
  const generateBtn = document.getElementById('generateDocs');
  const selectedNameEl = document.getElementById('selectedName');
  const generateStatusEl = document.getElementById('generateStatus');
  const generateResultEl = document.getElementById('generateResult');
  const activityCurrentEl = document.getElementById('activityCurrent');
  const activityCurrentTextEl = activityCurrentEl ? activityCurrentEl.querySelector('.activity-current-text') : null;
  const activityCurrentSpinnerEl = activityCurrentEl ? activityCurrentEl.querySelector('.activity-current-spinner') : null;
  const activityLogEl = document.getElementById('activityLog');
  const checkDocsStatusBtn = document.getElementById('checkDocsStatus');
  const docsStatusSummaryEl = document.getElementById('docsStatusSummary');
  const docsStatusDetailEl = document.getElementById('docsStatusDetail');
  const backendStatusEl = document.getElementById('backendStatus');
  const docListPanel = document.getElementById('docListPanel');
  const docContentPanel = document.getElementById('docContentPanel');
  const docEmptyState = document.getElementById('docEmptyState');

  // Confirmation dialog
  const confirmOverlay = document.getElementById('confirmOverlay');
  const confirmTitle = document.getElementById('confirmTitle');
  const confirmMessage = document.getElementById('confirmMessage');
  const confirmCancel = document.getElementById('confirmCancel');
  const confirmOk = document.getElementById('confirmOk');

  // Category tabs
  const categoryTabsEl = document.getElementById('categoryTabs');
  const badgeAll = document.getElementById('badgeAll');
  const badgeRelease = document.getElementById('badgeRelease');
  const badgeBackend = document.getElementById('badgeBackend');
  const badgeFrontend = document.getElementById('badgeFrontend');
  const badgeTechnical = document.getElementById('badgeTechnical');

  var activityLog = [];
  var maxLogEntries = 12;

  // ─── Confirmation dialog ───
  var pendingConfirmResolve = null;

  function showConfirm(title, message) {
    return new Promise(function (resolve) {
      pendingConfirmResolve = resolve;
      confirmTitle.textContent = title;
      confirmMessage.textContent = message;
      confirmOverlay.classList.remove('hidden');
    });
  }

  confirmCancel.addEventListener('click', function () {
    confirmOverlay.classList.add('hidden');
    if (pendingConfirmResolve) pendingConfirmResolve(false);
    pendingConfirmResolve = null;
  });

  confirmOk.addEventListener('click', function () {
    confirmOverlay.classList.add('hidden');
    if (pendingConfirmResolve) pendingConfirmResolve(true);
    pendingConfirmResolve = null;
  });

  // ─── Backend connectivity check ───
  async function checkBackendHealth() {
    backendStatusEl.className = 'backend-status checking';
    backendStatusEl.innerHTML = '<span class="dot"></span>Checking…';
    try {
      var res = await doRequest('GET', '/health');
      if (res.ok && res.data && res.data.status === 'ok') {
        backendStatusEl.className = 'backend-status connected';
        backendStatusEl.innerHTML = '<span class="dot"></span>Connected';
        return true;
      } else {
        throw new Error('Unexpected response');
      }
    } catch (_) {
      backendStatusEl.className = 'backend-status disconnected';
      backendStatusEl.innerHTML = '<span class="dot"></span>Backend offline';
      return false;
    }
  }

  function setTaskStatus(currentText, state) {
    var displayText = state === 'done' ? 'Completed' : (currentText || 'Idle');
    if (activityCurrentTextEl) activityCurrentTextEl.textContent = displayText;
    activityCurrentEl.className = 'activity-current ' + (state === 'busy' ? 'busy' : state === 'done' ? 'done' : state === 'fail' ? 'fail' : '');
    if (activityCurrentSpinnerEl) {
      if (state === 'busy') activityCurrentSpinnerEl.classList.remove('hidden');
      else activityCurrentSpinnerEl.classList.add('hidden');
    }
  }

  function addActivityLog(text, type) {
    activityLog.push({ text: text, type: type || 'info' });
    if (activityLog.length > maxLogEntries) activityLog.shift();
    activityLogEl.innerHTML = activityLog.slice().reverse().map(function (e) {
      var c = e.type === 'success' ? ' success' : e.type === 'error' ? ' error' : '';
      return '<div class="' + c + '">' + escapeHtml(e.text) + '</div>';
    }).join('');
  }

  function showListStatus(msg, type) {
    listStatusEl.textContent = msg;
    listStatusEl.className = 'status ' + (type || 'info');
    listStatusEl.classList.remove('hidden');
  }
  function showGenerateStatus(msg, type) {
    generateStatusEl.textContent = msg;
    generateStatusEl.className = 'status ' + (type || 'info');
    generateStatusEl.classList.remove('hidden');
  }

  function doRequest(method, path, body) {
    if (window.imeluDocx && window.imeluDocx.apiRequest) {
      return window.imeluDocx.apiRequest(method, path, body);
    }
    return fetch(backendUrl + path, {
      method: method,
      headers: body != null ? { 'Content-Type': 'application/json' } : {},
      body: body != null ? JSON.stringify(body) : undefined,
    }).then(function (r) {
      return r.json().then(function (data) {
        return { ok: r.ok, status: r.status, statusText: r.statusText, data: data };
      }).catch(function () {
        return { ok: r.ok, status: r.status, statusText: r.statusText, data: {} };
      });
    }).catch(function (err) {
      var msg = err && (err.message || String(err));
      if (/fetch failed|ECONNREFUSED|Failed to fetch|NetworkError|ENOTFOUND/i.test(msg)) {
        throw new Error('Backend unreachable at ' + backendUrl + '. Is the imeludocx backend running? (e.g. yarn start in imeludocx/backend)');
      }
      throw err;
    });
  }

  // ─── Category Tabs ───
  function updateCategoryBadges() {
    var counts = { all: allDocs.length, release: 0, backend: 0, frontend: 0, technical: 0 };
    allDocs.forEach(function (d) {
      var cat = d.category || 'backend';
      if (counts[cat] !== undefined) counts[cat]++;
    });
    badgeAll.textContent = counts.all;
    badgeRelease.textContent = counts.release;
    badgeBackend.textContent = counts.backend;
    badgeFrontend.textContent = counts.frontend;
    if (badgeTechnical) badgeTechnical.textContent = counts.technical;
  }

  function setActiveCategory(cat) {
    activeCategory = cat;
    var tabs = categoryTabsEl.querySelectorAll('.category-tab');
    tabs.forEach(function (tab) {
      tab.classList.toggle('active', tab.dataset.cat === cat);
    });
    renderDocList();
  }

  categoryTabsEl.addEventListener('click', function (e) {
    var tab = e.target.closest('.category-tab');
    if (tab && tab.dataset.cat) {
      setActiveCategory(tab.dataset.cat);
    }
  });

  // ─── Doc List & Viewer ───
  function getFilteredDocs() {
    if (activeCategory === 'all') return allDocs;
    return allDocs.filter(function (d) { return d.category === activeCategory; });
  }

  function renderDocList() {
    var docs = getFilteredDocs();
    if (docs.length === 0) {
      docListPanel.innerHTML = '';
      var msg = allDocs.length === 0
        ? 'Select a project and generate docs to see them here.'
        : 'No docs in this category yet.';
      docEmptyState.querySelector('div:last-child').textContent = msg;
      docListPanel.appendChild(docEmptyState);
      docEmptyState.classList.remove('hidden');
      docContentPanel.classList.add('hidden');
      return;
    }
    docEmptyState.classList.add('hidden');

    function docDisplayTitle(d) {
      if (d.category === 'release' && d.docPath === 'handover') return 'Project Handover';
      if (d.category === 'technical' && d.docPath === 'enterprise-technical-documentation') return 'Enterprise Technical Documentation';
      if (d.category === 'technical' && d.docPath === 'database-er-diagram') return 'Database ER Diagram';
      return d.docPath;
    }
    var html = '';
    docs.forEach(function (d) {
      var isActive = d.id === selectedDocId ? ' active' : '';
      var cat = d.category || 'backend';
      var catLabel = cat === 'release' ? '📦 Release' : cat === 'frontend' ? '🎨 FE' : cat === 'technical' ? '📘 Technical' : '🔌 BE';
      html += '<div class="doc-item' + isActive + '" data-doc-id="' + d.id + '">' +
        '<div>' +
        '<div class="doc-title">' + escapeHtml(docDisplayTitle(d)) + '</div>' +
        '<div class="doc-source">' + escapeHtml(d.sourceFile) + '</div>' +
        '</div>' +
        '<span class="cat-badge ' + cat + '">' + catLabel + '</span>' +
        '</div>';
    });
    docListPanel.innerHTML = html;

    // Attach click handlers
    docListPanel.querySelectorAll('.doc-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var docId = item.dataset.docId;
        selectedDocId = docId;
        docListPanel.querySelectorAll('.doc-item').forEach(function (el) { el.classList.remove('active'); });
        item.classList.add('active');
        loadDocContent(docId);
      });
    });
  }

  async function loadDocContent(docId) {
    if (!selectedProjectId) return;
    docContentPanel.classList.remove('hidden');
    docContentPanel.textContent = 'Loading…';
    try {
      var r = await doRequest('GET', '/projects/' + selectedProjectId + '/docs/' + docId);
      if (!r.ok) throw new Error(r.data.message || r.statusText);
      var content = r.data.content || '(No content)';
      docContentPanel.innerHTML = renderMarkdownBasic(content);
    } catch (e) {
      docContentPanel.textContent = 'Error loading doc: ' + (e.message || String(e));
    }
  }

  async function loadDocsForProject() {
    if (!selectedProjectId) {
      allDocs = [];
      updateCategoryBadges();
      renderDocList();
      return;
    }
    try {
      var r = await doRequest('GET', '/projects/' + selectedProjectId + '/docs');
      if (!r.ok) throw new Error(r.data.message || r.statusText);
      allDocs = Array.isArray(r.data) ? r.data : [];
    } catch (e) {
      allDocs = [];
      addActivityLog('Failed to load docs: ' + (e.message || String(e)), 'error');
    }
    selectedDocId = null;
    docContentPanel.classList.add('hidden');
    updateCategoryBadges();
    renderDocList();
  }

  /** Very basic markdown → HTML for the doc viewer. */
  function renderMarkdownBasic(md) {
    var lines = md.split('\n');
    var html = '';
    var inCode = false;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.startsWith('```')) {
        if (inCode) {
          html += '</code></pre>';
          inCode = false;
        } else {
          html += '<pre style="background:var(--surface);padding:12px;border-radius:8px;overflow-x:auto;"><code>';
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        html += escapeHtml(line) + '\n';
        continue;
      }
      if (line.startsWith('### ')) {
        html += '<h3>' + escapeHtml(line.slice(4)) + '</h3>';
      } else if (line.startsWith('## ')) {
        html += '<h2>' + escapeHtml(line.slice(3)) + '</h2>';
      } else if (line.startsWith('# ')) {
        html += '<h1>' + escapeHtml(line.slice(2)) + '</h1>';
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        html += '<div style="padding-left:16px;">• ' + escapeHtml(line.slice(2)) + '</div>';
      } else if (line.trim() === '') {
        html += '<br>';
      } else {
        // Inline code
        var processed = escapeHtml(line).replace(/`([^`]+)`/g, '<code>$1</code>');
        html += '<div>' + processed + '</div>';
      }
    }
    if (inCode) html += '</code></pre>';
    return html;
  }

  // ─── Delete project ───
  async function deleteProject(projectId, projectName) {
    var confirmed = await showConfirm(
      'Delete project?',
      'Are you sure you want to delete "' + projectName + '"? This will remove all generated docs for this project from the database.'
    );
    if (!confirmed) return;
    setTaskStatus('Deleting project…', 'busy');
    addActivityLog('Deleting project: ' + projectName);
    try {
      var r = await doRequest('DELETE', '/projects/' + projectId);
      if (!r.ok) throw new Error((r.data && r.data.message) || r.statusText || String(r.status));
      setTaskStatus('Project deleted', 'done');
      addActivityLog('Deleted project: ' + projectName, 'success');
      if (selectedProjectId === projectId) {
        selectedProjectId = null;
        selectedNameEl.textContent = '';
        generateBtn.disabled = true;
        allDocs = [];
        updateCategoryBadges();
        renderDocList();
      }
      loadProjects();
    } catch (e) {
      setTaskStatus('Delete failed', 'fail');
      addActivityLog('Delete failed: ' + (e.message || String(e)), 'error');
      showListStatus('Delete failed: ' + (e.message || String(e)), 'error');
    }
  }

  // ─── Load projects ───
  async function loadProjects() {
    setTaskStatus('Loading projects…', 'busy');
    addActivityLog('Loading project list…');
    showListStatus('Loading projects…', 'info');
    try {
      var res = await doRequest('GET', '/projects');
      if (!res.ok) throw new Error(res.data.message || res.statusText || res.status + '');
      var list = Array.isArray(res.data) ? res.data : [];
      projectListEl.innerHTML = '';
      list.forEach(function (p) {
        const li = document.createElement('li');
        li.dataset.id = p.id;
        if (p.id === selectedProjectId) li.classList.add('selected');

        var infoDiv = document.createElement('div');
        infoDiv.className = 'project-info';
        infoDiv.innerHTML = '<span class="name">' + escapeHtml(p.name) + '</span><div class="path">' + escapeHtml(p.path) + '</div>';
        infoDiv.onclick = function () {
          selectedProjectId = p.id;
          document.querySelectorAll('#projectList li.selected').forEach(function (el) { el.classList.remove('selected'); });
          li.classList.add('selected');
          selectedNameEl.textContent = 'Selected: ' + p.name;
          generateBtn.disabled = false;
          setTaskStatus('Selected: ' + p.name, '');
          addActivityLog('Selected project: ' + p.name);
          docsStatusSummaryEl.textContent = 'Click Check status to see missing/outdated docs.';
          docsStatusDetailEl.classList.add('hidden');
          loadDocsForProject();
        };
        li.appendChild(infoDiv);

        var actionsDiv = document.createElement('div');
        actionsDiv.className = 'project-actions';
        var deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn-danger';
        deleteBtn.textContent = 'Delete';
        deleteBtn.onclick = function (e) {
          e.stopPropagation();
          deleteProject(p.id, p.name);
        };
        actionsDiv.appendChild(deleteBtn);
        li.appendChild(actionsDiv);

        projectListEl.appendChild(li);
      });
      setTaskStatus('Idle', 'done');
      addActivityLog('Loaded ' + list.length + ' project(s).', list.length ? 'success' : 'info');
      showListStatus(list.length ? '' : 'No projects yet. Add one above.', list.length ? '' : 'info');
      if (!list.length) listStatusEl.classList.add('hidden');
    } catch (e) {
      setTaskStatus('Failed to load projects', 'fail');
      addActivityLog('Error: ' + (e.message || String(e)), 'error');
      showListStatus('Backend unreachable: ' + (e.message || String(e)), 'error');
    }
  }

  // ─── Browse folder ───
  browseFolderBtn.addEventListener('click', async function () {
    if (!window.imeluDocx || !window.imeluDocx.selectProjectFolder) return;
    setTaskStatus('Opening folder picker…', 'busy');
    addActivityLog('Opening folder dialog…');
    try {
      const folderPath = await window.imeluDocx.selectProjectFolder();
      if (folderPath) {
        projectPathEl.value = folderPath;
        setTaskStatus('Folder selected', 'done');
        addActivityLog('Selected folder: ' + folderPath, 'success');
      } else {
        setTaskStatus('Idle', '');
        addActivityLog('Folder selection cancelled.');
      }
    } catch (e) {
      setTaskStatus('Folder dialog failed', 'fail');
      addActivityLog('Error: ' + (e.message || String(e)), 'error');
      showListStatus('Could not open folder dialog: ' + e.message, 'error');
    }
  });

  // ─── Generate for folder ───
  generateForFolderBtn.addEventListener('click', async function () {
    var pathVal = projectPathEl.value.trim();
    if (!pathVal) {
      setTaskStatus('Select a folder first (use Browse)', 'fail');
      addActivityLog('Generate skipped: no folder path.', 'error');
      showListStatus('Select a folder with Browse or type the path, then click Generate docs for this folder.', 'error');
      return;
    }
    var nameVal = projectNameEl.value.trim();
    setTaskStatus('Finding modules & generating docs for this folder…', 'busy');
    addActivityLog('Generating docs for folder: ' + pathVal);
    showListStatus('Generating… Auto-finding controllers, services, modules, Prisma.', 'info');
    generateForFolderBtn.disabled = true;
    try {
      var force = document.getElementById('forceRegenerate') && document.getElementById('forceRegenerate').checked;
      var body = { path: pathVal, name: nameVal || undefined, force: force };
      if (activeCategory && activeCategory !== 'all') body.category = activeCategory;
      var r = await doRequest('POST', '/docs/generate-by-path', body);
      var data = r.data || {};
      if (!r.ok) throw new Error((data.message || data.error) || r.statusText || r.status + '');
      var summary = (data.created || 0) + ' created, ' + (data.updated || 0) + ' updated, ' + (data.skipped || 0) + ' skipped';
      if (data.byCategory) {
        var catParts = [];
        for (var cat in data.byCategory) {
          var c = data.byCategory[cat];
          catParts.push(cat + ': ' + ((c.created || 0) + (c.updated || 0)) + ' docs');
        }
        if (catParts.length) summary += ' (' + catParts.join(', ') + ')';
      }
      setTaskStatus('Docs generated: ' + summary, 'done');
      addActivityLog('Docs generated: ' + summary, 'success');
      showListStatus('Done: ' + summary, 'success');
      loadProjects();
    } catch (e) {
      setTaskStatus('Doc generation failed', 'fail');
      addActivityLog('Error: ' + (e.message || String(e)), 'error');
      showListStatus('Failed: ' + (e.message || String(e)), 'error');
    }
    generateForFolderBtn.disabled = false;
  });

  // ─── Check docs status ───
  checkDocsStatusBtn.addEventListener('click', async function () {
    if (!selectedProjectId) {
      docsStatusSummaryEl.textContent = 'Select a project first.';
      docsStatusDetailEl.classList.add('hidden');
      return;
    }
    checkDocsStatusBtn.disabled = true;
    docsStatusSummaryEl.textContent = 'Checking…';
    docsStatusDetailEl.classList.add('hidden');
    try {
      var statusUrl = '/projects/' + selectedProjectId + '/docs/status';
      if (activeCategory && activeCategory !== 'all') statusUrl += '?category=' + encodeURIComponent(activeCategory);
      var r = await doRequest('GET', statusUrl);
      var d = r.data || {};
      if (!r.ok) throw new Error(d.message || r.statusText || r.status + '');
      var total = d.total || 0;
      var missing = (d.missing || []).length;
      var outdated = (d.outdated || []).length;
      var upToDate = (d.upToDate || []).length;
      var statusText = total + ' total • ' + missing + ' missing • ' + outdated + ' outdated • ' + upToDate + ' up to date';

      // Append per-category breakdown
      if (d.byCategory) {
        var catParts = [];
        for (var cat in d.byCategory) {
          var bc = d.byCategory[cat];
          catParts.push(cat + ': ' + bc.total + ' files');
        }
        if (catParts.length) statusText += '  ·  ' + catParts.join(' / ');
      }

      docsStatusSummaryEl.textContent = statusText;
      if (missing > 0 || outdated > 0) {
        var parts = [];
        if (missing > 0) parts.push('Missing: ' + (d.missing || []).slice(0, 15).join(', ') + (missing > 15 ? '…' : ''));
        if (outdated > 0) parts.push('Outdated: ' + (d.outdated || []).slice(0, 15).join(', ') + (outdated > 15 ? '…' : ''));
        docsStatusDetailEl.innerHTML = escapeHtml(parts.join('\n')).replace(/\n/g, '<br>');
        docsStatusDetailEl.classList.remove('hidden');
      }
      addActivityLog('Doc status: ' + missing + ' missing, ' + outdated + ' outdated', (missing || outdated) ? 'info' : 'success');
    } catch (e) {
      docsStatusSummaryEl.textContent = 'Error: ' + (e.message || String(e));
      addActivityLog('Status check failed: ' + (e.message || String(e)), 'error');
    }
    checkDocsStatusBtn.disabled = false;
  });

  // ─── Add project ───
  addProjectBtn.addEventListener('click', async function () {
    const name = projectNameEl.value.trim();
    const pathVal = projectPathEl.value.trim();
    if (!pathVal) {
      setTaskStatus('Enter or select a folder path first', 'fail');
      addActivityLog('Add skipped: no path.', 'error');
      return;
    }
    const projectName = name || pathVal.replace(/\/$/, '').split('/').pop() || 'Project';
    setTaskStatus('Adding project to list…', 'busy');
    addActivityLog('Adding project: ' + projectName);
    addProjectBtn.disabled = true;
    try {
      var r = await doRequest('POST', '/projects', { name: projectName, path: pathVal });
      if (!r.ok) throw new Error((r.data && r.data.message) || r.statusText || String(r.status));
      setTaskStatus('Project added to list', 'done');
      addActivityLog('Project "' + projectName + '" added.', 'success');
      projectNameEl.value = '';
      projectPathEl.value = '';
      loadProjects();
    } catch (e) {
      setTaskStatus('Add project failed', 'fail');
      addActivityLog('Add failed: ' + (e.message || String(e)), 'error');
      showListStatus('Add failed: ' + (e.message || String(e)), 'error');
    }
    addProjectBtn.disabled = false;
  });

  // ─── Generate for selected project ───
  generateBtn.addEventListener('click', async function () {
    generateResultEl.classList.add('hidden');
    if (!selectedProjectId) {
      setTaskStatus('Select a project first', 'fail');
      addActivityLog('Generate skipped: no project selected.', 'error');
      showGenerateStatus('Please select a project from the list above first (click a project row).', 'error');
      return;
    }
    var btnLabel = generateBtn.textContent;
    generateBtn.disabled = true;
    generateBtn.textContent = 'Generating…';
    setTaskStatus('Generating docs (Ollama)… This may take a while.', 'busy');
    addActivityLog('Starting doc generation for selected project…');
    showGenerateStatus('Generating docs… This may take a while if Ollama is generating many files.', 'info');
    try {
      var force = document.getElementById('forceRegenerate') && document.getElementById('forceRegenerate').checked;
      var params = [];
      if (force) params.push('force=true');
      if (activeCategory && activeCategory !== 'all') params.push('category=' + encodeURIComponent(activeCategory));
      var url = '/projects/' + selectedProjectId + '/docs/generate' + (params.length ? '?' + params.join('&') : '');
      var r = await doRequest('POST', url);
      var data = r.data || {};
      if (!r.ok) {
        throw new Error(data.message || data.error || r.statusText || r.status + '');
      }
      var summary = (data.created || 0) + ' created, ' + (data.updated || 0) + ' updated, ' + (data.skipped || 0) + ' skipped';
      if (data.byCategory) {
        var catParts = [];
        for (var cat in data.byCategory) {
          var c = data.byCategory[cat];
          catParts.push(cat + ': ' + ((c.created || 0) + (c.updated || 0)) + ' docs');
        }
        if (catParts.length) summary += ' (' + catParts.join(', ') + ')';
      }
      setTaskStatus('Docs generated: ' + summary, 'done');
      addActivityLog('Docs generated: ' + summary + (data.errors && data.errors.length ? ' (' + data.errors.length + ' errors)' : ''), 'success');
      showGenerateStatus('Done: ' + summary + (data.errors && data.errors.length ? ' Some errors: ' + data.errors.length : ''), 'success');
      if (data.errors && data.errors.length) {
        generateResultEl.innerHTML = '<pre>' + escapeHtml(JSON.stringify(data.errors, null, 2)) + '</pre>';
        generateResultEl.classList.remove('hidden');
      }
      loadDocsForProject();
      if (selectedProjectId && checkDocsStatusBtn) checkDocsStatusBtn.click();
    } catch (e) {
      setTaskStatus('Doc generation failed', 'fail');
      addActivityLog('Error: ' + (e.message || String(e)), 'error');
      showGenerateStatus('Error: ' + (e.message || String(e)), 'error');
    } finally {
      generateBtn.disabled = false;
      generateBtn.textContent = btnLabel;
    }
  });

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  // ─── Startup ───
  async function init() {
    var connected = await checkBackendHealth();
    if (connected) {
      addActivityLog('Backend connected.', 'success');
      loadProjects();
    } else {
      addActivityLog('Backend is offline – start it with: cd backend && npm run start:dev', 'error');
      showListStatus('Backend is not running. Start it first.', 'error');
      setTaskStatus('Backend offline', 'fail');
    }
    setInterval(checkBackendHealth, 30000);
  }

  init();
})();
