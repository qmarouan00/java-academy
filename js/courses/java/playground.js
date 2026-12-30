/* ==========================================================================
   Java Academy — Studio Java : explorateur de projet (dossiers/fichiers),
   onglets, éditeur Monaco/fallback, ouverture de dossier local et console.
   ========================================================================== */
(function (JA) {
  'use strict';

  const esc = JA.escapeHtml;

  const IGNORED_DIRS = new Set(['.git', 'node_modules', 'target', 'build', 'out', 'bin', '.idea', '.vscode', '.gradle']);
  const ALLOWED_EXT = /\.(java|txt|json|xml|md|properties|csv|sql|yaml|yml|ini|conf)$/i;

  /* -------------------------- Utilitaires Java ----------------------------- */
  function extractJavaInfo(filePath, content) {
    const src = String(content || '');
    const pkgMatch = src.match(/^\s*package\s+([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*;/m);
    const pkg = pkgMatch ? pkgMatch[1] : '';
    const hasMain = /\bpublic\s+static\s+void\s+main\s*\(/.test(src) || /\bstatic\s+public\s+void\s+main\s*\(/.test(src);
    const base = JA.baseName(filePath).replace(/\.java$/i, '');
    const pubMatch = src.match(/\bpublic\s+(?:(?:abstract|final|sealed|non-sealed)\s+)*(?:class|record|enum)\s+([A-Za-z_$][\w$]*)\b/);
    const className = pubMatch ? pubMatch[1] : base;
    const fqcn = pkg ? (pkg + '.' + className) : className;
    return { path: filePath, pkg: pkg, className: className, fqcn: fqcn, hasMain: hasMain };
  }

  function listMainClasses() {
    const st = JA.state;
    const list = [];
    st.filesOrder.forEach(function (filePath) {
      if (!filePath.endsWith('.java')) return;
      const info = extractJavaInfo(filePath, st.codeByFile[filePath]);
      if (info.hasMain) list.push(info);
    });
    return list;
  }
  JA.listMainClasses = listMainClasses;

  function packageForFolder(folderPath) {
    if (!folderPath) return '';
    let rel = folderPath;
    if (rel === 'src') return '';
    if (rel.startsWith('src/')) rel = rel.slice(4);
    const segs = rel.split('/').filter(Boolean);
    if (!segs.length) return '';
    const valid = segs.every(function (s) { return /^[A-Za-z_$][\w$]*$/.test(s); });
    return valid ? segs.join('.') : '';
  }

  function scaffoldFileContent(filePath) {
    if (!filePath.endsWith('.java')) return '';
    const dir = JA.dirName(filePath);
    const pkg = packageForFolder(dir);
    const rawBase = JA.baseName(filePath).replace(/\.java$/i, '');
    const className = /^[A-Za-z_$][\w$]*$/.test(rawBase) ? rawBase : 'NouvelleClasse';
    const isEntry = className === 'Main' || className === 'App';
    let out = '';
    if (pkg) out += 'package ' + pkg + ';\n\n';
    out += 'public class ' + className + ' {\n';
    if (isEntry) {
      out += '    public static void main(String[] args) {\n';
      out += '        System.out.println("Bonjour depuis ' + className + '");\n';
      out += '    }\n';
    } else {
      out += '    public ' + className + '() {\n';
      out += '    }\n';
    }
    out += '}\n';
    return out;
  }

  function ensureFolderRecorded(folderPath) {
    const clean = JA.cleanPath(folderPath);
    if (!clean) return;
    const parts = clean.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const sub = parts.slice(0, i).join('/');
      if (JA.state.folders.indexOf(sub) === -1) JA.state.folders.push(sub);
      JA.state.expandedFolders[sub] = true;
    }
    JA.state.folders.sort();
  }

  function isFileModified(filePath) {
    const st = JA.state;
    const base = st.baseline && st.baseline.files ? st.baseline.files[filePath] : undefined;
    if (base === undefined) return true;
    return (st.codeByFile[filePath] || '') !== base;
  }

  /* -------------------------- Explorateur de projet ------------------------ */
  function buildTreeModel() {
    const root = { name: '', path: '', folders: new Map(), files: [] };

    function ensureNode(folderPath) {
      if (!folderPath) return root;
      const parts = folderPath.split('/');
      let cur = root;
      let acc = '';
      for (let i = 0; i < parts.length; i++) {
        acc = acc ? (acc + '/' + parts[i]) : parts[i];
        if (!cur.folders.has(parts[i])) {
          cur.folders.set(parts[i], { name: parts[i], path: acc, folders: new Map(), files: [] });
        }
        cur = cur.folders.get(parts[i]);
      }
      return cur;
    }

    JA.state.folders.forEach(function (f) { ensureNode(f); });
    JA.state.filesOrder.forEach(function (filePath) {
      const dir = JA.dirName(filePath);
      const node = ensureNode(dir);
      node.files.push(filePath);
    });

    return root;
  }

  function renderTreeNodes(node, depth, mainSet) {
    let html = '';
    const st = JA.state;
    const folderList = Array.from(node.folders.values()).sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
    const fileList = node.files.slice().sort(function (a, b) {
      return JA.baseName(a).localeCompare(JA.baseName(b));
    });

    folderList.forEach(function (folder) {
      const open = st.expandedFolders[folder.path] !== false;
      const selected = st.selectedFolder === folder.path;
      const renaming = JA.runtime.inlineRename && JA.runtime.inlineRename.kind === 'folder' && JA.runtime.inlineRename.target === folder.path;
      html += '<div class="tree-branch">';
      html += '<div class="tree-row tree-folder' + (selected ? ' is-selected' : '') + (renaming ? ' is-renaming' : '') + '" role="treeitem" aria-expanded="' + open + '" data-folder-path="' + esc(folder.path) + '">';
      html += '<span class="tree-caret">' + JA.icon(open ? 'chevronDown' : 'chevronRight', 12) + '</span>';
      html += '<span class="tree-icon">' + JA.icon(open ? 'folderOpen' : 'folder', 14) + '</span>';
      if (renaming) {
        html += '<input class="tree-rename-input" type="text" autocomplete="off" spellcheck="false" value="' + esc(folder.name) + '" aria-label="Renommer le dossier ' + esc(folder.name) + '" data-rename-kind="folder" data-rename-target="' + esc(folder.path) + '">';
      } else {
        html += '<span class="tree-name" title="' + esc(folder.path) + '">' + esc(folder.name) + '</span>';
        html += '<span class="tree-row-actions">';
        html += '<button type="button" class="tree-act" data-action="new-file" data-target="' + esc(folder.path) + '" title="Nouveau fichier ici" aria-label="Nouveau fichier dans ' + esc(folder.name) + '">' + JA.icon('filePlus', 13) + '</button>';
        html += '<button type="button" class="tree-act" data-action="new-folder" data-target="' + esc(folder.path) + '" title="Nouveau sous-dossier" aria-label="Nouveau sous-dossier dans ' + esc(folder.name) + '">' + JA.icon('folderPlus', 13) + '</button>';
        html += '<button type="button" class="tree-act" data-action="rename-folder" data-target="' + esc(folder.path) + '" title="Renommer le dossier" aria-label="Renommer ' + esc(folder.name) + '">' + JA.icon('pencil', 13) + '</button>';
        html += '<button type="button" class="tree-act danger" data-action="delete-folder" data-target="' + esc(folder.path) + '" title="Supprimer le dossier" aria-label="Supprimer ' + esc(folder.name) + '">' + JA.icon('trash', 13) + '</button>';
        html += '</span>';
      }
      html += '</div>';

      if (open) {
        const inner = renderTreeNodes(folder, depth + 1, mainSet);
        if (inner) {
          html += '<div class="tree-children" role="group">' + inner + '</div>';
        }
      }
      html += '</div>';
    });

    fileList.forEach(function (filePath) {
      const name = JA.baseName(filePath);
      const active = st.activeTab === filePath;
      const isJava = filePath.endsWith('.java');
      const hasMain = mainSet.has(filePath);
      const modified = isFileModified(filePath);
      const renaming = JA.runtime.inlineRename && JA.runtime.inlineRename.kind === 'file' && JA.runtime.inlineRename.target === filePath;
      html += '<div class="tree-row tree-file' + (active ? ' is-active' : '') + (renaming ? ' is-renaming' : '') + '" role="treeitem" aria-selected="' + active + '" data-file-path="' + esc(filePath) + '">';
      html += '<span class="tree-caret is-empty" aria-hidden="true"></span>';
      html += '<span class="tree-icon">' + JA.icon(isJava ? 'fileCode' : 'fileText', 14) + '</span>';
      if (renaming) {
        html += '<input class="tree-rename-input" type="text" autocomplete="off" spellcheck="false" value="' + esc(name) + '" aria-label="Renommer ' + esc(name) + '" data-rename-kind="file" data-rename-target="' + esc(filePath) + '">';
      } else {
        html += '<span class="tree-name" title="' + esc(filePath) + '">' + esc(name) + '</span>';
        if (hasMain) html += '<span class="tree-badge" title="Contient la méthode main">main</span>';
        if (modified) html += '<span class="tree-dirty" title="Modifié"></span>';
        html += '<span class="tree-row-actions">';
        html += '<button type="button" class="tree-act" data-action="rename-file" data-target="' + esc(filePath) + '" title="Renommer" aria-label="Renommer ' + esc(name) + '">' + JA.icon('pencil', 13) + '</button>';
        html += '<button type="button" class="tree-act danger" data-action="delete-file" data-target="' + esc(filePath) + '" title="Supprimer" aria-label="Supprimer ' + esc(name) + '">' + JA.icon('trash', 13) + '</button>';
        html += '</span>';
      }
      html += '</div>';
    });

    return html;
  }

  JA.renderFileTree = function () {
    const el = JA.$('#file-tree');
    if (!el) return;
    const nameEl = JA.$('#project-name');
    if (nameEl) {
      nameEl.textContent = JA.state.projectName || 'Projet';
      nameEl.title = JA.state.projectName || 'Projet';
    }
    const countEl = JA.$('#pg-file-count');
    if (countEl) {
      const n = JA.state.filesOrder.length;
      countEl.textContent = n + ' fichier' + (n > 1 ? 's' : '');
    }

    const mains = listMainClasses();
    const mainSet = new Set(mains.map(function (m) { return m.path; }));
    const tree = buildTreeModel();

    let html = renderTreeNodes(tree, 0, mainSet);
    if (!html) {
      html = '<div class="tree-empty">Projet vide. Créez un fichier ou un dossier.</div>';
    }
    el.innerHTML = html;
    mountRenameInput(el);
    updateMainClassSelector(mains);
  };

  function mountRenameInput(container) {
    const input = container.querySelector('.tree-rename-input');
    const edit = JA.runtime.inlineRename;
    if (!input || !edit) return;

    input.addEventListener('click', function (event) { event.stopPropagation(); });
    input.addEventListener('pointerdown', function (event) { event.stopPropagation(); });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        if (!commitInlineRename(input)) {
          input.focus();
          input.select();
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cancelInlineRename();
      }
    });
    input.addEventListener('blur', function () {
      if (!JA.runtime.inlineRename) return;
      if (!commitInlineRename(input)) cancelInlineRename();
    });

    input.focus();
    if (edit.kind === 'file') {
      const dot = input.value.lastIndexOf('.');
      if (dot > 0) input.setSelectionRange(0, dot);
      else input.select();
    } else {
      input.select();
    }
    if (input.scrollIntoView) input.scrollIntoView({ block: 'nearest' });
  }

  function beginInlineRename(kind, target) {
    closeInlineForm();
    JA.runtime.inlineRename = { kind: kind, target: target };
    JA.renderFileTree();
  }

  function cancelInlineRename() {
    if (!JA.runtime.inlineRename) return;
    JA.runtime.inlineRename = null;
    JA.renderFileTree();
  }

  function commitInlineRename(input) {
    const edit = JA.runtime.inlineRename;
    if (!edit) return true;
    const raw = String(input.value || '').trim();
    if (!raw) {
      JA.runtime.inlineRename = null;
      JA.renderFileTree();
      return true;
    }
    const st = JA.state;
    if (edit.kind === 'file') {
      const oldPath = edit.target;
      const dir = JA.dirName(oldPath);
      const nextRaw = raw.indexOf('/') !== -1 ? raw : (dir ? (dir + '/' + raw) : raw);
      const clean = JA.cleanPath(nextRaw);
      if (!clean) {
        JA.toast('Nom de fichier invalide.');
        return false;
      }
      if (clean === oldPath) {
        JA.runtime.inlineRename = null;
        JA.renderFileTree();
        return true;
      }
      if (st.filesOrder.indexOf(clean) !== -1) {
        JA.toast('Un fichier porte déjà ce nom.');
        return false;
      }
      JA.runtime.inlineRename = null;
      renameProjectFile(oldPath, clean);
      return true;
    }
    if (edit.kind === 'folder') {
      const oldDir = edit.target;
      const parent = JA.dirName(oldDir);
      const nextRaw = raw.indexOf('/') !== -1 ? raw : (parent ? (parent + '/' + raw) : raw);
      const clean = JA.cleanPath(nextRaw);
      if (!clean) {
        JA.toast('Nom de dossier invalide.');
        return false;
      }
      if (clean === oldDir) {
        JA.runtime.inlineRename = null;
        JA.renderFileTree();
        return true;
      }
      if (clean.startsWith(oldDir + '/')) {
        JA.toast('Impossible de déplacer un dossier dans lui-même.');
        return false;
      }
      JA.runtime.inlineRename = null;
      renameProjectFolder(oldDir, clean);
      return true;
    }
    JA.runtime.inlineRename = null;
    JA.renderFileTree();
    return true;
  }

  function updateMainClassSelector(mains) {
    const sel = JA.$('#main-class-select');
    if (!sel) return;
    if (mains.length <= 1) {
      sel.hidden = true;
      JA.state.mainClass = mains[0] ? mains[0].fqcn : '';
      return;
    }
    sel.hidden = false;
    const fqcns = mains.map(function (m) { return m.fqcn; });
    if (fqcns.indexOf(JA.state.mainClass) === -1) {
      const pref = mains.find(function (m) { return /(^|\/)(Main|App)\.java$/.test(m.path); }) || mains[0];
      JA.state.mainClass = pref.fqcn;
    }
    sel.innerHTML = mains.map(function (m) {
      const selected = m.fqcn === JA.state.mainClass ? ' selected' : '';
      return '<option value="' + esc(m.fqcn) + '"' + selected + '>' + esc(m.fqcn) + '</option>';
    }).join('');
  }

  /* ----------------------- Formulaire inline du tree ----------------------- */
  function openInlineForm(mode, target, initialValue, placeholder) {
    const form = JA.$('#tree-inline-form');
    const prefix = JA.$('#tree-inline-prefix');
    const input = JA.$('#tree-inline-input');
    if (!form || !input) return;

    // Ouvre l'explorateur si fermé
    if (!JA.state.explorerOpen) toggleExplorer(true);
    if (JA.runtime.inlineRename) {
      JA.runtime.inlineRename = null;
      JA.renderFileTree();
    }

    JA.runtime.inlineFormMode = { mode: mode, target: target || '' };
    if (prefix) {
      if (mode === 'new-file' || mode === 'new-folder') {
        prefix.textContent = target ? (target + '/') : '';
        prefix.hidden = !target;
      } else {
        prefix.textContent = '';
        prefix.hidden = true;
      }
    }
    input.placeholder = placeholder || 'Nom…';
    input.value = initialValue || '';
    form.hidden = false;
    input.focus();
    const dot = input.value.lastIndexOf('.');
    if (dot > 0 && mode === 'rename-file') {
      input.setSelectionRange(0, dot);
    } else {
      input.select();
    }
  }

  function closeInlineForm() {
    const form = JA.$('#tree-inline-form');
    const input = JA.$('#tree-inline-input');
    if (form) form.hidden = true;
    if (input) input.value = '';
    JA.runtime.inlineFormMode = null;
  }

  function handleInlineSubmit(event) {
    event.preventDefault();
    const info = JA.runtime.inlineFormMode;
    const input = JA.$('#tree-inline-input');
    if (!info || !input) return;
    const raw = input.value.trim();
    if (!raw) {
      closeInlineForm();
      return;
    }

    if (info.mode === 'new-file') {
      const fromRoot = raw.startsWith('/');
      const trimmed = raw.replace(/^\/+/, '');
      let rel = (!fromRoot && info.target) ? (info.target + '/' + trimmed) : trimmed;
      if (JA.baseName(rel).indexOf('.') === -1) rel += '.java';
      const clean = JA.cleanPath(rel);
      if (!clean) {
        JA.toast('Nom de fichier invalide (utilisez lettres, chiffres, _, - et /).');
        return;
      }
      if (JA.state.filesOrder.indexOf(clean) !== -1) {
        JA.toast('Ce fichier existe déjà : ' + clean);
        JA.openFile(clean);
        closeInlineForm();
        return;
      }
      createProjectFile(clean, scaffoldFileContent(clean));
      closeInlineForm();
      return;
    }

    if (info.mode === 'new-folder') {
      const fromRoot = raw.startsWith('/');
      const trimmed = raw.replace(/^\/+/, '');
      const rel = (!fromRoot && info.target) ? (info.target + '/' + trimmed) : trimmed;
      const clean = JA.cleanPath(rel);
      if (!clean) {
        JA.toast('Nom de dossier invalide (lettres, chiffres, _, -).');
        return;
      }
      ensureFolderRecorded(clean);
      JA.state.selectedFolder = clean;
      JA.renderFileTree();
      JA.saveState();
      JA.toast('Dossier créé : ' + clean);
      closeInlineForm();
      return;
    }

    if (info.mode === 'rename-file') {
      const oldPath = info.target;
      const dir = JA.dirName(oldPath);
      const nextRaw = raw.indexOf('/') !== -1 ? raw : (dir ? (dir + '/' + raw) : raw);
      const clean = JA.cleanPath(nextRaw);
      if (!clean) {
        JA.toast('Nom de fichier invalide.');
        return;
      }
      if (clean === oldPath) {
        closeInlineForm();
        return;
      }
      if (JA.state.filesOrder.indexOf(clean) !== -1) {
        JA.toast('Un fichier porte déjà ce nom.');
        return;
      }
      renameProjectFile(oldPath, clean);
      closeInlineForm();
      return;
    }

    if (info.mode === 'rename-folder') {
      const oldDir = info.target;
      const parent = JA.dirName(oldDir);
      const nextRaw = raw.indexOf('/') !== -1 ? raw : (parent ? (parent + '/' + raw) : raw);
      const clean = JA.cleanPath(nextRaw);
      if (!clean) {
        JA.toast('Nom de dossier invalide.');
        return;
      }
      if (clean === oldDir) {
        closeInlineForm();
        return;
      }
      if (clean.startsWith(oldDir + '/')) {
        JA.toast('Impossible de déplacer un dossier dans lui-même.');
        return;
      }
      renameProjectFolder(oldDir, clean);
      closeInlineForm();
    }
  }

  /* ---------------------- Opérations CRUD sur le projet -------------------- */
  function createProjectFile(filePath, content) {
    JA.syncEditorToState();
    const dir = JA.dirName(filePath);
    if (dir) ensureFolderRecorded(dir);
    JA.state.filesOrder.push(filePath);
    JA.state.codeByFile[filePath] = content != null ? content : '';
    if (JA.state.openTabs.indexOf(filePath) === -1) JA.state.openTabs.push(filePath);
    JA.state.activeTab = filePath;
    if (dir) JA.state.selectedFolder = dir;
    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
    if (JA.runtime.editor) JA.runtime.editor.focus();
    JA.toast('Fichier créé : ' + filePath);
  }
  JA.createProjectFile = createProjectFile;

  function renameProjectFile(oldPath, newPath) {
    JA.syncEditorToState();
    const st = JA.state;
    const newDir = JA.dirName(newPath);
    if (newDir) ensureFolderRecorded(newDir);

    st.codeByFile[newPath] = st.codeByFile[oldPath];
    delete st.codeByFile[oldPath];
    st.filesOrder = st.filesOrder.map(function (p) { return p === oldPath ? newPath : p; });
    st.openTabs = st.openTabs.map(function (p) { return p === oldPath ? newPath : p; });
    if (st.activeTab === oldPath) st.activeTab = newPath;
    if (JA.runtime.editorPos[oldPath]) {
      JA.runtime.editorPos[newPath] = JA.runtime.editorPos[oldPath];
      delete JA.runtime.editorPos[oldPath];
    }

    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
    JA.toast('Renommé en ' + newPath);
  }

  function deleteProjectFile(filePath) {
    const st = JA.state;
    if (st.filesOrder.indexOf(filePath) === -1) return;
    if (st.filesOrder.length <= 1) {
      JA.toast('Le projet doit conserver au moins un fichier.');
      return;
    }
    if (!window.confirm('Supprimer le fichier « ' + filePath + ' » ?')) return;
    JA.syncEditorToState();
    st.filesOrder = st.filesOrder.filter(function (p) { return p !== filePath; });
    st.openTabs = st.openTabs.filter(function (p) { return p !== filePath; });
    delete st.codeByFile[filePath];
    delete JA.runtime.editorPos[filePath];
    if (st.activeTab === filePath) {
      st.activeTab = st.openTabs[0] || st.filesOrder[0];
      if (st.openTabs.indexOf(st.activeTab) === -1 && st.activeTab) st.openTabs.push(st.activeTab);
    }
    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
    JA.toast('Fichier supprimé : ' + JA.baseName(filePath));
  }

  function renameProjectFolder(oldDir, newDir) {
    JA.syncEditorToState();
    const st = JA.state;
    const prefix = oldDir + '/';

    function mapPath(p) {
      if (p === oldDir) return newDir;
      if (p.startsWith(prefix)) return newDir + p.slice(oldDir.length);
      return p;
    }

    const nextCode = {};
    st.filesOrder = st.filesOrder.map(function (p) {
      const mapped = mapPath(p);
      nextCode[mapped] = st.codeByFile[p];
      return mapped;
    });
    st.codeByFile = nextCode;
    st.openTabs = st.openTabs.map(mapPath);
    st.activeTab = mapPath(st.activeTab);

    const nextFolders = new Set();
    st.folders.forEach(function (f) {
      const mapped = mapPath(f);
      nextFolders.add(mapped);
      JA.collectParentFolders([mapped]).forEach(function (p) { nextFolders.add(p); });
    });
    st.folders = Array.from(nextFolders).sort();
    st.expandedFolders[newDir] = true;
    if (st.selectedFolder === oldDir || st.selectedFolder.startsWith(prefix)) {
      st.selectedFolder = mapPath(st.selectedFolder);
    }

    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
    JA.toast('Dossier renommé en ' + newDir);
  }

  function deleteProjectFolder(dirPath) {
    const st = JA.state;
    const prefix = dirPath + '/';
    const affected = st.filesOrder.filter(function (p) { return p.startsWith(prefix); });
    if (affected.length >= st.filesOrder.length && affected.length > 0) {
      JA.toast('Impossible de supprimer tous les fichiers du projet.');
      return;
    }
    const msg = affected.length
      ? 'Supprimer le dossier « ' + dirPath + ' » et ses ' + affected.length + ' fichier(s) ?'
      : 'Supprimer le dossier vide « ' + dirPath + ' » ?';
    if (!window.confirm(msg)) return;

    JA.syncEditorToState();
    affected.forEach(function (p) {
      delete st.codeByFile[p];
      delete JA.runtime.editorPos[p];
    });
    st.filesOrder = st.filesOrder.filter(function (p) { return !p.startsWith(prefix); });
    st.openTabs = st.openTabs.filter(function (p) { return !p.startsWith(prefix); });
    st.folders = st.folders.filter(function (f) { return f !== dirPath && !f.startsWith(prefix); });
    if (st.selectedFolder === dirPath || st.selectedFolder.startsWith(prefix)) {
      st.selectedFolder = JA.dirName(dirPath);
    }
    if (!st.activeTab || st.filesOrder.indexOf(st.activeTab) === -1) {
      st.activeTab = st.openTabs[0] || st.filesOrder[0];
      if (st.activeTab && st.openTabs.indexOf(st.activeTab) === -1) st.openTabs.push(st.activeTab);
    }

    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
    JA.toast('Dossier supprimé : ' + dirPath);
  }

  /* ----------------------- Ouverture dossier local / Export ---------------- */
  function loadProjectSnapshot(spec) {
    JA.syncEditorToState();
    const st = JA.state;
    const order = spec.order && spec.order.length ? spec.order.slice() : Object.keys(spec.files || {});
    if (!order.length) {
      JA.toast('Aucun fichier exploitable trouvé.');
      return;
    }
    const files = {};
    order.forEach(function (p) { files[p] = String(spec.files[p] != null ? spec.files[p] : ''); });

    const folderSet = new Set(JA.collectParentFolders(order));
    (spec.folders || []).forEach(function (f) {
      const clean = JA.cleanPath(f);
      if (clean) {
        folderSet.add(clean);
        JA.collectParentFolders([clean]).forEach(function (p) { folderSet.add(p); });
      }
    });

    st.projectName = spec.projectName || 'projet-java';
    st.filesOrder = order;
    st.codeByFile = files;
    st.folders = Array.from(folderSet).sort();
    st.expandedFolders = {};
    st.folders.forEach(function (f) { st.expandedFolders[f] = true; });
    st.selectedFolder = folderSet.has('src') ? 'src' : (st.folders[0] || '');

    const preferredEntry = order.find(function (p) { return /(^|\/)(Main|App)\.java$/.test(p); })
      || order.find(function (p) { return p.endsWith('.java'); })
      || order[0];
    st.openTabs = [preferredEntry].concat(order.filter(function (p) { return p !== preferredEntry; }).slice(0, 4));
    st.activeTab = preferredEntry;
    st.mainClass = '';
    st.stdin = spec.stdin != null ? String(spec.stdin) : '';
    st.baseline = {
      exampleId: spec.exampleId || null,
      projectName: st.projectName,
      title: spec.title || st.projectName,
      files: Object.assign({}, files),
      order: order.slice(),
      folders: st.folders.slice(),
      stdin: st.stdin,
      expected: spec.expected != null ? String(spec.expected) : ''
    };
    JA.runtime.editorPos = {};

    const stdinEl = JA.$('#stdin-input');
    if (stdinEl) stdinEl.value = st.stdin;
    updateStdinIndicator();

    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.renderOutputPlaceholder();
    if (JA.setJavacDiagnostics) JA.setJavacDiagnostics([]);
    if (JA.runtime.umlView) {
      JA.runtime.umlView.resetLayout();
      if (JA.state.consoleTab === 'uml') JA.runtime.umlView.render(true);
    }
    if (JA.runtime.javaTerminal) JA.runtime.javaTerminal.updatePrompt();
    JA.saveState();
  }

  async function readDirectoryHandle(dirHandle, prefix, outFiles, outFolders) {
    for await (const entry of dirHandle.values()) {
      if (outFiles.order.length >= 60) break;
      if (entry.kind === 'directory') {
        if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
        const nextPath = prefix ? (prefix + '/' + entry.name) : entry.name;
        const cleanDir = JA.cleanPath(nextPath);
        if (!cleanDir) continue;
        outFolders.push(cleanDir);
        await readDirectoryHandle(entry, cleanDir, outFiles, outFolders);
      } else if (entry.kind === 'file') {
        if (!ALLOWED_EXT.test(entry.name)) continue;
        const nextPath = prefix ? (prefix + '/' + entry.name) : entry.name;
        const cleanFile = JA.cleanPath(nextPath);
        if (!cleanFile) continue;
        try {
          const file = await entry.getFile();
          if (file.size > 160 * 1024) continue;
          const text = await file.text();
          outFiles.order.push(cleanFile);
          outFiles.map[cleanFile] = JA.normalizeNewlines(text);
        } catch (_e) { /* fichier illisible ignoré */ }
      }
    }
  }

  async function openLocalFolder() {
    if (typeof window.showDirectoryPicker === 'function') {
      try {
        const handle = await window.showDirectoryPicker({ mode: 'read' });
        const outFiles = { order: [], map: {} };
        const outFolders = [];
        await readDirectoryHandle(handle, '', outFiles, outFolders);
        if (!outFiles.order.length) {
          JA.toast('Aucun fichier Java ou texte trouvé dans ce dossier.');
          return;
        }
        loadProjectSnapshot({
          projectName: handle.name || 'dossier-local',
          title: 'Dossier · ' + (handle.name || 'local'),
          files: outFiles.map,
          order: outFiles.order,
          folders: outFolders,
          stdin: '',
          expected: ''
        });
        JA.toast('Dossier ouvert : ' + handle.name + ' (' + outFiles.order.length + ' fichiers)');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const input = JA.$('#local-folder-input');
    if (input) {
      input.value = '';
      input.click();
    }
  }

  async function handleFolderInputFiles(fileList) {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    let rootName = 'dossier-local';
    const map = {};
    const order = [];
    const folders = new Set();

    for (let i = 0; i < arr.length && order.length < 60; i++) {
      const f = arr[i];
      const relRaw = String(f.webkitRelativePath || f.name).replace(/\\/g, '/');
      const segs = relRaw.split('/').filter(Boolean);
      if (segs.length > 1) {
        rootName = segs[0];
        segs.shift();
      }
      if (segs.some(function (s) { return IGNORED_DIRS.has(s) || s.startsWith('.'); })) continue;
      const rel = JA.cleanPath(segs.join('/'));
      if (!rel || !ALLOWED_EXT.test(rel) || f.size > 160 * 1024) continue;
      try {
        const text = await f.text();
        order.push(rel);
        map[rel] = JA.normalizeNewlines(text);
        JA.collectParentFolders([rel]).forEach(function (d) { folders.add(d); });
      } catch (_e) { /* ignoré */ }
    }

    if (!order.length) {
      JA.toast('Aucun fichier Java ou texte trouvé dans ce dossier.');
      return;
    }
    loadProjectSnapshot({
      projectName: rootName,
      title: 'Dossier · ' + rootName,
      files: map,
      order: order,
      folders: Array.from(folders),
      stdin: '',
      expected: ''
    });
    JA.toast('Dossier ouvert : ' + rootName + ' (' + order.length + ' fichiers)');
  }

  function exportProjectJson() {
    JA.syncEditorToState();
    const st = JA.state;
    const payload = {
      format: 'java-academy-project-v1',
      projectName: st.projectName || 'projet-java',
      folders: st.folders,
      order: st.filesOrder,
      files: st.codeByFile,
      stdin: st.stdin || ''
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (st.projectName || 'projet-java').replace(/[^A-Za-z0-9._-]/g, '_') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    JA.toast('Projet exporté en JSON.');
  }

  async function importProjectJsonFile(file) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data.files !== 'object') throw new Error('Format invalide');
      const order = Array.isArray(data.order) ? data.order : Object.keys(data.files);
      const cleanFiles = {};
      const cleanOrder = [];
      order.forEach(function (p) {
        const cp = JA.cleanPath(p);
        if (cp && typeof data.files[p] === 'string' && cleanOrder.indexOf(cp) === -1) {
          cleanOrder.push(cp);
          cleanFiles[cp] = JA.normalizeNewlines(data.files[p]);
        }
      });
      if (!cleanOrder.length) throw new Error('Aucun fichier valide');
      loadProjectSnapshot({
        projectName: typeof data.projectName === 'string' ? data.projectName : 'projet-importe',
        title: 'Projet · ' + (data.projectName || 'importé'),
        files: cleanFiles,
        order: cleanOrder,
        folders: Array.isArray(data.folders) ? data.folders : [],
        stdin: typeof data.stdin === 'string' ? data.stdin : '',
        expected: ''
      });
      JA.toast('Projet importé : ' + JA.state.projectName);
    } catch (_e) {
      JA.toast('Impossible d’importer ce fichier JSON.');
    }
  }

  /* ------------------------------ Onglets ---------------------------------- */
  JA.renderTabs = function () {
    const el = JA.$('#file-tabs');
    if (!el) return;
    const st = JA.state;
    const tabs = st.openTabs.filter(function (p) { return st.filesOrder.indexOf(p) !== -1; });
    if (!tabs.length && st.filesOrder.length) tabs.push(st.filesOrder[0]);
    st.openTabs = tabs;

    const baseCounts = {};
    tabs.forEach(function (p) {
      const b = JA.baseName(p);
      baseCounts[b] = (baseCounts[b] || 0) + 1;
    });

    let html = '';
    tabs.forEach(function (filePath) {
      const base = JA.baseName(filePath);
      const label = baseCounts[base] > 1 ? filePath : base;
      const modified = isFileModified(filePath);
      const active = st.activeTab === filePath;
      const canClose = tabs.length > 1;
      html += '<button type="button" class="file-tab' + (active ? ' is-active' : '') + '" data-tab="' + esc(filePath) + '" role="tab" aria-selected="' + active + '" title="' + esc(filePath) + '">';
      html += '<span class="tab-icon">' + JA.icon(filePath.endsWith('.java') ? 'fileCode' : 'fileText', 13) + '</span>';
      html += '<span class="tab-label">' + esc(label) + '</span>';
      if (modified) html += '<span class="tab-dirty" title="Fichier modifié"></span>';
      if (canClose) html += '<span class="tab-close" data-close-tab="' + esc(filePath) + '" title="Fermer l’onglet" role="button" aria-label="Fermer ' + esc(base) + '">×</span>';
      html += '</button>';
    });
    el.innerHTML = html;
  };

  JA.syncEditorToState = function () {
    const st = JA.state;
    if (!st.activeTab || st.filesOrder.indexOf(st.activeTab) === -1) return;
    if (JA.runtime.editor) {
      st.codeByFile[st.activeTab] = JA.runtime.editor.getValue();
    } else {
      const ta = JA.$('#code-editor');
      if (ta) st.codeByFile[st.activeTab] = ta.value;
    }
  };

  JA.updateGutter = function () {
    if (JA.runtime.editor && JA.runtime.editor.updateGutter) {
      JA.runtime.editor.updateGutter();
    }
  };

  JA.updateEditorMeta = function () {
    const st = JA.state;
    const file = st.activeTab || st.filesOrder[0] || 'Main.java';
    const crumbEl = JA.$('#editor-breadcrumb');
    if (crumbEl) {
      const parts = file.split('/');
      const segments = parts.map(function (seg, idx) {
        const isLast = idx === parts.length - 1;
        return '<span class="' + (isLast ? 'crumb-file' : 'crumb-dir') + '"' + (isLast ? ' id="editor-file-label"' : '') + '>' + esc(seg) + '</span>';
      }).join('<span class="crumb-sep">/</span>');
      const dirty = isFileModified(file);
      crumbEl.innerHTML = segments + '<span id="editor-dirty" class="dirty-flag"' + (dirty ? '' : ' hidden') + '>modifié</span>';
    }

    const chip = JA.$('#editor-example-label');
    if (chip) {
      const title = st.baseline && st.baseline.title;
      chip.hidden = !title;
      if (title) {
        chip.textContent = title;
        chip.title = title;
      }
    }
  };

  JA.updateCursor = function (line, col) {
    const cur = JA.$('#pg-cursor');
    if (!cur) return;
    if (typeof line === 'number' && typeof col === 'number') {
      cur.textContent = 'Ln ' + line + ', Col ' + col;
      return;
    }
    const ta = JA.$('#code-editor');
    if (!ta) return;
    const pos = ta.selectionStart || 0;
    const before = ta.value.slice(0, pos);
    const lines = before.split('\n');
    cur.textContent = 'Ln ' + lines.length + ', Col ' + (lines[lines.length - 1].length + 1);
  };

  JA.applyActiveTabToView = function () {
    const st = JA.state;
    if (!st.activeTab || st.filesOrder.indexOf(st.activeTab) === -1) {
      st.activeTab = st.filesOrder[0] || '';
    }
    const content = st.activeTab ? (st.codeByFile[st.activeTab] || '') : '';
    if (JA.runtime.editor) {
      JA.runtime.editor.setValue(content, st.activeTab);
    } else {
      const ta = JA.$('#code-editor');
      if (ta) ta.value = content;
    }
    JA.updateEditorMeta();
    JA.updateCursor(1, 1);
  };

  JA.openFile = function (filePath, opts) {
    opts = opts || {};
    const st = JA.state;
    if (st.filesOrder.indexOf(filePath) === -1) return;
    if (!opts.skipSave) JA.syncEditorToState();
    if (st.openTabs.indexOf(filePath) === -1) st.openTabs.push(filePath);
    st.activeTab = filePath;
    const dir = JA.dirName(filePath);
    if (dir) {
      st.selectedFolder = dir;
      st.expandedFolders[dir] = true;
    }
    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    if (!opts.skipSave) JA.saveSoon();
  };

  JA.setActiveTab = function (tab, opts) {
    if (tab === 'console') {
      setConsoleCollapsed(false);
      return;
    }
    JA.openFile(tab, opts);
  };

  JA.closeFile = function (filePath) {
    const st = JA.state;
    if (st.openTabs.length <= 1) return;
    JA.syncEditorToState();
    const idx = st.openTabs.indexOf(filePath);
    if (idx === -1) return;
    st.openTabs.splice(idx, 1);
    if (st.activeTab === filePath) {
      st.activeTab = st.openTabs[Math.max(0, idx - 1)] || st.openTabs[0];
    }
    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.saveState();
  };

  /* -------------------- Chargement d'un exemple / Reset -------------------- */
  JA.loadExample = function (exampleId, opts) {
    opts = opts || {};
    const entry = JA.exampleMap.get(exampleId);
    if (!entry) {
      JA.toast('Exemple introuvable.');
      return;
    }
    const ex = entry.example;
    const mainName = ex.file && ex.file.indexOf('/') !== -1 ? JA.cleanPath(ex.file) : ('src/' + (ex.file || 'Main.java'));
    const files = {};
    files[mainName] = ex.code || '';
    const order = [mainName];

    (Array.isArray(ex.extraFiles) ? ex.extraFiles : []).forEach(function (f) {
      if (!f || !f.name) return;
      const extraPath = f.name.indexOf('/') !== -1 ? JA.cleanPath(f.name) : ('src/' + f.name);
      if (extraPath && order.indexOf(extraPath) === -1) {
        files[extraPath] = f.code || '';
        order.push(extraPath);
      }
    });

    loadProjectSnapshot({
      exampleId: ex.id,
      projectName: entry.chapter ? entry.chapter.id : 'exemple',
      title: ex.title || 'Exemple',
      files: files,
      order: order,
      folders: JA.collectParentFolders(order),
      stdin: ex.stdin != null ? String(ex.stdin) : '',
      expected: ex.expected != null ? String(ex.expected) : ''
    });

    if (ex.stdin != null && String(ex.stdin).trim().length > 0) {
      setStdinOpen(true);
    }

    if (JA.switchMobileView) JA.switchMobileView('playground');
    if (JA.state.workspaceMode === 'course' && JA.setWorkspaceMode) JA.setWorkspaceMode('split');
    if (opts.run) {
      JA.runCode();
    } else {
      JA.toast('Exemple chargé : ' + (ex.title || 'Exemple'));
    }
  };

  JA.resetCode = function () {
    const b = JA.state.baseline;
    if (!b || !b.order || !b.order.length) {
      JA.toast('Aucun code initial à restaurer.');
      return;
    }
    loadProjectSnapshot({
      exampleId: b.exampleId,
      projectName: b.projectName || 'java-demo',
      title: b.title || 'Exemple',
      files: b.files,
      order: b.order,
      folders: b.folders || JA.collectParentFolders(b.order),
      stdin: b.stdin || '',
      expected: b.expected || ''
    });
    JA.toast('Projet restauré.');
  };

  /* -------------------- Explorateur & Console layout ----------------------- */
  function applyExplorerWidth() {
    const pane = JA.$('#playground-pane');
    if (!pane) return;
    if (JA.state.explorerWidth) {
      pane.style.setProperty('--explorer-w', JA.state.explorerWidth + 'px');
    } else {
      pane.style.removeProperty('--explorer-w');
    }
  }

  function initExplorerResizer() {
    const resizer = JA.$('#explorer-resizer');
    const explorer = JA.$('#project-explorer');
    const pane = JA.$('#playground-pane');
    if (!resizer || !explorer || !pane) return;

    applyExplorerWidth();

    let drag = null;
    resizer.addEventListener('pointerdown', function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      if (JA.closeProjectMenu) JA.closeProjectMenu();
      drag = {
        startX: event.clientX,
        startW: explorer.getBoundingClientRect().width
      };
      try { resizer.setPointerCapture(event.pointerId); } catch (_e) { /* ignoré */ }
      resizer.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
    });

    resizer.addEventListener('dblclick', function () {
      JA.state.explorerWidth = null;
      applyExplorerWidth();
      JA.saveState();
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    window.addEventListener('pointermove', function (event) {
      if (!drag) return;
      const maxW = Math.min(340, Math.max(200, pane.getBoundingClientRect().width - 280));
      const w = Math.round(JA.clamp(drag.startW + (event.clientX - drag.startX), 176, maxW));
      JA.state.explorerWidth = w;
      applyExplorerWidth();
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    function endDrag() {
      if (!drag) return;
      drag = null;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      JA.saveState();
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  function toggleExplorer(force) {
    const next = typeof force === 'boolean' ? force : !JA.state.explorerOpen;
    JA.state.explorerOpen = next;
    if (JA.closeProjectMenu) JA.closeProjectMenu();
    const explorer = JA.$('#project-explorer');
    const resizer = JA.$('#explorer-resizer');
    const btn = JA.$('#btn-explorer-toggle');
    if (explorer) explorer.classList.toggle('is-collapsed', !next);
    if (resizer) resizer.hidden = !next;
    if (btn) {
      btn.setAttribute('aria-pressed', String(next));
      btn.classList.toggle('active', next);
    }
    JA.saveSoon();
    setTimeout(function () { if (JA.runtime.editor) JA.runtime.editor.layout(); }, 180);
  }
  JA.toggleExplorer = toggleExplorer;

  function setConsoleCollapsed(collapsed) {
    JA.state.consoleCollapsed = !!collapsed;
    const pane = JA.$('#console-view');
    const resizer = JA.$('#console-resizer');
    if (pane) {
      pane.classList.toggle('is-collapsed', JA.state.consoleCollapsed);
      pane.style.height = JA.state.consoleCollapsed ? '' : (JA.state.consoleHeight + 'px');
    }
    if (resizer) resizer.hidden = JA.state.consoleCollapsed;
    JA.saveSoon();
    setTimeout(function () { if (JA.runtime.editor) JA.runtime.editor.layout(); }, 120);
  }
  JA.setConsoleCollapsed = setConsoleCollapsed;

  let argsOpen = false;
  function setArgsOpen(open) {
    argsOpen = Boolean(open);
    const panel = JA.$('#args-panel');
    const btn = JA.$('#btn-toggle-args');
    if (panel) panel.hidden = !argsOpen || JA.state.consoleTab !== 'console';
    if (btn) {
      btn.setAttribute('aria-expanded', String(argsOpen));
      btn.classList.toggle('is-active', argsOpen);
    }
    if (argsOpen && JA.state.consoleCollapsed) setConsoleCollapsed(false);
  }

  function updateArgsIndicator() {
    const dot = JA.$('#args-indicator');
    if (dot) dot.hidden = !String(JA.state.cliArgs || '').trim();
  }

  function setStdinOpen(open) {
    JA.state.stdinOpen = !!open;
    const panel = JA.$('#stdin-panel');
    const btn = JA.$('#btn-toggle-stdin');
    if (panel) panel.hidden = !JA.state.stdinOpen || JA.state.consoleTab !== 'console';
    if (btn) {
      btn.setAttribute('aria-expanded', String(JA.state.stdinOpen));
      btn.classList.toggle('is-active', JA.state.stdinOpen);
    }
    if (JA.state.stdinOpen && JA.state.consoleCollapsed) setConsoleCollapsed(false);
    JA.saveSoon();
  }

  /* ------------------ Onglets inférieurs IDE + Problèmes + Historique ------ */
  const RUN_HIST_KEY = 'java-academy:run-history:v1';
  let javacDiagnostics = [];
  let runHistory = (function () {
    try {
      const raw = JA.auth && JA.auth.readScoped ? JA.auth.readScoped(localStorage, RUN_HIST_KEY) : localStorage.getItem(RUN_HIST_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed.slice(-40) : [];
    } catch (_e) { return []; }
  })();

  function saveRunHistory() {
    try {
      const payload = JSON.stringify(runHistory.slice(-40));
      if (JA.auth && JA.auth.writeScoped) JA.auth.writeScoped(localStorage, RUN_HIST_KEY, payload);
      else localStorage.setItem(RUN_HIST_KEY, payload);
    } catch (_e) { /* quota */ }
  }

  JA.jumpToFileLocation = function (rawFile, line, col) {
    const order = JA.state.filesOrder || [];
    const clean = String(rawFile || '').replace(/\\/g, '/').replace(/^\.\//, '');
    let target = order.indexOf(clean) !== -1 ? clean : null;
    if (!target) {
      const base = clean.split('/').pop();
      target = order.find(function (p) { return p === clean || p.endsWith('/' + clean) || p.split('/').pop() === base; }) || null;
    }
    if (!target) {
      JA.toast('Fichier introuvable dans le projet : ' + clean);
      return;
    }
    JA.openFile(target);
    if (JA.runtime.editor && JA.runtime.editor.revealPosition) {
      setTimeout(function () { JA.runtime.editor.revealPosition(line || 1, col || 1); }, 30);
    }
  };

  JA.formatActiveJavaFile = async function () {
    JA.syncEditorToState();
    const active = JA.state.activeTab;
    if (!active || !active.endsWith('.java')) {
      JA.toast('Le formatage automatique s’applique aux fichiers .java.');
      return;
    }
    if (JA.track) JA.track('java.formatter', 'format');
    let engine = 'lexer';
    if (JA.runtime.editor && JA.runtime.editor.formatDocument) {
      const res = await JA.runtime.editor.formatDocument();
      engine = (res && res.engine) || 'lexer';
      JA.syncEditorToState();
    } else if (JA.formatJavaCode) {
      const formatted = JA.formatJavaCode(JA.state.codeByFile[active] || '');
      JA.state.codeByFile[active] = formatted;
      if (JA.runtime.editor) JA.runtime.editor.setValue(formatted, active);
    }
    JA.updateEditorMeta();
    JA.renderTabs();
    JA.renderFileTree();
    JA.saveState();
    JA.toast(engine === 'jdtls' ? 'Code Java formaté (Eclipse JDT).' : 'Code Java formaté.', 1400);
  };

  JA.setJavacDiagnostics = function (list) {
    javacDiagnostics = Array.isArray(list) ? list : [];
    if (JA.runtime.editor && JA.runtime.editor.setCompileDiagnostics) {
      JA.runtime.editor.setCompileDiagnostics(javacDiagnostics);
    }
    JA.renderProblemsPanel();
  };

  JA.renderProblemsPanel = function () {
    const lspDiags = (JA.runtime.editor && JA.runtime.editor.getAllLspDiagnostics)
      ? JA.runtime.editor.getAllLspDiagnostics()
      : [];
    // Fusionner jdtls + javac sans doublon exact (fichier + ligne + message)
    const seen = new Set();
    const combined = [];
    javacDiagnostics.concat(lspDiags).forEach(function (d) {
      const k = d.filePath + ':' + d.line + ':' + d.message;
      if (seen.has(k)) return;
      seen.add(k);
      combined.push(d);
    });

    const badge = JA.$('#problems-badge');
    if (badge) {
      const errCount = combined.filter(function (d) { return d.severity === 1; }).length;
      badge.hidden = combined.length === 0;
      badge.textContent = String(combined.length);
      badge.classList.toggle('is-warn', errCount === 0 && combined.length > 0);
    }

    const panel = JA.$('#java-problems');
    if (!panel) return;
    if (!combined.length) {
      panel.innerHTML = '<div class="output-empty"><span>Aucun problème détecté (LSP + javac).</span></div>';
      return;
    }

    const byFile = new Map();
    combined.forEach(function (d) {
      const fp = d.filePath || 'Main.java';
      if (!byFile.has(fp)) byFile.set(fp, []);
      byFile.get(fp).push(d);
    });

    panel.innerHTML = Array.from(byFile.entries()).map(function (entry) {
      const fp = entry[0];
      const items = entry[1].sort(function (a, b) { return (a.line - b.line) || (a.column - b.column); });
      return '<div class="jprob-group">' +
        '<div class="jprob-file-head"><span>' + esc(fp) + '</span><span>' + items.length + '</span></div>' +
        items.map(function (d) {
          const isErr = d.severity === 1;
          return '<button type="button" class="jprob-row" data-jump-file="' + esc(fp) + '" data-jump-line="' + d.line + '" data-jump-col="' + (d.column || 1) + '">' +
            '<span class="jprob-sev ' + (isErr ? 'is-err' : 'is-warn') + '">' + (isErr ? 'ERR' : 'WARN') + '</span>' +
            '<span class="jprob-pos">L' + d.line + ':' + (d.column || 1) + '</span>' +
            '<span class="jprob-msg">' + esc(d.message) + '</span>' +
            '<span class="jprob-src">' + esc(d.source || 'javac') + '</span>' +
          '</button>';
        }).join('') +
      '</div>';
    }).join('');
  };

  JA.recordRunHistory = function (result, source) {
    if (!result) return;
    const ok = result.exitCode === 0 && !result.timedOut;
    const preview = String(result.stdout || result.stderr || result.compileOutput || '').trim().slice(0, 260);
    runHistory.push({
      at: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      mainClass: result.mainClass || JA.state.mainClass || 'Main',
      args: Array.isArray(result.args) ? result.args.slice() : [],
      compileOnly: Boolean(result.compileOnly),
      provider: JA.providerDisplayText(result),
      source: source || 'editor',
      ok: ok,
      exitCode: result.exitCode,
      timeMs: result.timeMs,
      preview: preview,
      resultSnapshot: {
        provider: result.provider,
        runner: result.runner,
        mainClass: result.mainClass,
        compileOnly: result.compileOnly,
        compiledClasses: result.compiledClasses,
        args: result.args,
        stdout: String(result.stdout || '').slice(0, 6000),
        stderr: String(result.stderr || '').slice(0, 4000),
        compileOutput: String(result.compileOutput || '').slice(0, 4000),
        exitCode: result.exitCode,
        timedOut: result.timedOut,
        timeMs: result.timeMs
      }
    });
    if (runHistory.length > 40) runHistory = runHistory.slice(-40);
    saveRunHistory();
    if (JA.state.consoleTab === 'history') renderRunHistoryPanel();
  };

  function renderRunHistoryPanel() {
    const panel = JA.$('#java-history');
    if (!panel) return;
    if (!runHistory.length) {
      panel.innerHTML = '<div class="output-empty"><span>Aucune exécution enregistrée pour le moment.</span></div>';
      return;
    }
    const rev = runHistory.slice().reverse();
    panel.innerHTML = rev.map(function (h, i) {
      const origIdx = runHistory.length - 1 - i;
      const title = (h.compileOnly ? 'javac ' : 'java ') + h.mainClass + (h.args && h.args.length ? (' ' + h.args.join(' ')) : '');
      const statusText = h.ok ? (h.compileOnly ? 'Compilation OK' : 'Exit 0') : ('Erreur' + (h.exitCode != null ? ' (' + h.exitCode + ')' : ''));
      return '<div class="jhist-item' + (h.ok ? '' : ' is-err') + '">' +
        '<div class="jhist-main">' +
          '<div class="jhist-title">' + esc(title) + '</div>' +
          (h.preview ? '<pre class="jhist-preview">' + esc(h.preview) + '</pre>' : '') +
          '<div class="jhist-meta">' +
            '<span class="jhist-pill ' + (h.ok ? 'is-ok' : 'is-err') + '">' + esc(statusText) + '</span>' +
            '<span class="jhist-pill">' + esc(h.provider) + '</span>' +
            '<span>' + esc(h.source === 'terminal' ? 'Terminal' : 'Éditeur') + '</span>' +
            (h.timeMs != null ? '<span>' + esc(JA.formatTime(h.timeMs)) + '</span>' : '') +
            '<span>' + esc(h.at) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="jhist-actions">' +
          '<button type="button" class="mini-btn" data-jhist-view="' + origIdx + '">Voir</button>' +
          '<button type="button" class="mini-btn" data-jhist-rerun="' + origIdx + '">Relancer</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function switchConsoleTab(tabId) {
    const valid = ['console', 'gui', 'terminal', 'problems', 'uml', 'history'].indexOf(tabId) !== -1 ? tabId : 'console';
    JA.state.consoleTab = valid;
    if (JA.state.consoleCollapsed) setConsoleCollapsed(false);
    if (valid !== 'uml' && JA.runtime.umlView && JA.runtime.umlView.isExpanded()) {
      JA.runtime.umlView.setExpanded(false);
    }
    if (valid !== 'gui' && JA.guiRunner && JA.guiRunner.isExpanded()) {
      JA.guiRunner.setExpanded(false);
    }

    JA.$$('[data-console-tab]').forEach(function (btn) {
      const on = btn.dataset.consoleTab === valid;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });

    const panels = {
      console: '#output-area',
      gui: '#java-gui',
      terminal: '#java-terminal',
      problems: '#java-problems',
      uml: '#java-uml',
      history: '#java-history'
    };
    Object.keys(panels).forEach(function (k) {
      const el = JA.$(panels[k]);
      if (el) el.hidden = k !== valid;
    });

    const argsPanel = JA.$('#args-panel');
    if (argsPanel) argsPanel.hidden = valid !== 'console' || !argsOpen;
    const stdinPanel = JA.$('#stdin-panel');
    if (stdinPanel) stdinPanel.hidden = valid !== 'console' || !JA.state.stdinOpen;

    const cTools = JA.$('#console-tools-group');
    if (cTools) cTools.hidden = valid !== 'console';
    const gTools = JA.$('#gui-tools');
    if (gTools) gTools.hidden = valid !== 'gui';
    const tTools = JA.$('#jterm-tools');
    if (tTools) tTools.hidden = valid !== 'terminal';
    const uTools = JA.$('#uml-tools');
    if (uTools) uTools.hidden = valid !== 'uml';
    const hTools = JA.$('#jhist-tools');
    if (hTools) hTools.hidden = valid !== 'history';
    const timing = JA.$('#console-timing');
    if (timing) timing.hidden = valid !== 'console';

    if (valid === 'problems') {
      JA.renderProblemsPanel();
      if (JA.track) JA.track('java.problems', 'open');
    }
    if (valid === 'history') renderRunHistoryPanel();
    if (valid === 'uml' && JA.runtime.umlView) {
      JA.runtime.umlView.render(false);
      if (JA.track) JA.track('java.uml', 'open');
    }
    if (valid === 'terminal' && JA.runtime.javaTerminal) {
      JA.runtime.javaTerminal.updatePrompt();
      JA.runtime.javaTerminal.focus();
    }
    JA.saveSoon();
  }
  JA.switchConsoleTab = switchConsoleTab;

  function toggleTerminal() {
    if (JA.state.workspaceMode === 'course' && JA.setWorkspaceMode) {
      JA.setWorkspaceMode('split');
    }
    const isTerminalOpen = !JA.state.consoleCollapsed && JA.state.consoleTab === 'terminal';
    if (isTerminalOpen) {
      setConsoleCollapsed(true);
      if (JA.runtime.editor && JA.runtime.editor.focus) JA.runtime.editor.focus();
    } else {
      switchConsoleTab('terminal');
      const inp = JA.$('#jterm-input');
      if (inp) inp.focus();
    }
  }
  JA.toggleTerminal = toggleTerminal;

  function updateStdinIndicator() {
    const dot = JA.$('#stdin-indicator');
    if (!dot) return;
    dot.hidden = !String(JA.state.stdin || '').trim();
  }

  function initConsoleResizer() {
    const resizer = JA.$('#console-resizer');
    const consoleView = JA.$('#console-view');
    const pgBody = JA.$('#pg-body');
    if (!resizer || !consoleView || !pgBody) return;

    resizer.addEventListener('pointerdown', function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      JA.runtime.consoleDrag = {
        startY: event.clientY,
        startH: consoleView.getBoundingClientRect().height,
        maxH: Math.max(180, pgBody.getBoundingClientRect().height - 160)
      };
      try { resizer.setPointerCapture(event.pointerId); } catch (_e) { /* ignoré */ }
      resizer.classList.add('is-dragging');
      document.body.classList.add('is-resizing-h');
    });

    resizer.addEventListener('dblclick', function () {
      JA.state.consoleHeight = 200;
      setConsoleCollapsed(false);
    });

    window.addEventListener('pointermove', function (event) {
      const d = JA.runtime.consoleDrag;
      if (!d) return;
      const nextH = JA.clamp(Math.round(d.startH + (d.startY - event.clientY)), 110, d.maxH);
      JA.state.consoleHeight = nextH;
      consoleView.style.flex = '';
      consoleView.style.height = nextH + 'px';
      if (JA.runtime.editor) JA.runtime.editor.layout();
    });

    function endDrag() {
      if (!JA.runtime.consoleDrag) return;
      JA.runtime.consoleDrag = null;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing-h');
      JA.saveState();
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  /* ----------------------------- Console : rendu --------------------------- */
  JA.providerDisplayText = function (result) {
    if (!result) return 'Moteur Java';
    if (result.provider === 'local') return result.runner || 'Serveur local (JDK)';
    if (result.provider === 'judge0') return 'Judge0 CE · JDK 17';
    if (result.provider === 'piston') return result.runner || 'Piston';
    return result.provider || 'Moteur Java';
  };

  JA.formatTime = function (ms) {
    if (ms == null || isNaN(ms)) return '';
    const s = Math.max(0, Number(ms)) / 1000;
    return (s < 0.01 ? '< 0,01 s' : s.toFixed(2).replace('.', ',') + ' s');
  };

  JA.outputPlaceholderHtml = function () {
    return '<div class="output-empty">' +
      '<span>Appuyez sur <kbd>Ctrl</kbd> + <kbd>Entrée</kbd> ou cliquez sur Exécuter pour compiler le projet.</span>' +
      '</div>';
  };

  JA.renderOutputPlaceholder = function () {
    const el = JA.$('#output-area');
    if (el) el.innerHTML = JA.outputPlaceholderHtml();
    const timing = JA.$('#console-timing');
    if (timing) timing.textContent = '';
    JA.runtime.lastOutputText = '';
  };

  JA.renderRunning = function (chain) {
    setConsoleCollapsed(false);
    const el = JA.$('#output-area');
    if (!el) return;
    let label = 'moteur Java';
    if (chain && chain.length) {
      if (chain[0] === 'local') label = 'Serveur local (JDK)';
      else if (chain[0] === 'judge0') label = 'Judge0 CE';
      else if (chain[0] === 'piston') label = 'Piston';
    }
    el.innerHTML = '<div class="run-status"><span class="run-badge running">Compilation…</span><span class="run-meta">' + esc(label) + '</span></div>';
  };

  function buildHints(result, compileFailed) {
    const all = String(result.compileOutput || '') + '\n' + String(result.stderr || '');
    const hints = [];
    if (result.timedOut) hints.push('Délai dépassé : vérifiez les conditions d’arrêt des boucles et les lectures <code>Scanner</code>.');
    if (/NoSuchElementException|No line found/i.test(all)) hints.push('Le programme attend une saisie <code>Scanner</code> : ouvrez « Entrée stdin » dans la barre de console et renseignez une valeur par ligne.');
    if (/InputMismatchException/i.test(all)) hints.push('Le type lu par <code>Scanner</code> ne correspond pas à la saisie fournie.');
    if (/NumberFormatException/i.test(all)) hints.push('La valeur fournie ne correspond pas au type numérique attendu.');
    if (/ArrayIndexOutOfBoundsException/i.test(all)) hints.push('Indice hors limites : un tableau de taille <code>n</code> se parcourt de <code>0</code> à <code>n - 1</code>.');
    if (/NullPointerException/i.test(all)) hints.push('NullPointerException : un objet ou tableau est encore <code>null</code> lors de l’appel.');
    if (/class \w+ is public, should be declared in a file named/i.test(all)) hints.push('Une classe <code>public</code> doit porter exactement le même nom que son fichier <code>.java</code>.');
    if (/cannot find symbol/i.test(all) && !/class \w+ is public/i.test(all)) hints.push('Symbole introuvable : vérifiez la casse, les <code>import</code> et la déclaration <code>package</code>.');
    if (/incompatible types|lossy conversion/i.test(all)) hints.push('Types incompatibles : vérifiez le type de la variable ou ajoutez un cast explicite.');
    if (/non-static (variable|method)|cannot be referenced from a static context/i.test(all)) hints.push('Contexte statique : depuis <code>main</code>, instanciez la classe ou déclarez la méthode <code>static</code>.');
    if (/missing return statement/i.test(all)) hints.push('Une méthode non <code>void</code> doit renvoyer une valeur sur tous les chemins.');
    if (/reached end of file while parsing|illegal start of|expected .* but found|unclosed/i.test(all)) hints.push('Erreur de syntaxe : vérifiez les accolades <code>{ }</code>, parenthèses et points-virgules.');
    if (compileFailed && /package .* does not exist/i.test(all)) hints.push('Package introuvable : vérifiez que le dossier correspond au nom du package ou utilisez le serveur local.');
    return hints.slice(0, 2);
  }

  JA.renderResult = function (result, info) {
    info = info || {};
    if (!info.keepTab) setConsoleCollapsed(false);
    const el = JA.$('#output-area');
    if (!el) return;

    const compileFailed = !!(result.compileOutput && result.exitCode !== 0 && !result.timedOut && !result.stdout && !result.stderr);
    let badgeClass = 'ok';
    let badgeText = result.compileOnly ? 'Compilation réussie' : 'Exécution réussie';

    if (result.timedOut) {
      badgeClass = 'err';
      badgeText = 'Délai dépassé';
    } else if (compileFailed) {
      badgeClass = 'err';
      badgeText = 'Erreur de compilation';
    } else if (result.exitCode === 0) {
      badgeClass = 'ok';
      badgeText = result.compileOnly ? 'Compilation réussie (javac)' : 'Exécution réussie';
    } else if (result.exitCode == null) {
      badgeClass = 'warn';
      badgeText = 'Interrompu' + (result.signal ? ' (' + result.signal + ')' : '');
    } else {
      badgeClass = 'err';
      badgeText = 'Erreur d’exécution (code ' + result.exitCode + ')';
    }

    const timeText = JA.formatTime(result.timeMs);
    const timingEl = JA.$('#console-timing');
    if (timingEl) timingEl.textContent = timeText ? timeText : '';

    const linkify = JA.linkifyJavaRefs || esc;

    let html = '<div class="run-status">';
    html += '<span class="run-badge ' + badgeClass + '">' + esc(badgeText) + '</span>';
    if (result.mainClass) html += '<span class="run-meta">' + esc(result.mainClass) + '</span>';
    if (Array.isArray(result.args) && result.args.length) {
      html += '<span class="run-meta">args: ' + esc(result.args.join(' ')) + '</span>';
    }
    html += '<span class="run-meta">' + esc(JA.providerDisplayText(result)) + '</span>';
    if (timeText) html += '<span class="run-meta">' + esc(timeText) + '</span>';
    if (info.expectedMatch === true) html += '<span class="run-badge ok">Conforme à l’attendu</span>';
    else if (info.expectedMatch === false && badgeClass === 'ok') html += '<span class="run-badge warn">Différente de l’attendu</span>';
    html += '</div>';

    const parts = [];

    if (result.compileOnly && result.exitCode === 0 && Array.isArray(result.compiledClasses) && result.compiledClasses.length) {
      html += '<div class="output-hint">Classes compilées (.class) : <code>' + esc(result.compiledClasses.join(', ')) + '</code></div>';
    }

    if (result.compileOutput) {
      const cls = compileFailed ? 'err' : 'warn';
      const lbl = compileFailed ? 'Erreur de compilation (cliquez sur un fichier:ligne pour y aller)' : 'Avertissements';
      html += '<div class="output-section"><div class="output-section-label ' + cls + '">' + lbl + '</div><pre class="output-pre compile">' + linkify(result.compileOutput) + '</pre></div>';
      parts.push(result.compileOutput);
    }

    if (result.stdout) {
      html += '<div class="output-section"><pre class="output-pre">' + esc(result.stdout) + '</pre></div>';
      parts.push(result.stdout);
    }

    if (result.stderr) {
      html += '<div class="output-section"><div class="output-section-label err">Stderr</div><pre class="output-pre stderr">' + linkify(result.stderr) + '</pre></div>';
      parts.push(result.stderr);
    }

    if (!result.stdout && !result.stderr && !result.compileOutput && !result.compileOnly) {
      if (result.timedOut) {
        html += '<div class="output-hint">Le programme a dépassé le temps autorisé.</div>';
      } else if (result.exitCode === 0) {
        html += '<div class="output-hint">Programme terminé sans sortie. Utilisez <code>System.out.println(...)</code>.</div>';
      } else if (!compileFailed) {
        html += '<div class="output-hint">Code de sortie : ' + esc(String(result.exitCode)) + '.</div>';
      }
    }

    buildHints(result, compileFailed).forEach(function (h) {
      html += '<div class="output-hint">' + h + '</div>';
    });

    el.innerHTML = html;
    JA.runtime.lastOutputText = parts.join('\n').replace(/^\n+|\n+$/g, '');
  };

  JA.renderReferenceOutput = function (error) {
    setConsoleCollapsed(false);
    const expected = (JA.state.baseline && JA.state.baseline.expected) || '';
    JA.runtime.lastOutputText = expected;
    const attempts = (error && error.attempts) || [];
    const reasons = attempts.map(function (a) {
      return (JA.providerLabel ? JA.providerLabel(a.provider) : a.provider) + ' — ' + a.message;
    }).join(' · ');
    const el = JA.$('#output-area');
    if (!el) return;
    el.innerHTML = '<div class="run-status"><span class="run-badge warn">Sortie de référence</span><span class="run-meta">Moteur indisponible</span></div>' +
      '<div class="output-section"><div class="output-section-label ok">Sortie attendue (exemple non modifié)</div><pre class="output-pre ref">' + esc(expected) + '</pre></div>' +
      '<div class="output-hint">' + (reasons ? esc(reasons) + ' — ' : '') + 'Lancez <code>node server.js</code> pour compiler localement.</div>';
  };

  JA.renderFailure = function (error) {
    setConsoleCollapsed(false);
    JA.runtime.lastOutputText = '';
    const attempts = (error && error.attempts) || [];
    const details = attempts.length
      ? attempts.map(function (a) {
          return '- ' + (JA.providerLabel ? JA.providerLabel(a.provider) : a.provider) + ' : ' + a.message;
        }).join('\n')
      : (error && error.message ? error.message : 'Erreur inconnue');
    const el = JA.$('#output-area');
    if (!el) return;
    el.innerHTML = '<div class="run-status"><span class="run-badge err">Exécution impossible</span><span class="run-meta">Aucun moteur disponible</span></div>' +
      '<div class="output-section"><pre class="output-pre stderr">' + esc(details) + '</pre></div>' +
      '<div class="output-hint">Lancez <code>node server.js</code> (JDK 17+) ou vérifiez votre connexion pour Judge0 CE.</div>';
  };

  /* -------------------------- Initialisation du studio --------------------- */
  JA.initPlayground = function () {
    const tabs = JA.$('#file-tabs');
    const tree = JA.$('#file-tree');
    const stdinEl = JA.$('#stdin-input');

    // Initialiser Monaco + fallback textarea
    JA.runtime.editor = JA.initCodeEditor({
      container: JA.$('#monaco-container'),
      fallbackWrap: JA.$('#fallback-editor-wrap'),
      textarea: JA.$('#code-editor'),
      gutter: JA.$('#editor-gutter'),
      initialValue: JA.state.codeByFile[JA.state.activeTab] || '',
      initialFile: JA.state.activeTab,
      onChange: function (val) {
        if (JA.state.activeTab) {
          JA.state.codeByFile[JA.state.activeTab] = val;
        }
        JA.updateEditorMeta();
        JA.renderTabs();
        JA.renderFileTree();
        if (JA.state.consoleTab === 'uml' && JA.runtime.umlView) {
          clearTimeout(JA.runtime.umlRefreshTimer);
          JA.runtime.umlRefreshTimer = setTimeout(function () {
            if (JA.state.consoleTab === 'uml' && JA.runtime.umlView) JA.runtime.umlView.render(false);
          }, 350);
        }
        JA.saveSoon();
      },
      onCursor: function (line, col) {
        JA.updateCursor(line, col);
      },
      onRun: function () {
        if (JA.runCode) JA.runCode();
      }
    });

    // Client LSP Java (WebSocket → pont jdtls)
    if (JA.initLsp) JA.initLsp();

    // Onglets de fichiers
    if (tabs) {
      tabs.addEventListener('click', function (event) {
        const closeBtn = event.target.closest('[data-close-tab]');
        if (closeBtn) {
          event.stopPropagation();
          JA.closeFile(closeBtn.dataset.closeTab);
          return;
        }
        const tab = event.target.closest('[data-tab]');
        if (tab) JA.openFile(tab.dataset.tab);
      });
    }

    // Explorateur de fichiers : clic & actions CRUD
    if (tree) {
      tree.addEventListener('click', function (event) {
        if (event.target.closest('.tree-rename-input')) return;
        const actBtn = event.target.closest('[data-action]');
        if (actBtn) {
          event.stopPropagation();
          const action = actBtn.dataset.action;
          const target = actBtn.dataset.target;
          if (action === 'new-file') {
            openInlineForm('new-file', target, '', 'NomClasse.java');
          } else if (action === 'new-folder') {
            openInlineForm('new-folder', target, '', 'package');
          } else if (action === 'rename-file') {
            beginInlineRename('file', target);
          } else if (action === 'rename-folder') {
            beginInlineRename('folder', target);
          } else if (action === 'delete-file') {
            deleteProjectFile(target);
          } else if (action === 'delete-folder') {
            deleteProjectFolder(target);
          }
          return;
        }

        const folderRow = event.target.closest('[data-folder-path]');
        if (folderRow) {
          const path = folderRow.dataset.folderPath;
          JA.state.expandedFolders[path] = JA.state.expandedFolders[path] === false;
          JA.state.selectedFolder = path;
          JA.renderFileTree();
          JA.saveSoon();
          return;
        }

        const fileRow = event.target.closest('[data-file-path]');
        if (fileRow) {
          JA.openFile(fileRow.dataset.filePath);
          if (window.matchMedia('(max-width: 768px)').matches && JA.state.explorerOpen) {
            toggleExplorer(false);
          }
          return;
        }

        // Clic sur l'espace vide de l'explorateur : sélectionne la racine du projet
        if (JA.state.selectedFolder !== '') {
          JA.state.selectedFolder = '';
          JA.renderFileTree();
          JA.saveSoon();
        }
      });
    }

    const projectNameEl = JA.$('#project-name');
    if (projectNameEl) {
      projectNameEl.style.cursor = 'pointer';
      projectNameEl.addEventListener('click', function () {
        JA.state.selectedFolder = '';
        JA.renderFileTree();
        JA.saveSoon();
      });
    }

    // Boutons d'en-tête de l'explorateur
    const btnNewFile = JA.$('#btn-new-file');
    if (btnNewFile) {
      btnNewFile.addEventListener('click', function () {
        openInlineForm('new-file', JA.state.selectedFolder || '', '', 'Classe.java');
      });
    }

    const btnNewFolder = JA.$('#btn-new-folder');
    if (btnNewFolder) {
      btnNewFolder.addEventListener('click', function () {
        openInlineForm('new-folder', JA.state.selectedFolder || '', '', 'models');
      });
    }

    // Popover menu projet (modèles + export/import)
    const btnProjMenu = JA.$('#btn-project-menu');
    const projPopover = JA.$('#project-popover');

    function closeProjectMenu() {
      if (!projPopover || projPopover.hidden) return;
      projPopover.hidden = true;
      if (btnProjMenu) btnProjMenu.setAttribute('aria-expanded', 'false');
    }
    JA.closeProjectMenu = closeProjectMenu;

    function openProjectMenu() {
      if (!projPopover || !btnProjMenu) return;
      projPopover.hidden = false;
      btnProjMenu.setAttribute('aria-expanded', 'true');
      const pr = projPopover.getBoundingClientRect();
      const br = btnProjMenu.getBoundingClientRect();
      const margin = 8;
      let left = br.right - pr.width;
      left = Math.max(margin, Math.min(left, window.innerWidth - pr.width - margin));
      let top = br.bottom + 6;
      if (top + pr.height > window.innerHeight - margin) {
        top = Math.max(margin, br.top - pr.height - 6);
      }
      projPopover.style.left = Math.round(left) + 'px';
      projPopover.style.top = Math.round(top) + 'px';
    }

    const btnOpenFolder = JA.$('#btn-open-folder');
    if (btnOpenFolder) {
      btnOpenFolder.addEventListener('click', function () {
        closeProjectMenu();
        openLocalFolder();
      });
    }

    const localFolderInput = JA.$('#local-folder-input');
    if (localFolderInput) {
      localFolderInput.addEventListener('change', function () {
        handleFolderInputFiles(localFolderInput.files);
      });
    }

    if (btnProjMenu && projPopover) {
      btnProjMenu.addEventListener('click', function (event) {
        event.stopPropagation();
        if (projPopover.hidden) openProjectMenu();
        else closeProjectMenu();
      });
      projPopover.addEventListener('click', function (event) {
        const tmplBtn = event.target.closest('[data-template]');
        if (tmplBtn) {
          const tpl = JA.PROJECT_TEMPLATES[tmplBtn.dataset.template];
          if (tpl) {
            loadProjectSnapshot(tpl);
            JA.toast('Modèle chargé : ' + tpl.title);
          }
          closeProjectMenu();
        }
      });
      JA.loadProjectTemplate = function (tpl) {
        if (tpl) {
          loadProjectSnapshot(tpl);
          JA.toast('Modèle chargé : ' + tpl.title);
        }
      };
      document.addEventListener('click', function (event) {
        if (!projPopover.hidden && !projPopover.contains(event.target) && !btnProjMenu.contains(event.target)) {
          closeProjectMenu();
        }
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && !projPopover.hidden) closeProjectMenu();
      });
      window.addEventListener('resize', closeProjectMenu);
    }

    const btnExport = JA.$('#btn-export-project');
    if (btnExport) {
      btnExport.addEventListener('click', function () {
        closeProjectMenu();
        exportProjectJson();
      });
    }

    const btnImport = JA.$('#btn-import-json');
    const importInput = JA.$('#import-json-input');
    if (btnImport && importInput) {
      btnImport.addEventListener('click', function () {
        closeProjectMenu();
        importInput.value = '';
        importInput.click();
      });
      importInput.addEventListener('change', function () {
        if (importInput.files && importInput.files[0]) importProjectJsonFile(importInput.files[0]);
      });
    }

    // Formulaire inline
    const inlineForm = JA.$('#tree-inline-form');
    const inlineCancel = JA.$('#tree-inline-cancel');
    const inlineInput = JA.$('#tree-inline-input');
    if (inlineForm) inlineForm.addEventListener('submit', handleInlineSubmit);
    if (inlineCancel) inlineCancel.addEventListener('click', closeInlineForm);
    if (inlineInput) {
      inlineInput.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeInlineForm();
        }
      });
    }

    // Sélecteur de classe main
    const mainSelect = JA.$('#main-class-select');
    if (mainSelect) {
      mainSelect.addEventListener('change', function () {
        JA.state.mainClass = mainSelect.value;
        JA.saveSoon();
      });
    }

    // Bouton explorateur + nouveau fichier rapide + format + compiler
    const btnExplorer = JA.$('#btn-explorer-toggle');
    if (btnExplorer) btnExplorer.addEventListener('click', function () { toggleExplorer(); });

    const btnAddTab = JA.$('#btn-add-file-tab');
    if (btnAddTab) {
      btnAddTab.addEventListener('click', function () {
        openInlineForm('new-file', JA.state.selectedFolder || 'src', '', 'MaClasse.java');
      });
    }

    const btnFormat = JA.$('#btn-format-java');
    if (btnFormat) btnFormat.addEventListener('click', JA.formatActiveJavaFile);

    const btnCompile = JA.$('#btn-compile');
    if (btnCompile) btnCompile.addEventListener('click', function () { if (JA.compileCode) JA.compileCode(); });

    // Console tabbed workbench controls
    const consoleTabs = JA.$('#console-tabs');
    if (consoleTabs) {
      consoleTabs.addEventListener('click', function (e) {
        const tab = e.target.closest('[data-console-tab]');
        if (tab) switchConsoleTab(tab.dataset.consoleTab);
      });
    }

    const btnConsoleChevron = JA.$('#btn-console-chevron');
    if (btnConsoleChevron) btnConsoleChevron.addEventListener('click', function () { setConsoleCollapsed(!JA.state.consoleCollapsed); });

    const btnArgs = JA.$('#btn-toggle-args');
    if (btnArgs) btnArgs.addEventListener('click', function () { setArgsOpen(!argsOpen); });

    const argsInput = JA.$('#cli-args-input');
    if (argsInput) {
      argsInput.value = JA.state.cliArgs || '';
      argsInput.addEventListener('input', function () {
        JA.state.cliArgs = argsInput.value;
        updateArgsIndicator();
        JA.saveSoon();
      });
    }

    const btnStdin = JA.$('#btn-toggle-stdin');
    if (btnStdin) btnStdin.addEventListener('click', function () { setStdinOpen(!JA.state.stdinOpen); });

    if (stdinEl) {
      stdinEl.value = JA.state.stdin || '';
      stdinEl.addEventListener('input', function () {
        JA.state.stdin = stdinEl.value;
        updateStdinIndicator();
        JA.saveSoon();
      });
    }

    // Liens cliquables File.java:line dans Console & Problèmes
    const outArea = JA.$('#output-area');
    if (outArea) {
      outArea.addEventListener('click', function (e) {
        const link = e.target.closest('[data-jump-file]');
        if (link) JA.jumpToFileLocation(link.dataset.jumpFile, Number(link.dataset.jumpLine), Number(link.dataset.jumpCol));
      });
    }
    const probPanel = JA.$('#java-problems');
    if (probPanel) {
      probPanel.addEventListener('click', function (e) {
        const row = e.target.closest('[data-jump-file]');
        if (row) JA.jumpToFileLocation(row.dataset.jumpFile, Number(row.dataset.jumpLine), Number(row.dataset.jumpCol));
      });
    }

    // Historique d'exécution
    const btnClearHist = JA.$('#btn-jhist-clear');
    if (btnClearHist) {
      btnClearHist.addEventListener('click', function () {
        runHistory = [];
        saveRunHistory();
        renderRunHistoryPanel();
        JA.toast('Historique effacé.', 1200);
      });
    }
    const histPanel = JA.$('#java-history');
    if (histPanel) {
      histPanel.addEventListener('click', function (e) {
        const viewBtn = e.target.closest('[data-jhist-view]');
        if (viewBtn) {
          const item = runHistory[Number(viewBtn.dataset.jhistView)];
          if (item && item.resultSnapshot) {
            JA.renderResult(item.resultSnapshot, { expectedMatch: null });
            switchConsoleTab('console');
          }
          return;
        }
        const rerunBtn = e.target.closest('[data-jhist-rerun]');
        if (rerunBtn) {
          const item = runHistory[Number(rerunBtn.dataset.jhistRerun)];
          if (item && JA.runJavaProject) {
            JA.runJavaProject({
              compileOnly: Boolean(item.compileOnly),
              mainClass: item.mainClass || '',
              args: item.args || [],
              fromTerminal: false
            });
          }
        }
      });
    }

    // Initialiser le Terminal Java interactif + Diagramme UML live
    if (typeof JA.createJavaTerminal === 'function') {
      JA.runtime.javaTerminal = JA.createJavaTerminal({
        scaffoldFile: scaffoldFileContent,
        createFolder: function (clean) {
          ensureFolderRecorded(clean);
          JA.state.selectedFolder = clean;
          JA.renderFileTree();
          JA.saveState();
        },
        renameFile: renameProjectFile,
        deleteFileDirect: function (fp) {
          const st = JA.state;
          JA.syncEditorToState();
          st.filesOrder = st.filesOrder.filter(function (p) { return p !== fp; });
          st.openTabs = st.openTabs.filter(function (p) { return p !== fp; });
          delete st.codeByFile[fp];
          if (st.activeTab === fp) {
            st.activeTab = st.openTabs[0] || st.filesOrder[0];
            if (st.activeTab && st.openTabs.indexOf(st.activeTab) === -1) st.openTabs.push(st.activeTab);
          }
          JA.renderFileTree();
          JA.renderTabs();
          JA.applyActiveTabToView();
          JA.saveState();
        },
        setCliArgs: function (val) {
          JA.state.cliArgs = String(val || '');
          if (argsInput) argsInput.value = JA.state.cliArgs;
          updateArgsIndicator();
          JA.saveSoon();
        },
        setStdin: function (val) {
          JA.state.stdin = String(val || '');
          if (stdinEl) stdinEl.value = JA.state.stdin;
          updateStdinIndicator();
          JA.saveSoon();
        }
      });
      JA.runtime.javaTerminal.printBanner();
    }

    if (typeof JA.createJavaUmlView === 'function') {
      JA.runtime.umlView = JA.createJavaUmlView();
    }

    const btnReset = JA.$('#btn-reset');
    if (btnReset) btnReset.addEventListener('click', JA.resetCode);

    const btnRun = JA.$('#btn-run');
    if (btnRun) btnRun.addEventListener('click', function () { if (JA.runCode) JA.runCode(); });

    const btnCopy = JA.$('#btn-copy-output');
    if (btnCopy) {
      btnCopy.addEventListener('click', function () {
        const text = JA.runtime.lastOutputText || '';
        if (!text) {
          JA.toast('Aucune sortie à copier.');
          return;
        }
        JA.copyText(text).then(function (ok) {
          JA.toast(ok ? 'Sortie copiée.' : 'Copie impossible.');
        });
      });
    }

    const btnClear = JA.$('#btn-clear-output');
    if (btnClear) btnClear.addEventListener('click', JA.renderOutputPlaceholder);

    const btnBack = JA.$('#btn-back-to-code');
    if (btnBack) {
      btnBack.addEventListener('click', function () {
        if (JA.runtime.editor) JA.runtime.editor.focus();
      });
    }

    // Sur téléphone, fermer l'explorateur au clic en dehors (sur l'éditeur ou la console)
    const pgWorkbench = JA.$('#playground-pane');
    if (pgWorkbench) {
      pgWorkbench.addEventListener('pointerdown', function (event) {
        if (!JA.state.explorerOpen) return;
        if (!window.matchMedia('(max-width: 768px)').matches) return;
        const explorer = JA.$('#project-explorer');
        const toggleBtn = JA.$('#btn-explorer-toggle');
        if (explorer && explorer.contains(event.target)) return;
        if (toggleBtn && toggleBtn.contains(event.target)) return;
        toggleExplorer(false);
      });
    }

    initExplorerResizer();
    initConsoleResizer();
    const startExplorerOpen = window.matchMedia('(max-width: 768px)').matches ? false : JA.state.explorerOpen;
    toggleExplorer(startExplorerOpen);
    updateArgsIndicator();
    setArgsOpen(false);
    setStdinOpen(JA.state.stdinOpen);
    updateStdinIndicator();
    if (JA.guiRunner && JA.guiRunner.init) JA.guiRunner.init();
    switchConsoleTab(JA.state.consoleTab || 'console');
    setConsoleCollapsed(JA.state.consoleCollapsed);

    JA.renderFileTree();
    JA.renderTabs();
    JA.applyActiveTabToView();
    JA.renderOutputPlaceholder();
    JA.renderProblemsPanel();
  };
})(window.JA = window.JA || {});
