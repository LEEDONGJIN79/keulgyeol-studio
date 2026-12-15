// 앱스크립트를 흉내 내는 시험대. 구글에 연결하지 않고, 지어낸 학생으로만 시험한다.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), http = require('http');
const DIR = path.join(__dirname, '..', '앱스크립트');
const any = own => new Proxy(own, { get: (t, k, r) => k in t ? t[k] : typeof k === 'symbol' || k === 'then' ? undefined : () => r });
class Sheet {
  constructor(name) { this.name = name; this.d = []; this.max = 1000; this.id = Math.floor(Math.random() * 1e6); }
  get api() {
    if (this._api) return this._api;
    const s = this, cell = (r, c) => (s.d[r - 1] || [])[c - 1] ?? '';
    return this._api = any({
      getName: () => s.name, getSheetId: () => s.id, getMaxRows: () => s.max, insertRowsAfter: (_, n) => { s.max += n; },
      getLastRow: () => { for (let i = s.d.length; i; i--) if ((s.d[i - 1] || []).some(v => v !== '' && v != null)) return i; return 0; },
      getLastColumn: () => Math.max(0, ...s.d.map(r => r.length)), clear: () => { s.d = []; return s.api; }, appendRow: v => { const at = s.api.getLastRow() + 1; if (at > s.max) s.max = at; s.d[at - 1] = v.slice(); return s.api; },
      getRange: (r, c, nr = 1, nc = 1) => {
        if (typeof r === 'string') return any({});
        if (r + nr - 1 > s.max) throw Error('범위가 시트 밖입니다');
        const self = any({
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => cell(r + i, c + j))), getValue: () => cell(r, c),
          setValues: v => { if (v.length !== nr || v.some(x => x.length !== nc)) throw Error('행과 열 수가 맞지 않습니다'); v.forEach((row, i) => row.forEach((x, j) => { if (typeof x === 'string' && x.length > 50000) throw Error('셀은 5만 자까지입니다'); (s.d[r + i - 1] = s.d[r + i - 1] || [])[c + j - 1] = x; })); return self; },
          setValue: v => { self.setValues([[v]]); return self; } });
        return self;
      } });
  }
}
function world() {
  const props = {}, books = {}, docs = {}, cache = {};
  const book = id => { const b = books[id] = { id, sheets: [] }; return b.api = any({ getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id + '/edit', getSheets: () => b.sheets.map(s => s.api), getSheetByName: n => (b.sheets.find(s => s.name === n) || {}).api || null, insertSheet: n => { const s = new Sheet(n); b.sheets.push(s); return s.api; } }); };
  const active = book('master'), bytes = b => [...b].map(x => x > 127 ? x - 256 : x);
  const ctx = {
    console, SpreadsheetApp: any({ openById: id => { if (!books[id]) throw Error('시트 없음'); return books[id].api; }, getActiveSpreadsheet: () => active, create: () => book('b' + Object.keys(books).length), flush() {}, BorderStyle: {} }),
    DocumentApp: any({ create: t => { const id = 'doc' + Object.keys(docs).length; docs[id] = t; return any({ getId: () => id, getUrl: () => 'https://docs.google.com/document/d/' + id, getBody: () => any({}) }); }, openById: () => any({ getBody: () => any({}) }), ParagraphHeading: {}, HorizontalAlignment: {} }),
    DriveApp: any({ getFileById: () => any({}), getFolderById: () => any({}), Access: {}, Permission: {} }), LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k in props ? props[k] : null, setProperty: (k, v) => { if (Buffer.byteLength(v) > 9216) throw Error('속성값이 너무 큽니다'); props[k] = String(v); }, deleteProperty: k => delete props[k] }) },
    ScriptApp: any({ getService: () => ({ getUrl: () => '' }) }), UrlFetchApp: any({ fetch: () => { throw Error('시험에서는 연결하지 않음'); } }), Session: any({}), CacheService: { getScriptCache: () => ({ get: k => k in cache ? cache[k] : null, put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) }, Drive: any({}), ContentService: any({}),
    Utilities: { sleep() {}, Charset: { UTF_8: 1 }, getUuid: () => crypto.randomUUID(), computeHmacSha256Signature: (m, k) => bytes(crypto.createHmac('sha256', k).update(m, 'utf8').digest()), base64EncodeWebSafe: s => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), base64DecodeWebSafe: s => [...Buffer.from(s, 'base64')], newBlob: b => ({ getDataAsString: () => Buffer.from(b).toString('utf8') }), formatDate: d => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') },
    HtmlService: { createHtmlOutputFromFile: f => ({ getContent: () => fs.readFileSync(path.join(DIR, f + '.html'), 'utf8') }) } };
  vm.createContext(ctx);
  for (const f of ['Code.js', 'Feedback.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  ctx.resolveWebAppBaseUrl_ = () => 'http://localhost:8900/'; ctx.ensureAllDriveDashboardHtmlFiles_ = ctx.ensureWongojiSheetThemeApplied_ = ctx.syncMasterAssignmentsSheet_ = () => {};
  book('result');
  const a = { aid: 'a1', name: '학교 도서관을 바꾸는 제안', questions: [{ title: '도서관에서 바꾸고 싶은 점을 근거와 함께 쓰시오.', guide: '300자 안팎' }, { title: '바뀐 뒤의 모습을 쓰시오.', guide: '' }], resultSheetId: 'result', studentFolderId: 'f', parentFolderId: 'p', writingAllowed: true, requireFullscreen: false, blockExternalPaste: false, createdAt: '2026-12-13 09:00:00' };
  props.ASSIGNMENT_ITEM_a1 = JSON.stringify(a); props.ASSIGNMENT_IDS_V2 = JSON.stringify(['a1']); props.ACTIVE_ASSIGNMENT_ID_V2 = 'a1'; props.TEACHER_PIN_V2 = 'x';
  return { ctx, props, books, cache, token: ctx.createTeacherToken_(), call: (fn, ...args) => { if (/_$/.test(fn)) throw Error('비공개 함수'); const r = ctx[fn](...JSON.parse(JSON.stringify(args))); return r === undefined ? null : JSON.parse(JSON.stringify(r)); } };
}
module.exports = { world };
if (require.main === module) {
  const w = world();
  const render = (f, boot) => fs.readFileSync(path.join(DIR, f + '.html'), 'utf8').replace(/<\?!= include_\('(\w+)'\) \?>/g, (_, n) => fs.readFileSync(path.join(DIR, n + '.html'), 'utf8')).replace('<?!= bootJson ?>', () => JSON.stringify(boot))
    .replace('<?!= i18n ?>', () => { const L = process.env.GG_LANG; return L && L !== 'ko' ? '<script>window.GG_LANG=' + JSON.stringify(L) + ';window.GG_COLLECT=1;</script>' + fs.readFileSync(path.join(DIR, 'lang_keys.html'), 'utf8') + fs.readFileSync(path.join(DIR, 'lang_' + L + '.html'), 'utf8') + fs.readFileSync(path.join(DIR, 'i18n.html'), 'utf8') : ''; })
    .replace('<head>', `<head><meta name="viewport" content="width=device-width, initial-scale=1"><script>window.google={script:{run:(function mk(ok,no){return new Proxy({},{get:(_,k)=>k==='withSuccessHandler'?f=>mk(f,no):k==='withFailureHandler'?f=>mk(ok,f):(...a)=>{fetch('/run',{method:'POST',body:JSON.stringify([k,a])}).then(r=>r.json()).then(r=>r.x?(no||console.error)(Error(r.x)):ok&&ok(r.r),e=>no&&no(e))}})})()}}</script>`);
  http.createServer((q, s) => {
    const u = new URL(q.url, 'http://localhost');
    if (q.method === 'POST') { let b = ''; q.on('data', d => b += d).on('end', () => { let out; try { const [f, a] = JSON.parse(b); out = { r: w.call(f, ...a) }; } catch (e) { out = { x: String(e.stack) }; } s.setHeader('Content-Type', 'application/json'); s.end(JSON.stringify(out)); }); return; }
    s.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (u.searchParams.get('mode') === 'teacher') return s.end(render('dashboard', { hasPin: true, theme: w.ctx.uiTheme_(), autoTeacherToken: w.token, initialAid: 'a1', webAppBaseUrl: 'http://localhost:8900/' }));
    const a = JSON.parse(w.props.ASSIGNMENT_ITEM_a1);
    s.end(render('index', { configured: true, aid: 'a1', assignmentName: a.name, questions: a.questions, writingAllowed: a.writingAllowed, blockExternalPaste: false, requireFullscreen: false, teacherUrl: '' }));
  }).listen(8900, '127.0.0.1');
}
