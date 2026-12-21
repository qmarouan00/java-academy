/* ==========================================================================
   Java Academy — Éditeur de code (Monaco Editor + fallback textarea synchro)
   ========================================================================== */
(function (JA) {
  'use strict';

  const JAVA_COMPLETIONS = [
    { label: 'psvm', kind: 'Snippet', insertText: 'public static void main(String[] args) {\n    ${1}\n}', detail: 'Méthode main', snippet: true },
    { label: 'sout', kind: 'Snippet', insertText: 'System.out.println(${1});', detail: 'Afficher une ligne', snippet: true },
    { label: 'souf', kind: 'Snippet', insertText: 'System.out.printf("${1:%s%n}", ${2});', detail: 'Afficher avec formatage', snippet: true },
    { label: 'class', kind: 'Snippet', insertText: 'public class ${1:Nom} {\n    ${2}\n}', detail: 'Déclaration de classe', snippet: true },
    { label: 'record', kind: 'Snippet', insertText: 'public record ${1:Nom}(${2:String valeur}) {}', detail: 'Java record (17+)', snippet: true },
    { label: 'interface', kind: 'Snippet', insertText: 'public interface ${1:Nom} {\n    ${2}\n}', detail: 'Interface Java', snippet: true },
    { label: 'fori', kind: 'Snippet', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}', detail: 'Boucle for indexée', snippet: true },
    { label: 'foreach', kind: 'Snippet', insertText: 'for (${1:var} ${2:item} : ${3:collection}) {\n    ${4}\n}', detail: 'Boucle for-each', snippet: true },
    { label: 'try', kind: 'Snippet', insertText: 'try {\n    ${1}\n} catch (${2:Exception} e) {\n    ${3:e.printStackTrace();}\n}', detail: 'Bloc try/catch', snippet: true },
    { label: 'Scanner', kind: 'Class', insertText: 'Scanner ${1:sc} = new Scanner(System.in);', detail: 'java.util.Scanner', snippet: true },
    { label: 'ArrayList', kind: 'Class', insertText: 'List<${1:String}> ${2:list} = new ArrayList<>();', detail: 'java.util.ArrayList', snippet: true },
    { label: 'HashMap', kind: 'Class', insertText: 'Map<${1:String}, ${2:Integer}> ${3:map} = new HashMap<>();', detail: 'java.util.HashMap', snippet: true },
    { label: 'Files.readAllLines', kind: 'Function', insertText: 'Files.readAllLines(Path.of("${1:data/notes.txt}"))', detail: 'Lire les lignes d’un fichier', snippet: true },
    { label: 'Optional', kind: 'Class', insertText: 'Optional.ofNullable(${1})', detail: 'java.util.Optional', snippet: true },
    { label: '@Override', kind: 'Keyword', insertText: '@Override\n', detail: 'Redéfinition de méthode' }
  ];

  function cssHex(styles, name, fallback) {
    const value = (styles.getPropertyValue(name) || '').trim().replace(/^#/, '');
    return /^[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
  }

  function isLightHex(hex) {
    const n = parseInt(hex, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
  }

  function languageForFile(filePath) {
    const lower = String(filePath || '').toLowerCase();
    if (lower.endsWith('.java')) return 'java';
    if (lower.endsWith('.json')) return 'json';
    if (lower.endsWith('.xml')) return 'xml';
    if (lower.endsWith('.md')) return 'markdown';
    if (lower.endsWith('.sql')) return 'sql';
    if (lower.endsWith('.properties') || lower.endsWith('.ini')) return 'ini';
    return 'plaintext';
  }

  function applySiteTheme(monaco) {
    const styles = getComputedStyle(document.documentElement);
    const hex = function (name, fallback) { return cssHex(styles, name, fallback); };

    const surface = hex('--surface', '11141b');
    const elevated = hex('--surface-elevated', '181c26');
    const text = hex('--text', 'eceff4');
    const secondary = hex('--text-secondary', '9ea8b8');
    const muted = hex('--text-muted', '7d8799');
    const accent = hex('--accent', '4f8ef7');
    const kw = hex('--tok-kw', accent);
    const type = hex('--tok-type', secondary);
    const str = hex('--tok-str', text);
    const num = hex('--tok-num', text);
    const comment = hex('--tok-comment', muted);
    const anno = hex('--tok-anno', text);

    monaco.editor.defineTheme('java-academy-site', {
      base: isLightHex(surface) ? 'vs' : 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: text, background: surface },
        { token: 'comment', foreground: comment },
        { token: 'keyword', foreground: kw },
        { token: 'type', foreground: type },
        { token: 'type.identifier', foreground: type },
        { token: 'string', foreground: str },
        { token: 'string.escape', foreground: num },
        { token: 'number', foreground: num },
        { token: 'number.float', foreground: num },
        { token: 'annotation', foreground: anno },
        { token: 'operator', foreground: secondary },
        { token: 'delimiter', foreground: muted },
        { token: 'identifier', foreground: text }
      ],
      colors: {
        'editor.background': '#' + surface,
        'editor.foreground': '#' + text,
        'editor.lineHighlightBackground': '#' + elevated,
        'editor.lineHighlightBorder': '#00000000',
        'editorLineNumber.foreground': '#' + muted + '80',
        'editorLineNumber.activeForeground': '#' + secondary,
        'editorCursor.foreground': '#' + accent,
        'editor.selectionBackground': '#' + accent + '33',
        'editor.inactiveSelectionBackground': '#' + text + '12',
        'editorIndentGuide.background1': '#' + text + '0c',
        'editorIndentGuide.activeBackground1': '#' + text + '1e',
        'editorSuggestWidget.background': '#' + elevated,
        'editorSuggestWidget.border': '#' + text + '1c',
        'editorSuggestWidget.selectedBackground': '#' + accent + '29',
        'editorSuggestWidget.foreground': '#' + text,
        'editorSuggestWidget.highlightForeground': '#' + accent,
        'editorWidget.background': '#' + elevated,
        'editorWidget.border': '#' + text + '1c',
        'scrollbarSlider.background': '#' + text + '14',
        'scrollbarSlider.hoverBackground': '#' + text + '24'
      }
    });

    monaco.editor.setTheme('java-academy-site');
  }

  const JAVA_STD_MEMBERS = {
    System: [
      { label: 'out.println', kind: 'Method', insertText: 'out.println(${1});', detail: 'void — affiche une ligne', snippet: true },
      { label: 'out.print', kind: 'Method', insertText: 'out.print(${1});', detail: 'void — affiche sans retour à la ligne', snippet: true },
      { label: 'out.printf', kind: 'Method', insertText: 'out.printf("${1:%s%n}", ${2});', detail: 'PrintStream — affichage formaté', snippet: true },
      { label: 'err.println', kind: 'Method', insertText: 'err.println(${1});', detail: 'void — affiche sur stderr', snippet: true },
      { label: 'in', kind: 'Field', insertText: 'in', detail: 'InputStream — entrée standard' },
      { label: 'currentTimeMillis', kind: 'Method', insertText: 'currentTimeMillis()', detail: 'long — temps en ms' }
    ],
    Scanner: [
      { label: 'nextLine', kind: 'Method', insertText: 'nextLine()', detail: 'String — lit toute la ligne' },
      { label: 'nextInt', kind: 'Method', insertText: 'nextInt()', detail: 'int — lit un entier' },
      { label: 'nextDouble', kind: 'Method', insertText: 'nextDouble()', detail: 'double — lit un réel' },
      { label: 'next', kind: 'Method', insertText: 'next()', detail: 'String — lit le prochain mot' },
      { label: 'hasNext', kind: 'Method', insertText: 'hasNext()', detail: 'boolean' },
      { label: 'hasNextLine', kind: 'Method', insertText: 'hasNextLine()', detail: 'boolean' },
      { label: 'hasNextInt', kind: 'Method', insertText: 'hasNextInt()', detail: 'boolean' },
      { label: 'close', kind: 'Method', insertText: 'close()', detail: 'void — ferme le scanner' }
    ],
    String: [
      { label: 'length', kind: 'Method', insertText: 'length()', detail: 'int — nombre de caractères' },
      { label: 'equals', kind: 'Method', insertText: 'equals(${1:autre})', detail: 'boolean — comparaison de contenu', snippet: true },
      { label: 'equalsIgnoreCase', kind: 'Method', insertText: 'equalsIgnoreCase(${1:autre})', detail: 'boolean', snippet: true },
      { label: 'substring', kind: 'Method', insertText: 'substring(${1:debut}, ${2:fin})', detail: 'String', snippet: true },
      { label: 'split', kind: 'Method', insertText: 'split("${1:,}")', detail: 'String[]', snippet: true },
      { label: 'trim', kind: 'Method', insertText: 'trim()', detail: 'String — supprime les espaces' },
      { label: 'toLowerCase', kind: 'Method', insertText: 'toLowerCase()', detail: 'String' },
      { label: 'toUpperCase', kind: 'Method', insertText: 'toUpperCase()', detail: 'String' },
      { label: 'contains', kind: 'Method', insertText: 'contains(${1:s})', detail: 'boolean', snippet: true },
      { label: 'startsWith', kind: 'Method', insertText: 'startsWith(${1:prefix})', detail: 'boolean', snippet: true },
      { label: 'endsWith', kind: 'Method', insertText: 'endsWith(${1:suffix})', detail: 'boolean', snippet: true },
      { label: 'charAt', kind: 'Method', insertText: 'charAt(${1:0})', detail: 'char', snippet: true },
      { label: 'isEmpty', kind: 'Method', insertText: 'isEmpty()', detail: 'boolean' },
      { label: 'replace', kind: 'Method', insertText: 'replace(${1:a}, ${2:b})', detail: 'String', snippet: true }
    ],
    List: [
      { label: 'add', kind: 'Method', insertText: 'add(${1:element})', detail: 'boolean — ajoute un élément', snippet: true },
      { label: 'get', kind: 'Method', insertText: 'get(${1:index})', detail: 'E — récupère par indice', snippet: true },
      { label: 'set', kind: 'Method', insertText: 'set(${1:index}, ${2:element})', detail: 'E', snippet: true },
      { label: 'remove', kind: 'Method', insertText: 'remove(${1:index})', detail: 'E', snippet: true },
      { label: 'size', kind: 'Method', insertText: 'size()', detail: 'int — taille de la liste' },
      { label: 'isEmpty', kind: 'Method', insertText: 'isEmpty()', detail: 'boolean' },
      { label: 'contains', kind: 'Method', insertText: 'contains(${1:o})', detail: 'boolean', snippet: true },
      { label: 'clear', kind: 'Method', insertText: 'clear()', detail: 'void' },
      { label: 'stream', kind: 'Method', insertText: 'stream()', detail: 'Stream<E>' },
      { label: 'forEach', kind: 'Method', insertText: 'forEach(${1:x} -> ${2})', detail: 'void', snippet: true }
    ],
    Map: [
      { label: 'put', kind: 'Method', insertText: 'put(${1:cle}, ${2:valeur})', detail: 'V — associe clé → valeur', snippet: true },
      { label: 'get', kind: 'Method', insertText: 'get(${1:cle})', detail: 'V', snippet: true },
      { label: 'getOrDefault', kind: 'Method', insertText: 'getOrDefault(${1:cle}, ${2:defaut})', detail: 'V', snippet: true },
      { label: 'containsKey', kind: 'Method', insertText: 'containsKey(${1:cle})', detail: 'boolean', snippet: true },
      { label: 'remove', kind: 'Method', insertText: 'remove(${1:cle})', detail: 'V', snippet: true },
      { label: 'size', kind: 'Method', insertText: 'size()', detail: 'int' },
      { label: 'keySet', kind: 'Method', insertText: 'keySet()', detail: 'Set<K>' },
      { label: 'values', kind: 'Method', insertText: 'values()', detail: 'Collection<V>' },
      { label: 'entrySet', kind: 'Method', insertText: 'entrySet()', detail: 'Set<Map.Entry<K,V>>' }
    ],
    Set: [
      { label: 'add', kind: 'Method', insertText: 'add(${1:element})', detail: 'boolean', snippet: true },
      { label: 'contains', kind: 'Method', insertText: 'contains(${1:element})', detail: 'boolean', snippet: true },
      { label: 'remove', kind: 'Method', insertText: 'remove(${1:element})', detail: 'boolean', snippet: true },
      { label: 'size', kind: 'Method', insertText: 'size()', detail: 'int' },
      { label: 'isEmpty', kind: 'Method', insertText: 'isEmpty()', detail: 'boolean' }
    ],
    StringBuilder: [
      { label: 'append', kind: 'Method', insertText: 'append(${1:texte})', detail: 'StringBuilder', snippet: true },
      { label: 'toString', kind: 'Method', insertText: 'toString()', detail: 'String' },
      { label: 'length', kind: 'Method', insertText: 'length()', detail: 'int' },
      { label: 'reverse', kind: 'Method', insertText: 'reverse()', detail: 'StringBuilder' }
    ],
    Math: [
      { label: 'max', kind: 'Method', insertText: 'max(${1:a}, ${2:b})', detail: 'maximum', snippet: true },
      { label: 'min', kind: 'Method', insertText: 'min(${1:a}, ${2:b})', detail: 'minimum', snippet: true },
      { label: 'abs', kind: 'Method', insertText: 'abs(${1:x})', detail: 'valeur absolue', snippet: true },
      { label: 'pow', kind: 'Method', insertText: 'pow(${1:a}, ${2:b})', detail: 'double — puissance', snippet: true },
      { label: 'sqrt', kind: 'Method', insertText: 'sqrt(${1:x})', detail: 'double — racine carrée', snippet: true },
      { label: 'round', kind: 'Method', insertText: 'round(${1:x})', detail: 'long — arrondi', snippet: true },
      { label: 'random', kind: 'Method', insertText: 'random()', detail: 'double — [0.0, 1.0[' },
      { label: 'PI', kind: 'Constant', insertText: 'PI', detail: 'double — 3.14159...' }
    ],
    Arrays: [
      { label: 'sort', kind: 'Method', insertText: 'sort(${1:tab})', detail: 'void — trie le tableau', snippet: true },
      { label: 'toString', kind: 'Method', insertText: 'toString(${1:tab})', detail: 'String', snippet: true },
      { label: 'asList', kind: 'Method', insertText: 'asList(${1:elements})', detail: 'List<T>', snippet: true },
      { label: 'copyOf', kind: 'Method', insertText: 'copyOf(${1:tab}, ${2:len})', detail: 'T[]', snippet: true }
    ]
  };
  JAVA_STD_MEMBERS.ArrayList = JAVA_STD_MEMBERS.List;
  JAVA_STD_MEMBERS.LinkedList = JAVA_STD_MEMBERS.List;
  JAVA_STD_MEMBERS.HashMap = JAVA_STD_MEMBERS.Map;
  JAVA_STD_MEMBERS.TreeMap = JAVA_STD_MEMBERS.Map;
  JAVA_STD_MEMBERS.LinkedHashMap = JAVA_STD_MEMBERS.Map;
  JAVA_STD_MEMBERS.HashSet = JAVA_STD_MEMBERS.Set;
  JAVA_STD_MEMBERS.TreeSet = JAVA_STD_MEMBERS.Set;

  const JAVA_RESERVED = new Set([
    'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue',
    'return', 'try', 'catch', 'finally', 'throw', 'throws', 'new', 'class', 'interface',
    'enum', 'extends', 'implements', 'package', 'import', 'public', 'private', 'protected',
    'static', 'final', 'abstract', 'void', 'true', 'false', 'null', 'this', 'super', 'instanceof'
  ]);

  function extractJavaSymbols(currentSource) {
    const vars = new Map();       // name -> type
    const methods = new Map();    // name -> { ret, params, owner }
    const classes = new Set();
    const classMembers = new Map(); // ClassName -> [{ label, kind, insertText, detail, snippet }]

    const sources = [{ code: currentSource, isCurrent: true }];
    if (JA.state && Array.isArray(JA.state.files)) {
      JA.state.files.forEach(function (f) {
        if (f && typeof f.content === 'string' && f.content !== currentSource) {
          sources.push({ code: f.content, isCurrent: false });
        }
      });
    }

    sources.forEach(function (entry) {
      // Retire commentaires et chaînes pour éviter les faux positifs
      const clean = entry.code
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/\/\/[^\n]*/g, ' ')
        .replace(/"(?:\\.|[^"\\])*"/g, '""');

      // 1. Classes / interfaces / enums / records
      let currentClass = null;
      const clsRe = /\b(?:class|interface|enum|record)\s+([A-Z][A-Za-z0-9_]*)\b/g;
      let m;
      while ((m = clsRe.exec(clean)) !== null) {
        classes.add(m[1]);
        if (!currentClass) currentClass = m[1];
        if (!classMembers.has(m[1])) classMembers.set(m[1], []);
      }

      // 2. Méthodes : [modifiers] ReturnType name(params) {
      const methRe = /\b(?:public|private|protected|static|final|synchronized|abstract|\s)*([A-Za-z_][A-Za-z0-9_<>\[\], ?]*)\s+([a-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:throws\s+[A-Za-z0-9_,\s]+)?\{/g;
      while ((m = methRe.exec(clean)) !== null) {
        const ret = m[1].trim();
        const name = m[2];
        const rawParams = m[3].trim();
        if (JAVA_RESERVED.has(name) || JAVA_RESERVED.has(ret)) continue;
        const paramNames = rawParams
          ? rawParams.split(',').map(function (p) {
              const parts = p.trim().split(/\s+/);
              return parts[parts.length - 1] || 'arg';
            })
          : [];
        const snippetArgs = paramNames.map(function (pn, idx) {
          return '${' + (idx + 1) + ':' + pn + '}';
        }).join(', ');
        const insertText = name + '(' + snippetArgs + ')';
        const detail = ret + ' ' + name + '(' + rawParams + ')';

        if (!methods.has(name)) {
          methods.set(name, { label: name, insertText: insertText, detail: detail, snippet: paramNames.length > 0 });
        }
        if (currentClass && classMembers.has(currentClass)) {
          classMembers.get(currentClass).push({
            label: name,
            kind: 'Method',
            insertText: insertText,
            detail: detail,
            snippet: paramNames.length > 0
          });
        }

        // Paramètres de méthode dans le fichier courant -> variables locales
        if (entry.isCurrent && rawParams) {
          rawParams.split(',').forEach(function (p) {
            const pm = p.trim().match(/^(?:final\s+)?([A-Za-z_][A-Za-z0-9_<>\[\].]*)\s+([a-zA-Z_][A-Za-z0-9_]*)$/);
            if (pm && !JAVA_RESERVED.has(pm[2])) {
              vars.set(pm[2], pm[1].replace(/<.*>/, ''));
            }
          });
        }
      }

      // 3. Variables locales et attributs (dans le fichier courant)
      if (entry.isCurrent) {
        const varRe = /\b(?:final\s+)?([A-Z][A-Za-z0-9_]*(?:<[^;{}()]*>)?(?:\[\])?|int|long|double|float|boolean|char|byte|short|var)\s+([a-z_][A-Za-z0-9_]*)\s*(?:=|;|,|\))/g;
        while ((m = varRe.exec(clean)) !== null) {
          const type = m[1].replace(/<.*>/, '').replace(/\[\]$/, '');
          const name = m[2];
          if (!JAVA_RESERVED.has(name) && !methods.has(name)) {
            vars.set(name, type);
          }
        }
      }
    });

    return { vars: vars, methods: methods, classes: classes, classMembers: classMembers };
  }

  function registerJavaCompletions(monaco) {
    monaco.languages.registerCompletionItemProvider('java', {
      triggerCharacters: ['.', '@'],
      provideCompletionItems: function (model, position) {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };
        const fullText = model.getValue();
        const symbols = extractJavaSymbols(fullText);

        // Détection d'accès membre : "identifiant." avant le curseur
        const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
        const dotMatch = linePrefix.match(/([A-Za-z_][A-Za-z0-9_]*)\.\w*$/);
        if (dotMatch) {
          const target = dotMatch[1];
          const resolvedType = symbols.vars.get(target) || target;
          const memberList = symbols.classMembers.get(resolvedType) || JAVA_STD_MEMBERS[resolvedType] || [];
          if (memberList.length) {
            return {
              suggestions: memberList.map(function (item) {
                return {
                  label: item.label,
                  kind: monaco.languages.CompletionItemKind[item.kind] || monaco.languages.CompletionItemKind.Method,
                  insertText: item.insertText,
                  insertTextRules: item.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
                  detail: item.detail,
                  sortText: '0_' + item.label,
                  range: range
                };
              })
            };
          }
        }

        const suggestions = [];
        const seen = new Set();

        // 1. Variables déclarées dans le fichier
        symbols.vars.forEach(function (type, name) {
          if (seen.has(name)) return;
          seen.add(name);
          suggestions.push({
            label: name,
            kind: monaco.languages.CompletionItemKind.Variable,
            insertText: name,
            detail: type + ' (variable)',
            sortText: '0_var_' + name,
            range: range
          });
        });

        // 2. Méthodes déclarées dans le projet
        symbols.methods.forEach(function (m, name) {
          if (seen.has(name)) return;
          seen.add(name);
          suggestions.push({
            label: m.label,
            kind: monaco.languages.CompletionItemKind.Method,
            insertText: m.insertText,
            insertTextRules: m.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
            detail: m.detail,
            sortText: '0_meth_' + name,
            range: range
          });
        });

        // 3. Classes déclarées dans le projet
        symbols.classes.forEach(function (cls) {
          if (seen.has(cls)) return;
          seen.add(cls);
          suggestions.push({
            label: cls,
            kind: monaco.languages.CompletionItemKind.Class,
            insertText: cls,
            detail: 'Classe du projet',
            sortText: '0_cls_' + cls,
            range: range
          });
        });

        // 4. Snippets et mots-clés Java standard
        JAVA_COMPLETIONS.forEach(function (item) {
          suggestions.push({
            label: item.label,
            kind: monaco.languages.CompletionItemKind[item.kind] || monaco.languages.CompletionItemKind.Text,
            insertText: item.insertText,
            insertTextRules: item.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
            detail: item.detail,
            sortText: '1_' + item.label,
            range: range
          });
        });

        return { suggestions: suggestions };
      }
    });
  }

  function transformLines(value, selStart, selEnd, mode) {
    const startLineStart = value.lastIndexOf('\n', selStart - 1) + 1;
    let endIdx = selEnd;
    if (endIdx > selStart && value.charAt(endIdx - 1) === '\n') endIdx--;
    let endLineEnd = value.indexOf('\n', endIdx);
    if (endLineEnd === -1) endLineEnd = value.length;

    const block = value.slice(startLineStart, endLineEnd);
    const lines = block.split('\n');
    let deltaFirst = 0;
    const newLines = lines.map(function (line, i) {
      if (mode === 'indent') {
        if (i === 0) deltaFirst += 4;
        return '    ' + line;
      }
      const m = (line.match(/^ {1,4}/) || [''])[0].length;
      if (i === 0) deltaFirst -= m;
      return line.slice(m);
    });
    const newBlock = newLines.join('\n');
    const newValue = value.slice(0, startLineStart) + newBlock + value.slice(endLineEnd);
    const newStart = selStart === selEnd ? Math.max(startLineStart, selStart + deltaFirst) : startLineStart;
    const newEnd = selStart === selEnd ? newStart : startLineStart + newBlock.length;
    return { value: newValue, selStart: newStart, selEnd: newEnd };
  }

  JA.initCodeEditor = function (opts) {
    const container = opts.container;
    const fallbackWrap = opts.fallbackWrap;
    const textarea = opts.textarea;
    const gutter = opts.gutter;
    const onChange = opts.onChange || function () {};
    const onCursor = opts.onCursor || function () {};
    const onRun = opts.onRun || function () {};

    let monacoApi = null;
    let monacoEditor = null;
    let suppressChange = false;

    function updateGutter() {
      if (!textarea || !gutter) return;
      const lineCount = Math.min(textarea.value.split('\n').length, 5000);
      let nums = '';
      for (let i = 1; i <= lineCount; i++) nums += i + (i < lineCount ? '\n' : '');
      gutter.textContent = nums;
      gutter.scrollTop = textarea.scrollTop;
    }

    function updateCursorFromTextarea() {
      if (!textarea) return;
      const pos = textarea.selectionStart || 0;
      const before = textarea.value.slice(0, pos);
      const lines = before.split('\n');
      onCursor(lines.length, lines[lines.length - 1].length + 1);
    }

    // Fallback textarea listeners (aussi actifs si un script modifie #code-editor)
    if (textarea) {
      textarea.addEventListener('input', function () {
        updateGutter();
        updateCursorFromTextarea();
        if (monacoEditor && !suppressChange && monacoEditor.getValue() !== textarea.value) {
          suppressChange = true;
          monacoEditor.setValue(textarea.value);
          suppressChange = false;
        }
        onChange(textarea.value);
      });

      textarea.addEventListener('scroll', function () {
        if (gutter) gutter.scrollTop = textarea.scrollTop;
      }, { passive: true });

      textarea.addEventListener('keydown', function (event) {
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          const res = transformLines(textarea.value, textarea.selectionStart, textarea.selectionEnd, event.shiftKey ? 'unindent' : 'indent');
          textarea.value = res.value;
          textarea.selectionStart = res.selStart;
          textarea.selectionEnd = res.selEnd;
          updateGutter();
          onChange(textarea.value);
          return;
        }
        if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          if (start !== end) return;
          const before = textarea.value.slice(0, start);
          const lineStart = before.lastIndexOf('\n') + 1;
          const line = before.slice(lineStart);
          const indent = (line.match(/^[ \t]*/) || [''])[0];
          let ins = '\n' + indent;
          if (/[{(]\s*$/.test(line)) ins += '    ';
          event.preventDefault();
          textarea.setRangeText(ins, start, end, 'end');
          updateGutter();
          onChange(textarea.value);
        }
      });

      ['keyup', 'click', 'select', 'focus'].forEach(function (evt) {
        textarea.addEventListener(evt, updateCursorFromTextarea);
      });
    }

    const controller = {
      isMonaco: function () { return !!monacoEditor; },
      getValue: function () {
        if (monacoEditor) return monacoEditor.getValue();
        return textarea ? textarea.value : '';
      },
      setValue: function (val, filePath) {
        const text = val == null ? '' : String(val);
        suppressChange = true;
        if (textarea) {
          textarea.value = text;
          updateGutter();
        }
        if (monacoEditor && monacoApi) {
          const model = monacoEditor.getModel();
          if (model) {
            const lang = languageForFile(filePath);
            if (model.getLanguageId() !== lang) {
              monacoApi.editor.setModelLanguage(model, lang);
            }
            if (model.getValue() !== text) {
              model.setValue(text);
            }
          } else {
            monacoEditor.setValue(text);
          }
          monacoEditor.setScrollTop(0);
        }
        suppressChange = false;
      },
      focus: function () {
        if (monacoEditor) monacoEditor.focus();
        else if (textarea) textarea.focus();
      },
      layout: function () {
        if (monacoEditor) monacoEditor.layout();
        updateGutter();
      },
      setTheme: function () {
        if (monacoApi) applySiteTheme(monacoApi);
      },
      setTypography: function () {
        if (!monacoEditor || !monacoApi) return;
        const spec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', monospace", ligatures: false };
        const size = (JA.state && JA.state.editorFontSize) || 13;
        monacoEditor.updateOptions({
          fontFamily: spec.stack,
          fontSize: size,
          lineHeight: Math.round(size * 1.65),
          fontLigatures: !!spec.ligatures
        });
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function () {
            monacoApi.editor.remeasureFonts();
            monacoEditor.layout();
          });
        } else {
          monacoApi.editor.remeasureFonts();
        }
      },
      updateGutter: updateGutter
    };

    function showFallback() {
      if (container) container.classList.add('hidden');
      if (fallbackWrap) fallbackWrap.classList.remove('hidden');
      updateGutter();
    }

    // Commence en fallback immédiatement pour une réactivité instantanée
    showFallback();
    if (opts.initialValue != null) {
      controller.setValue(opts.initialValue, opts.initialFile);
    }

    if (typeof window.require === 'function' && container) {
      const timer = setTimeout(function () { /* garde fallback si CDN lent */ }, 4500);
      try {
        window.require.config({
          paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' }
        });
        window.require(['vs/editor/editor.main'], function (monaco) {
          clearTimeout(timer);
          monacoApi = monaco;
          applySiteTheme(monaco);
          registerJavaCompletions(monaco);

          if (fallbackWrap) fallbackWrap.classList.add('hidden');
          container.classList.remove('hidden');

          const currentText = textarea ? textarea.value : (opts.initialValue || '');
          const activeFile = JA.state ? JA.state.activeTab : (opts.initialFile || 'Main.java');
          const fontSpec = JA.getMonoFontSpec ? JA.getMonoFontSpec() : { stack: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace", ligatures: false };
          const fontSize = (JA.state && JA.state.editorFontSize) || 13;

          monacoEditor = monaco.editor.create(container, {
            value: currentText,
            language: languageForFile(activeFile),
            theme: 'java-academy-site',
            fontFamily: fontSpec.stack,
            fontSize: fontSize,
            lineHeight: Math.round(fontSize * 1.65),
            fontLigatures: !!fontSpec.ligatures,
            tabSize: 4,
            insertSpaces: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            renderLineHighlight: 'line',
            overviewRulerLanes: 0,
            hideCursorInOverviewRuler: true,
            overviewRulerBorder: false,
            padding: { top: 14, bottom: 14 },
            lineNumbers: 'on',
            lineNumbersMinChars: 4,
            lineDecorationsWidth: 12,
            glyphMargin: false,
            folding: true,
            bracketPairColorization: { enabled: true },
            autoClosingBrackets: 'always',
            autoClosingQuotes: 'always',
            suggestOnTriggerCharacters: true,
            quickSuggestions: { other: true, comments: false, strings: false },
            wordBasedSuggestions: 'currentDocument',
            automaticLayout: true,
            scrollbar: {
              verticalScrollbarSize: 6,
              horizontalScrollbarSize: 6
            }
          });

          monacoEditor.onDidChangeModelContent(function () {
            if (suppressChange) return;
            const val = monacoEditor.getValue();
            if (textarea) textarea.value = val;
            onChange(val);
          });

          monacoEditor.onDidChangeCursorPosition(function (e) {
            if (e && e.position) {
              onCursor(e.position.lineNumber, e.position.column);
            }
          });

          monacoEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () {
            onRun();
          });

          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () {
              monaco.editor.remeasureFonts();
              monacoEditor.layout();
            });
          }
        }, function () {
          clearTimeout(timer);
          showFallback();
        });
      } catch (_e) {
        clearTimeout(timer);
        showFallback();
      }
    }

    return controller;
  };
})(window.JA = window.JA || {});
