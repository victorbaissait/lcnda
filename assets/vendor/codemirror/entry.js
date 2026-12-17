// LCNDA — CodeMirror 6 en un seul fichier (window.LCNDA_CM), chargé à la demande par assets/js/heritage-site-web-cm.js
import * as state from '@codemirror/state';
import * as view from '@codemirror/view';
import * as commands from '@codemirror/commands';
import * as language from '@codemirror/language';
import * as autocomplete from '@codemirror/autocomplete';
import * as search from '@codemirror/search';
import * as lint from '@codemirror/lint';
import * as langHtml from '@codemirror/lang-html';
import * as langCss from '@codemirror/lang-css';
import * as langJs from '@codemirror/lang-javascript';
import * as langMarkdown from '@codemirror/lang-markdown';
import * as highlight from '@lezer/highlight';
(typeof window !== 'undefined' ? window : globalThis).LCNDA_CM = {state, view, commands, language, autocomplete, search, lint, langHtml, langCss, langJs, langMarkdown, highlight, version: '6'};
