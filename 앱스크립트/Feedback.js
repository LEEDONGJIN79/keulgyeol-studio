/**
 * 글결 스튜디오 v2 — 피드백 · 채점 · 글 버전 · 글쓰기 과정 기록
 *
 * AI는 여기서 부르지 않습니다. 선생님 컴퓨터의 [글결 AI 도우미]가 이름을 가린 글만 AI에 보내고,
 * 이 파일은 선생님이 확인한 결과를 점검 스프레드시트의 숨긴 탭에 저장합니다.
 */

const FEEDBACK_TAB = '_피드백';       // key, status, metaJson, feedbackJson, historyJson
const VERSION_TAB = '_글버전';        // key, no, at, kind, answersJson
const TRACE_TAB = '_글쓰기과정';      // key, sid, seq, at, json
const SCORE_TAB = '채점결과';
const FEEDBACK_SETTINGS_KEY = '__settings__';
const PROP_FEEDBACK_HIDE = 'FEEDBACK_HIDE_WORDS_V1';
const FEEDBACK_MODES = ['glow', 'rubric', 'next', 'inline', 'question', 'logic', 'structure', 'language', 'reader', 'score'];
const FEEDBACK_PAIRS = ['strengths', 'growth', 'logic', 'structure', 'language', 'reader', 'inline'];
const CELL_MAX = 48000;

// ─────────────────────────────────────────────────────────
// 공통
// ─────────────────────────────────────────────────────────

/** dashboard.html과 index.html이 함께 쓰는 파일을 끼워 넣는다. */
function include_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function hiddenTab_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    try {
      sheet = ss.insertSheet(name);
    } catch (e) {
      // 같은 순간에 다른 학생의 저장이 먼저 만들었다
      Utilities.sleep(1500);
      sheet = SpreadsheetApp.openById(ss.getId()).getSheetByName(name);
      if (!sheet) throw e;
      return sheet;
    }
    sheet.getRange(1, 1, sheet.getMaxRows(), headers.length).setNumberFormat('@');
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.hideSheet();
  }
  return sheet;
}

function feedbackTab_(ss) { return hiddenTab_(ss, FEEDBACK_TAB, ['studentKey', 'status', 'metaJson', 'feedbackJson', 'historyJson']); }
function versionTab_(ss) { return hiddenTab_(ss, VERSION_TAB, ['studentKey', 'no', 'at', 'kind', 'answersJson']); }
function submitTab_(ss) { return hiddenTab_(ss, '_제출', ['studentKey', 'at', 'answersJson']); }
function traceTab_(ss) { return hiddenTab_(ss, TRACE_TAB, ['studentKey', 'sid', 'seq', 'at', 'json']); }

function parseJson_(raw, fallback) {
  try {
    const v = JSON.parse(String(raw || ''));
    return v === null || typeof v !== typeof fallback ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

function cut_(v, max) { return String(v === null || v === undefined ? '' : v).substring(0, max); }

function rowsOf_(sheet, cols) {
  return sheet && sheet.getLastRow() >= 2 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, cols).getValues() : [];
}

function appendText_(sheet, row) {
  const at = sheet.getLastRow() + 1;
  if (at > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 200);
  sheet.getRange(at, 1, 1, row.length).setNumberFormat('@').setValues([row]);
}

/** 교사 요청의 공통 앞부분. 인증과 과제를 확인하고 잠근 채로 일을 한다. */
/** 과제를 만든 선생님이거나, 이 과제에 초대받은 선생님이어야 한다. 누가 했는지는 WHO_에 남는다. */
let WHO_ = '';
function asTeacher_(token, aid, useLock, work) {
  const co = verifyTeacherToken_(token) ? null : coToken_(token);
  if (!verifyTeacherToken_(token) && !(co && co.aid === aid)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  WHO_ = co ? co.name : '';
  const assignment = getAssignmentById_(aid);
  if (!assignment) return { error: '해당 과제를 찾을 수 없습니다.' };
  const lock = useLock ? LockService.getScriptLock() : null;
  try {
    if (lock) lock.waitLock(20000);
    return work(assignment, SpreadsheetApp.openById(assignment.resultSheetId));
  } catch (e) {
    return { error: '처리하지 못했습니다: ' + String(e).substring(0, 160) };
  } finally {
    if (lock) lock.releaseLock();
  }
}

function readItems_(ss) {
  const map = {}, old = {};
  // 한 칸에 다 담지 못해 따로 옮겨 둔 지난 피드백
  rowsOf_(ss.getSheetByName('_지난피드백'), 2).forEach(function(r) { const h = parseJson_(r[1], null); if (r[0] && h) (old[String(r[0])] = old[String(r[0])] || []).push(h); });
  rowsOf_(ss.getSheetByName(FEEDBACK_TAB), 5).forEach(function(r, i) {
    const key = String(r[0]);
    if (!key || key === FEEDBACK_SETTINGS_KEY) return;
    const past = old[key] || [];
    map[key] = { row: i + 2, status: String(r[1]), meta: parseJson_(r[2], {}), feedback: parseJson_(r[3], {}), history: past.concat(parseJson_(r[4], [])), moved: past.length };
  });
  return map;
}

/** AI나 선생님이 읽은 바로 그 글. 돌려줄 때 '수정 전' 글로 남긴다. */
function readTextTab_(ss) { return hiddenTab_(ss, '_읽은글', ['studentKey', 'at', 'answersJson']); }
function keepReadText_(ss, key, answers) {
  const json = JSON.stringify(answers);
  if (json.length > CELL_MAX) return;
  const sheet = readTextTab_(ss), rows = rowsOf_(sheet, 1);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === key) { sheet.getRange(i + 2, 1, 1, 3).setValues([[key, formatNowKst_(), json]]); return; }
  }
  appendText_(sheet, [key, formatNowKst_(), json]);
}
function readTexts_(ss) {
  const map = {};
  rowsOf_(ss.getSheetByName('_읽은글'), 3).forEach(function(r) { const a = parseJson_(r[2], null); if (r[0] && Array.isArray(a)) map[String(r[0])] = a.map(String); });
  return map;
}

/** 돌려줄 내용이 하나라도 있는지 */
function hasFeedback_(fb) {
  return Object.keys(fb || {}).some(function(k) {
    const v = fb[k];
    if (k === 'teacher_note') return false;
    if (k === 'scores') return v.some(function(x) { return typeof x.score === 'number' || x.comment; });
    return Array.isArray(v) ? v.length > 0 : !!String(v || '').trim();
  });
}

/** 채점표의 열 이름. 문항이 다르면 같은 이름의 채점 요소라도 따로 둔다. */
function scoreNames_(scores) {
  const seen = {};
  return (scores || []).map(function(c) {
    const t = (c.q ? '문항' + c.q + ' ' : '') + c.name + ' (' + c.max + ')';
    seen[t] = (seen[t] || 0) + 1;
    return seen[t] > 1 ? t + ' #' + seen[t] : t;
  });
}

function writeItem_(ss, key, item) {
  const sheet = feedbackTab_(ss);
  const fb = JSON.stringify(item.feedback || {});
  if (fb.length > CELL_MAX) throw new Error('피드백이 너무 깁니다. 일부를 줄여 주세요.');
  const history = (item.history || []).slice(item.moved || 0);
  while (history.length && JSON.stringify(history).length > CELL_MAX) {
    // 지우지 않고 다른 탭으로 옮긴다
    appendText_(hiddenTab_(ss, '_지난피드백', ['studentKey', 'json']), [key, JSON.stringify(history.shift())]);
    item.moved = (item.moved || 0) + 1;
  }
  const row = [key, item.status, JSON.stringify(item.meta || {}), fb, JSON.stringify(history)];
  if (item.row) sheet.getRange(item.row, 1, 1, 5).setValues([row]);
  else { appendText_(sheet, row); item.row = sheet.getLastRow(); }
}

function readVersions_(ss, onlyKey) {
  const map = {};
  rowsOf_(ss.getSheetByName(VERSION_TAB), 5).forEach(function(r) {
    const key = String(r[0]);
    if (!key || (onlyKey && key !== onlyKey)) return;
    (map[key] = map[key] || []).push({ no: Number(r[1]), at: String(r[2]), answers: parseJson_(r[4], []) });
  });
  return map;
}

/** 마지막으로 보관한 글과 다를 때만 새 버전으로 남긴다. 예전 버전은 지우거나 고치지 않는다. */
function keepVersion_(ss, key, answers, kind, existing) {
  const list = existing || readVersions_(ss, key)[key] || [];
  const last = list[list.length - 1];
  const json = JSON.stringify(answers);
  if (last && JSON.stringify(last.answers) === json) return last.no;
  if (json.length > CELL_MAX) throw new Error('글이 너무 길어 버전을 보관하지 못했습니다.');
  const no = last ? last.no + 1 : 1;
  const at = formatNowKst_();
  appendText_(versionTab_(ss), [key, String(no), at, kind, json]);
  list.push({ no: no, at: at, answers: answers });
  return no;
}

function currentAnswers_(ss, assignment, onlyKey) {
  const n = normalizeQuestions_(assignment).length;
  const map = {};
  rowsOf_(ss.getSheetByName(RAW_DATA_TAB), DCOL_TOTAL).forEach(function(r) {
    const key = String(r[DCOL_KEY - 1]);
    if (!key || (onlyKey && key !== onlyKey)) return;
    map[key] = parseStudentAnswers_(r[DCOL_ANSWERS_JSON - 1], String(r[DCOL_CONTENT - 1] || ''), n);
  });
  return map;
}

function scoreTotal_(fb) {
  const rows = Array.isArray(fb.scores) ? fb.scores : [];
  if (!rows.length) return null;
  let got = 0, max = 0, empty = false;
  rows.forEach(function(r) { max += Number(r.max) || 0; if (typeof r.score === 'number') got += r.score; else empty = true; });
  return { got: Math.round(got * 10) / 10, max: max, empty: empty };
}

// ─────────────────────────────────────────────────────────
// 설정
// ─────────────────────────────────────────────────────────

function cleanFeedbackSettings_(s) {
  s = s || {};
  const modes = FEEDBACK_MODES.filter(function(m) { return Array.isArray(s.modes) && s.modes.indexOf(m) !== -1; });
  return {
    modes: modes.length ? modes : ['glow', 'next'],
    strength: [1, 2, 3].indexOf(Number(s.strength)) !== -1 ? Number(s.strength) : 2,
    tone: s.tone === 'plain' ? 'plain' : 'warm',
    grade: cut_(s.grade, 40), rubric: cut_(s.rubric, 12000), answerKey: cut_(s.answerKey, 12000), extra: cut_(s.extra, 2000),
    criteria: (Array.isArray(s.criteria) ? s.criteria : []).slice(0, 30).map(function(c) {
      return { name: cut_(c && c.name, 200).trim(), max: Math.max(0.5, Math.min(1000, Math.round((Number(c && c.max) || 5) * 2) / 2)), q: Math.max(0, Math.round(Number(c && c.q) || 0)), desc: cut_(c && c.desc, 1500), kind: c && c.kind === 'check' ? 'check' : 'points' };
    }).filter(function(c) { return c.name; }),
    anchors: (Array.isArray(s.anchors) ? s.anchors : []).slice(0, 3).map(function(x) { return { text: cut_(x && x.text, 3000).trim(), score: cut_(x && x.score, 800).trim() }; }).filter(function(x) { return x.text && x.score; }),
    double: s.double === true,
    showScore: s.showScore === true,
    revise: s.revise !== false
  };
}

function readFeedbackSettings_(ss) {
  const row = rowsOf_(ss.getSheetByName(FEEDBACK_TAB), 5).filter(function(r) { return String(r[0]) === FEEDBACK_SETTINGS_KEY; })[0];
  return cleanFeedbackSettings_(row ? parseJson_(row[3], {}) : {});
}

function getFeedbackSettings(teacherToken, aid) {
  return asTeacher_(teacherToken, aid, false, function(a, ss) {
    return { success: true, settings: readFeedbackSettings_(ss), hide: PropertiesService.getScriptProperties().getProperty(PROP_FEEDBACK_HIDE) || '' };
  });
}

function saveFeedbackSettings(teacherToken, aid, settings, hide) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    const clean = cleanFeedbackSettings_(settings);
    const json = JSON.stringify(clean);
    if (json.length > CELL_MAX) return { error: '채점 기준표와 모범답안, 기준 글이 너무 깁니다. 조금 줄여 주세요.' };
    const sheet = feedbackTab_(ss);
    let at = 0;
    rowsOf_(sheet, 1).forEach(function(r, i) { if (String(r[0]) === FEEDBACK_SETTINGS_KEY) at = i + 2; });
    const row = [FEEDBACK_SETTINGS_KEY, '', '', json, ''];
    if (at) sheet.getRange(at, 1, 1, 5).setValues([row]); else appendText_(sheet, row);
    PropertiesService.getScriptProperties().setProperty(PROP_FEEDBACK_HIDE, cut_(hide, 2500));
    return { success: true, settings: clean, hide: cut_(hide, 2500) };
  });
}

// ─────────────────────────────────────────────────────────
// 교사: 피드백 저장 · 돌려주기 · 고쳐 쓰기
// ─────────────────────────────────────────────────────────

function cleanFeedback_(b) {
  b = b || {};
  const out = { summary: cut_(b.summary, 4000), teacher_note: cut_(b.teacher_note, 3000) };
  FEEDBACK_PAIRS.forEach(function(k) {
    if (!Array.isArray(b[k])) return;
    // 문장별 댓글은 빨간펜 첨삭이라 수가 많고, 잘 쓴 곳(good)인지 손볼 곳(fix)인지가 붙는다
    out[k] = b[k].slice(0, k === 'inline' ? 40 : 20).map(function(x) {
      const row = { quote: cut_(x && x.quote, 800), comment: cut_(x && x.comment, 2500), ok: !(x && x.ok === false) };
      if (k === 'inline' && x && (x.kind === 'good' || x.kind === 'fix')) row.kind = x.kind;
      if (k === 'inline' && x && cut_(x.criterion, 200).trim()) row.criterion = cut_(x.criterion, 200).trim();   // 채점 기준표의 어느 항목 이야기인지
      return row;
    })
      .filter(function(x) { return x.comment.trim(); });
  });
  if (Array.isArray(b.rubric)) {
    out.rubric = b.rubric.slice(0, 30).map(function(x) { return { criterion: cut_(x && x.criterion, 300), level: cut_(x && x.level, 100), comment: cut_(x && x.comment, 2500) }; });
  }
  ['questions', 'next_steps'].forEach(function(k) {
    if (Array.isArray(b[k])) out[k] = b[k].slice(0, 20).map(function(x) { return cut_(x, 1500); }).filter(function(x) { return x.trim(); });
  });
  if (Array.isArray(b.scores)) {
    out.scores = b.scores.slice(0, 30).map(function(x) {
      const max = Math.max(0.5, Number(x && x.max) || 1);
      const v = x && x.score !== null && x.score !== '' && isFinite(Number(x.score)) ? Math.max(0, Math.min(max, Math.round(Number(x.score) * 10) / 10)) : null;
      // evidence: 판정에 쓴 답안의 구절들, met·unmet: 채운 조건과 채우지 못한 조건. 예전 피드백에는 없다
      const lines = function(k, n, len) { return (Array.isArray(x && x[k]) ? x[k] : []).slice(0, n).map(function(t) { return cut_(t, len).trim(); }).filter(Boolean); };
      const row = { name: cut_(x && x.name, 200), max: max, q: Number(x && x.q) || 0, score: v, quote: cut_(x && x.quote, 800), comment: cut_(x && x.comment, 2500), ok: !(x && x.ok === false) };
      ['evidence', 'met', 'unmet'].forEach(function(k) { const got = lines(k, k === 'evidence' ? 4 : 8, k === 'evidence' ? 800 : 400); if (got.length) row[k] = got; });
      return row;
    });
  }
  return out;
}

function getFeedbackDetail(teacherToken, aid, studentKey) {
  return asTeacher_(teacherToken, aid, false, function(a, ss) {
    const item = readItems_(ss)[studentKey] || null;
    if (item) delete item.row;
    return { success: true, item: item, versions: readVersions_(ss, studentKey)[studentKey] || [] };
  });
}

/** made가 있으면 AI가 새로 만든 초안, 없으면 선생님이 고친 것이다. */
function saveFeedbackItem(teacherToken, aid, studentKey, feedback, made) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    const nowText = currentAnswers_(ss, a, studentKey)[studentKey];
    if (!nowText) return { error: '학생을 찾을 수 없습니다.' };
    const item = readItems_(ss)[studentKey] || { status: '', meta: {}, feedback: {}, history: [] };
    if (made) {
      // 이미 돌려준 피드백은 지우지 않고 이전 기록으로 옮긴다
      if (item.status === 'returned') item.history.push({ feedback: item.feedback, returnedAt: item.meta.returnedAt || '', version: item.meta.version || 1, showScore: item.meta.showScore === true });
      item.status = 'draft';
      keepReadText_(ss, studentKey, Array.isArray(made.answers) ? made.answers.map(String) : nowText);
      item.meta.madeAt = formatNowKst_();
      item.meta.ai = cut_(made.ai, 80);
      item.meta.modes = FEEDBACK_MODES.filter(function(m) { return Array.isArray(made.modes) && made.modes.indexOf(m) !== -1; });
      item.meta.strength = Number(made.strength) || 2;
      item.meta.basis = cut_(made.basis, 40);
    } else if (!item.status) {
      item.status = 'draft';
      const sent = submittedText_(ss, studentKey) || nowText;
      keepReadText_(ss, studentKey, sent);
      item.meta.madeAt = formatNowKst_();
    }
    item.feedback = cleanFeedback_(feedback);
    item.meta.by = WHO_;   // 마지막으로 고친 선생님. 과제를 만든 선생님이면 빈칸
    item.meta.total = scoreTotal_(item.feedback);
    writeItem_(ss, studentKey, item);
    return { success: true, item: { status: item.status, meta: item.meta, feedback: item.feedback, history: item.history } };
  });
}

/** 학생에게 돌려준다. 이때 학생의 글을 버전으로 남겨 고치기 전과 후를 견줄 수 있게 한다. */
function returnFeedback(teacherToken, aid, studentKeys, options) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    const items = readItems_(ss), answers = currentAnswers_(ss, a), versions = readVersions_(ss), texts = readTexts_(ss), skipped = [];
    const now = formatNowKst_(), opt = options || {};
    let done = 0;
    (Array.isArray(studentKeys) ? studentKeys : []).forEach(function(key) {
      const item = items[key];
      if (!item || !answers[key] || !hasFeedback_(item.feedback)) { skipped.push(key); return; }
      const fresh = item.status !== 'returned' || !item.meta.version;
      if (fresh) {
        // 그사이 학생이 더 고쳤더라도 피드백을 만들 때 읽은 글을 '수정 전'으로 남긴다
        const read = texts[key] || answers[key], json = JSON.stringify(read);
        const same = (versions[key] || []).filter(function(v) { return JSON.stringify(v.answers) === json; }).pop();
        item.meta.version = same ? same.no : keepVersion_(ss, key, read, 'returned', versions[key]);
      }
      item.status = 'returned';
      item.meta.returnedAt = now;
      item.meta.returnedBy = WHO_;
      item.meta.showScore = opt.showScore === true;
      item.meta.revise = opt.revise === true;
      if (fresh) item.meta.revisedAt = '';   // 설정만 바꿔 다시 돌려줄 때는 고쳐 낸 표시를 남긴다
      writeItem_(ss, key, item);
      done++;
    });
    if (done) {
      const fresh = getAssignmentById_(aid);
      fresh.feedbackAt = now;
      saveAssignmentObj_(fresh);
    }
    return { success: true, done: done, skipped: skipped };
  });
}

function setRevisionOpen(teacherToken, aid, studentKeys, open) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    const items = readItems_(ss);
    let done = 0;
    (Array.isArray(studentKeys) ? studentKeys : []).forEach(function(key) {
      if (!items[key] || !items[key].meta.returnedAt) return;
      items[key].meta.revise = open === true;
      writeItem_(ss, key, items[key]);
      done++;
    });
    return { success: true, done: done };
  });
}

/** 대시보드 명단에 붙일 요약 */
function feedbackSummary_(assignment) {
  try {
    const out = {};
    const sheet = SpreadsheetApp.openById(assignment.resultSheetId).getSheetByName(FEEDBACK_TAB);
    rowsOf_(sheet, 3).forEach(function(r) {
      const key = String(r[0]);
      if (!key || key === FEEDBACK_SETTINGS_KEY) return;
      const m = parseJson_(r[2], {});
      out[key] = { status: String(r[1]), total: m.total || null, basis: m.basis || '', revise: m.revise === true, revisedAt: m.revisedAt || '', returnedAt: m.returnedAt || '', madeAt: m.madeAt || '' };
    });
    return out;
  } catch (e) {
    return {};
  }
}

/** 학급 전체 출력에 쓸 자료 */
function getClassReport(teacherToken, aid) {
  return asTeacher_(teacherToken, aid, false, function(a, ss) {
    const items = readItems_(ss);
    Object.keys(items).forEach(function(k) { delete items[k].row; });
    return { success: true, items: items, versions: readVersions_(ss) };
  });
}

/** 점검 스프레드시트에 [채점결과] 탭을 새로 쓴다. 이 탭은 쓸 때마다 다시 만든다. */
function writeScoreSheet(teacherToken, aid) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    const items = readItems_(ss), students = loadStudentsForDashboard_(a);
    const names = [];
    students.forEach(function(s) {
      const it = items[s.studentKey];
      scoreNames_(it && it.feedback.scores).forEach(function(t) { if (names.indexOf(t) === -1) names.push(t); });
    });
    if (!names.length) return { error: '아직 채점한 글이 없습니다.' };
    const head = ['학년', '반', '번호', '이름'].concat(names, ['합계', '만점', '상태', '총평']);
    const label = { draft: '초안', returned: '돌려줌' };
    const rows = students.map(function(s) {
      const it = items[s.studentKey], fb = it ? it.feedback : {}, t = scoreTotal_(fb);
      const by = {};
      const labels = scoreNames_(fb.scores);
      (fb.scores || []).forEach(function(c, i) { by[labels[i]] = c.score; });
      return [s.grade, s.classNum, s.number, safeCell_(s.name)].concat(names.map(function(n) { return typeof by[n] === 'number' ? by[n] : ''; }),
        [t && !t.empty ? t.got : '', t ? t.max : '', t && t.empty ? '채점 덜 됨' : it && !t ? '점수 없음' : it ? (label[it.status] || '') : '미채점', safeCell_(fb.summary)]);
    });
    let sheet = ss.getSheetByName(SCORE_TAB);
    if (sheet) sheet.clear(); else sheet = ss.insertSheet(SCORE_TAB);
    sheet.getRange(1, 1, rows.length + 1, head.length).setValues([head.map(safeCell_)].concat(rows));
    sheet.getRange(1, 1, 1, head.length).setBackground(WONGOJI_HEADER_BG).setFontColor('#FFFFFF').setFontWeight('bold');
    sheet.setFrozenRows(1);
    return { success: true, url: ss.getUrl() + '#gid=' + sheet.getSheetId() };
  });
}

/** 학생 글이 시트에서 수식으로 실행되지 않게 한다. */
function safeCell_(v) {
  const s = String(v || '');
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// ─────────────────────────────────────────────────────────
// 학생: 피드백 보기 · 고쳐 쓰기
// ─────────────────────────────────────────────────────────

function isRevisionOpen_(resultSheetId, studentKey) {
  const rows = rowsOf_(SpreadsheetApp.openById(resultSheetId).getSheetByName(FEEDBACK_TAB), 3);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === studentKey) return parseJson_(rows[i][2], {}).revise === true;
  }
  return false;
}

/** 교사 메모와 AI 관련 기록은 빼고, 점수는 선생님이 공개한 경우에만 넣는다. */
function forStudent_(fb, showScore) {
  const out = { summary: fb.summary || '' };
  FEEDBACK_PAIRS.forEach(function(k) { if (fb[k] && fb[k].length) out[k] = fb[k].map(function(x) { const row = { quote: x.ok === false ? '' : x.quote, comment: x.comment }; if (x.kind) row.kind = x.kind; if (x.criterion) row.criterion = x.criterion; return row; }); });
  if (fb.rubric && fb.rubric.length) out.rubric = fb.rubric.map(function(x) { return { criterion: x.criterion, level: showScore ? x.level : '', comment: x.comment }; });
  ['questions', 'next_steps'].forEach(function(k) { if (fb[k] && fb[k].length) out[k] = fb[k]; });
  if (showScore && fb.scores && fb.scores.length) {
    out.scores = fb.scores.map(function(x) {
      const row = { name: x.name, max: x.max, score: x.score, quote: x.ok === false ? '' : x.quote, comment: x.comment };
      if (x.ok !== false && x.evidence && x.evidence.length) row.evidence = x.evidence;
      if (x.met && x.met.length) row.met = x.met;
      if (x.unmet && x.unmet.length) row.unmet = x.unmet;
      return row;
    });
    out.total = scoreTotal_(fb);
  }
  return out;
}

function studentBundle_(ss, studentKey) {
  const item = readItems_(ss)[studentKey];
  if (!item || !item.meta.returnedAt) return null;
  const show = item.meta.showScore === true;
  const rounds = item.history.map(function(h) { return { feedback: forStudent_(h.feedback, h.showScore === undefined ? show : h.showScore === true), returnedAt: h.returnedAt, version: h.version }; });
  // 선생님이 다음 초안을 쓰는 동안에는 이미 돌려준 피드백까지만 보인다
  if (item.status === 'returned') rounds.push({ feedback: forStudent_(item.feedback, show), returnedAt: item.meta.returnedAt, version: item.meta.version });
  return { rounds: rounds, versions: readVersions_(ss, studentKey)[studentKey] || [], revise: item.meta.revise === true, revisedAt: item.meta.revisedAt || '' };
}

function getMyFeedback(sessionToken) {
  const v = verifyStudentToken_(sessionToken);
  if (!v) return { error: '다시 로그인해 주세요.' };
  try {
    return { success: true, bundle: studentBundle_(SpreadsheetApp.openById(v.resultSheetId), v.studentKey) };
  } catch (e) {
    return { error: '피드백을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.' };
  }
}

/** 고쳐 쓴 글을 한 버전으로 남긴다. 글은 바로 앞의 자동 저장으로 이미 시트에 있다. */
function submitRevision(sessionToken) {
  const v = verifyStudentToken_(sessionToken);
  const assignment = v && getAssignmentById_(v.aid);
  if (!assignment) return { error: '다시 로그인해 주세요.' };
  const lock = LockService.getScriptLock();
  try {
    const ss = SpreadsheetApp.openById(v.resultSheetId);
    lock.waitLock(90000);
    const item = readItems_(ss)[v.studentKey];
    if (!item || item.meta.revise !== true) return { error: '지금은 고쳐 쓴 글을 낼 수 없습니다.' };
    const answers = currentAnswers_(ss, assignment, v.studentKey)[v.studentKey];
    if (!answers || !answers.some(function(x) { return String(x).trim(); })) return { error: '쓴 글이 없습니다.' };
    const versions = readVersions_(ss, v.studentKey)[v.studentKey] || [];
    const before = versions.length;
    keepVersion_(ss, v.studentKey, answers, 'revised', versions);
    if (versions.length === before) return { error: '아직 고친 곳이 없습니다.' };
    item.meta.revisedAt = formatNowKst_();
    writeItem_(ss, v.studentKey, item);
    appendText_(submitTab_(ss), [v.studentKey, item.meta.revisedAt, JSON.stringify(answers)]);
    SpreadsheetApp.flush();
    return { success: true, bundle: studentBundle_(ss, v.studentKey) };
  } catch (e) {
    return { error: '고쳐 쓴 글을 내지 못했습니다. 잠시 뒤 다시 눌러 주세요.' };
  } finally {
    lock.releaseLock();
  }
}

/** 학생이 과제를 제출한 때를 남긴다. 다시 제출하면 줄이 하나 늘고, 마지막 때를 쓴다. */
function submitWork(sessionToken) {
  const v = verifyStudentToken_(sessionToken);
  const assignment = v && getAssignmentById_(v.aid);
  if (!assignment) return { error: '다시 로그인해 주세요.' };
  if (assignment.writingAllowed === false) return { error: '선생님이 작성을 마감해 제출할 수 없습니다.' };
  const lock = LockService.getScriptLock();
  try {
    const ss = SpreadsheetApp.openById(v.resultSheetId);
    const answers = currentAnswers_(ss, assignment, v.studentKey)[v.studentKey] || [];
    if (!answers.some(function(a) { return String(a).trim(); })) return { error: '쓴 글이 없습니다.' };
    const at = formatNowKst_(), tab = submitTab_(ss);
    // 수업 끝에 한꺼번에 내도 밀리지 않게, 줄을 덧붙이는 동안만 차례를 선다
    lock.waitLock(60000);
    appendText_(tab, [v.studentKey, at, JSON.stringify(answers)]);
    SpreadsheetApp.flush();
    return { success: true, submittedAt: at };
  } catch (e) {
    return { error: '제출하지 못했습니다. 잠시 뒤 다시 눌러 주세요.' };
  } finally {
    lock.releaseLock();
  }
}

/** 학생이 마지막으로 낸 글 */
function submittedText_(ss, studentKey) {
  const r = rowsOf_(ss.getSheetByName('_제출'), 3).filter(function(x) { return String(x[0]) === studentKey; }).pop();
  return (r && parseJson_(r[2], null)) || null;
}
function submittedTexts_(resultSheetId) {
  const out = {};
  try {
    rowsOf_(SpreadsheetApp.openById(resultSheetId).getSheetByName('_제출'), 3).forEach(function(r) { if (r[0]) out[String(r[0])] = { at: String(r[1]), answers: parseJson_(r[2], null) }; });
  } catch (e) { /* 제출 표시가 없어도 명단은 보인다 */ }
  return out;
}

function submissionsOf_(resultSheetId) {
  const out = {};
  try {
    rowsOf_(SpreadsheetApp.openById(resultSheetId).getSheetByName('_제출'), 2).forEach(function(r) { if (r[0]) out[String(r[0])] = String(r[1]); });
  } catch (e) { /* 제출 표시가 없어도 명단은 보인다 */ }
  return out;
}

// ─────────────────────────────────────────────────────────
// 글쓰기 과정 기록
// ─────────────────────────────────────────────────────────

/** 학생 화면이 보낸 입력·삭제 기록 한 묶음을 붙인다. 저장에 실패해도 글 저장은 막지 않는다. */
function appendTrace_(ss, studentKey, trace) {
  if (!trace || !/^[a-z0-9]{6,24}$/.test(String(trace.sid || ''))) return null;
  const seq = Number(trace.seq);
  if (!(seq >= 0 && seq < 100000)) return null;
  try {
    const json = JSON.stringify({ t0: Number(trace.t0) || 0, base: Array.isArray(trace.base) ? trace.base.map(String) : null, ops: Array.isArray(trace.ops) ? trace.ops : [] });
    if (json.length <= CELL_MAX) appendAlone_(traceTab_(ss), [studentKey, String(trace.sid), seq, formatNowKst_(), json]);
    return seq;
  } catch (e) {
    console.log('과정 기록 실패: ' + e);
    return null;
  }
}

/** 명단의 '쓰는 흐름': 학생마다 1분 단위로 쓴 글자 수를 최대 FLOW_BARS칸으로 줄여 돌려준다. 글 내용은 담지 않는다. */
const FLOW_BARS = 24;
function writingFlow_(assignment) {
  let out = {};
  try {
    const sheet = SpreadsheetApp.openById(assignment.resultSheetId).getSheetByName(TRACE_TAB);
    if (!sheet || sheet.getLastRow() < 2) return out;
    const cache = CacheService.getScriptCache(), cacheKey = 'flow:' + assignment.aid + ':' + sheet.getLastRow();
    const hit = cache.get(cacheKey);
    if (hit) return parseJson_(hit, {});
    const by = {}, seen = {};
    rowsOf_(sheet, 5).forEach(function(r) {
      const key = String(r[0]), id = key + '/' + r[1] + '/' + r[2];
      if (!key || seen[id]) return;
      seen[id] = true;
      const d = parseJson_(r[4], {}), t0 = Number(d.t0) || 0;
      (Array.isArray(d.ops) ? d.ops : []).forEach(function(op) {
        if (!Array.isArray(op)) return;
        const min = Math.floor((t0 + (Number(op[0]) || 0) * 100) / 60000);
        const mins = by[key] || (by[key] = {}), c = mins[min] || (mins[min] = [0, 0, 0]);
        if (Number(op[1]) < 0) c[2] = 1;
        else { c[0] += String(op[4] || '').length; if (op[5] === 1) c[1] = 1; }
      });
    });
    Object.keys(by).forEach(function(k) { out[k] = flowBars_(by[k]); });
    const json = JSON.stringify(out);
    if (json.length < 90000) cache.put(cacheKey, json, 21600);
  } catch (e) {
    console.log('쓰는 흐름 계산 실패: ' + e);
  }
  return out;
}

/** 분별 기록을 막대 칸으로. 2분 넘게 빈 구간은 빈칸 2개로 줄인다(다른 날 이어 쓴 경우). */
function flowBars_(mins) {
  const keys = Object.keys(mins).map(Number).sort(function(a, b) { return a - b; }), slots = [];
  keys.forEach(function(k, i) {
    if (i) for (let g = Math.min(2, k - keys[i - 1] - 1); g > 0; g--) slots.push([0, 0, 0]);
    slots.push(mins[k]);
  });
  const n = Math.min(FLOW_BARS, slots.length), v = [], p = [], a = [];
  for (let i = 0; i < n; i++) {
    let sum = 0, paste = 0, away = 0;
    for (let j = Math.floor(i * slots.length / n); j < Math.floor((i + 1) * slots.length / n); j++) { sum += slots[j][0]; paste = paste || slots[j][1]; away = away || slots[j][2]; }
    v.push(sum); if (paste) p.push(i); if (away) a.push(i);
  }
  return { v: v, p: p, a: a, min: slots.length };
}

function getWritingTrace(teacherToken, aid, studentKey) {
  return asTeacher_(teacherToken, aid, false, function(a, ss) {
    const seen = {}, chunks = [];
    rowsOf_(ss.getSheetByName(TRACE_TAB), 5).forEach(function(r) {
      if (String(r[0]) !== studentKey) return;
      const id = r[1] + '/' + r[2];
      if (seen[id]) return;
      seen[id] = true;
      const d = parseJson_(r[4], {});
      chunks.push({ sid: String(r[1]), seq: Number(r[2]), t0: d.t0 || 0, base: d.base || null, ops: d.ops || [] });
    });
    return { success: true, chunks: chunks };
  });
}

// ─────────────────────────────────────────────────────────
// 서로 읽기: 쓰는 동안 함께 보기, 제출한 뒤 읽고 댓글 달기
// 같은 반 학생끼리만 보인다. 이름을 가리면 학생 화면에는 별칭만 간다.
// ─────────────────────────────────────────────────────────
const PEER_TAB = '_댓글';
const PEER_COMMENT_MAX = 300;
const PEER_COMMENTS_EACH = 60;

function peerOpts_(assignment) {
  const p = (assignment && assignment.peer) || {};
  return { live: p.live === true, after: p.after === true, anon: p.anon !== false };
}
function peerTab_(ss) { return hiddenTab_(ss, PEER_TAB, ['id', 'at', 'fromKey', 'toKey', 'text', 'quote', 'state']); }
function peerId_(aid, key) { return computeHmacHex_('peer|' + aid + '|' + key).substring(0, 12); }
function peerClass_(key) { const p = String(key).split('|')[0].split('-'); return p.length > 1 ? p.slice(0, -1).join('-') : ''; }

/** 같은 반 학생 명단. 별칭은 학생이 새로 들어와도 바뀌지 않게 열쇠에서 만든 세 자리 수로 붙인다. */
function peerRoster_(assignment, keys, myKey) {
  const cls = peerClass_(myKey), anon = peerOpts_(assignment).anon, used = {};
  const list = keys.filter(function(k) { return k && peerClass_(k) === cls; }).map(function(k) { return { key: k, id: peerId_(assignment.aid, k) }; });
  list.slice().sort(function(a, b) { return a.id < b.id ? -1 : 1; }).forEach(function(p) {
    let n = 100 + parseInt(p.id.substring(0, 6), 16) % 900;
    while (used[n]) n = n >= 999 ? 100 : n + 1;
    used[n] = true;
    p.name = anon ? '글쓴이 ' + n : (p.key.split('|')[1] || '');
    p.mine = p.key === myKey;
  });
  return list;
}

function cachePutBig_(name, text, seconds) {
  const cache = CacheService.getScriptCache(), parts = {}, size = 30000;
  const n = Math.ceil(text.length / size) || 1;
  if (n > 30) return;
  for (let i = 0; i < n; i++) parts[name + ':' + i] = text.substring(i * size, (i + 1) * size);
  parts[name] = String(n);
  try { cache.putAll(parts, seconds); } catch (e) { /* 담지 못하면 다음에도 시트에서 읽는다 */ }
}
function cacheGetBig_(name) {
  const cache = CacheService.getScriptCache(), n = Number(cache.get(name));
  if (!(n >= 1)) return null;
  const keys = [];
  for (let i = 0; i < n; i++) keys.push(name + ':' + i);
  const got = cache.getAll(keys);
  let out = '';
  for (let i = 0; i < n; i++) { if (typeof got[keys[i]] !== 'string') return null; out += got[keys[i]]; }
  return out;
}

function peerStudent_(sessionToken) {
  const v = verifyStudentToken_(sessionToken);
  const assignment = v && getAssignmentById_(v.aid);
  return assignment ? { v: v, assignment: assignment, opts: peerOpts_(assignment) } : null;
}

/** 쓰는 동안 함께 보기. 여러 학생이 자주 물으므로 시트는 10초에 한 번만 읽는다. */
function getPeerLive(sessionToken, peerId) {
  const s = peerStudent_(sessionToken);
  if (!s) return { error: '다시 로그인해 주세요.' };
  if (!s.opts.live) return { success: true, off: true, opts: s.opts };
  try {
    const name = 'peerlive:' + s.assignment.aid;
    let snap = parseJson_(cacheGetBig_(name), null);
    if (!snap) {
      const ss = SpreadsheetApp.openById(s.v.resultSheetId);
      snap = { answers: currentAnswers_(ss, s.assignment), done: submissionsOf_(s.v.resultSheetId) };
      cachePutBig_(name, JSON.stringify(snap), 10);
    }
    const peers = peerRoster_(s.assignment, Object.keys(snap.answers), s.v.studentKey).filter(function(p) { return !p.mine; }).map(function(p) {
      const a = snap.answers[p.key] || [];
      return { id: p.id, name: p.name, chars: a.join('').length, done: !!snap.done[p.key], answers: a };
    }).filter(function(p) { return p.chars > 0; });
    const sel = peers.filter(function(p) { return p.id === peerId; })[0] || peers[0] || null;
    return { success: true, opts: s.opts, sel: sel ? sel.id : '', answers: sel ? sel.answers : [],
      peers: peers.map(function(p) { return { id: p.id, name: p.name, chars: p.chars, done: p.done }; }) };
  } catch (e) {
    return { error: '친구 글을 불러오지 못했습니다.' };
  }
}

function peerComments_(ss) {
  return rowsOf_(ss.getSheetByName(PEER_TAB), 7).map(function(r, i) {
    return { row: i + 2, id: String(r[0]), at: String(r[1]), from: String(r[2]), to: String(r[3]), text: String(r[4]), quote: String(r[5]), state: String(r[6]) };
  }).filter(function(c) { return c.id; });
}

function peerReading_(s, ss) {
  const subs = submittedTexts_(s.v.resultSheetId), me = s.v.studentKey;
  if (!subs[me] || !Array.isArray(subs[me].answers)) return { success: true, opts: s.opts, needSubmit: true };
  const all = Object.keys(currentAnswers_(ss, s.assignment));
  const roster = peerRoster_(s.assignment, all, me), nameOf = {};
  roster.forEach(function(p) { nameOf[p.key] = p.name; });
  const by = {};
  peerComments_(ss).forEach(function(c) {
    if (c.state || nameOf[c.from] === undefined) return;
    (by[c.to] = by[c.to] || []).push({ id: c.id, by: c.from === me ? '' : nameOf[c.from], mine: c.from === me, text: c.text, quote: c.quote, at: c.at.substring(5, 16) });
  });
  const peers = roster.filter(function(p) { return !p.mine && subs[p.key] && Array.isArray(subs[p.key].answers); }).map(function(p) {
    return { id: p.id, name: p.name, answers: subs[p.key].answers.map(String), comments: by[p.key] || [] };
  });
  return { success: true, opts: s.opts, peers: peers, total: roster.length, done: peers.length + 1,
    mine: { answers: subs[me].answers.map(String), comments: by[me] || [] } };
}

function getPeerReading(sessionToken) {
  const s = peerStudent_(sessionToken);
  if (!s) return { error: '다시 로그인해 주세요.' };
  if (!s.opts.after) return { success: true, off: true, opts: s.opts };
  try {
    return peerReading_(s, SpreadsheetApp.openById(s.v.resultSheetId));
  } catch (e) {
    return { error: '친구 글을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.' };
  }
}

function addPeerComment(sessionToken, peerId, text, quote) {
  const s = peerStudent_(sessionToken);
  if (!s) return { error: '다시 로그인해 주세요.' };
  if (!s.opts.after) return { error: '지금은 댓글을 남길 수 없습니다.' };
  const body = String(text || '').replace(/\s+/g, ' ').trim();
  if (!body) return { error: '댓글을 적어 주세요.' };
  if (body.length > PEER_COMMENT_MAX) return { error: '댓글은 ' + PEER_COMMENT_MAX + '자까지 쓸 수 있습니다.' };
  const lock = LockService.getScriptLock();
  try {
    const ss = SpreadsheetApp.openById(s.v.resultSheetId), me = s.v.studentKey;
    const subs = submittedTexts_(s.v.resultSheetId);
    if (!subs[me]) return { error: '내 글을 제출한 뒤에 댓글을 남길 수 있습니다.' };
    const target = peerRoster_(s.assignment, Object.keys(subs), me).filter(function(p) { return !p.mine && p.id === peerId; })[0];
    if (!target || !Array.isArray(subs[target.key].answers)) return { error: '그 글을 찾지 못했습니다.' };
    let q = String(quote || '').trim().substring(0, 150);
    if (q && !subs[target.key].answers.some(function(a) { return String(a).indexOf(q) !== -1; })) q = '';
    lock.waitLock(30000);
    const mineAll = peerComments_(ss).filter(function(c) { return c.from === me; });
    if (mineAll.length >= PEER_COMMENTS_EACH) return { error: '댓글을 더 남길 수 없습니다.' };
    if (mineAll.some(function(c) { return !c.state && c.to === target.key && c.text === body; })) return { error: '같은 댓글을 이미 남겼습니다.' };
    appendText_(peerTab_(ss), [Utilities.getUuid().replace(/-/g, '').substring(0, 16), formatNowKst_(), me, target.key, body, q, '']);
    SpreadsheetApp.flush();
    return peerReading_(s, ss);
  } catch (e) {
    return { error: '댓글을 남기지 못했습니다. 잠시 뒤 다시 눌러 주세요.' };
  } finally {
    lock.releaseLock();
  }
}

/** 학생은 자기가 쓴 댓글만 지운다. 줄은 남고, 선생님 화면에는 '지움'으로 보인다. */
function deletePeerComment(sessionToken, commentId) {
  const s = peerStudent_(sessionToken);
  if (!s) return { error: '다시 로그인해 주세요.' };
  const lock = LockService.getScriptLock();
  try {
    const ss = SpreadsheetApp.openById(s.v.resultSheetId);
    lock.waitLock(30000);
    const c = peerComments_(ss).filter(function(x) { return x.id === String(commentId) && x.from === s.v.studentKey && !x.state; })[0];
    if (!c) return { error: '그 댓글을 찾지 못했습니다.' };
    ss.getSheetByName(PEER_TAB).getRange(c.row, 7).setValue('deleted');
    SpreadsheetApp.flush();
    return peerReading_(s, ss);
  } catch (e) {
    return { error: '지우지 못했습니다. 잠시 뒤 다시 눌러 주세요.' };
  } finally {
    lock.releaseLock();
  }
}

function savePeerSettings(teacherToken, aid, peer) {
  return asTeacher_(teacherToken, aid, false, function(assignment) {
    const p = peer || {};
    assignment.peer = { live: p.live === true, after: p.after === true, anon: p.anon !== false };
    saveAssignmentObj_(assignment);
    return { success: true, peer: assignment.peer };
  });
}

/** 선생님은 실제 이름으로, 지우거나 가린 댓글까지 모두 본다. */
function getPeerComments(teacherToken, aid) {
  return asTeacher_(teacherToken, aid, false, function(assignment, ss) {
    return { success: true, peer: peerOpts_(assignment), comments: peerComments_(ss).map(function(c) {
      return { id: c.id, at: c.at, from: c.from, to: c.to, text: c.text, quote: c.quote, state: c.state };
    }) };
  });
}

function setPeerCommentHidden(teacherToken, aid, commentId, hidden) {
  return asTeacher_(teacherToken, aid, true, function(assignment, ss) {
    const c = peerComments_(ss).filter(function(x) { return x.id === String(commentId); })[0];
    if (!c) return { error: '그 댓글을 찾지 못했습니다.' };
    if (c.state === 'deleted') return { error: '학생이 이미 지운 댓글입니다.' };
    ss.getSheetByName(PEER_TAB).getRange(c.row, 7).setValue(hidden ? 'hidden' : '');
    return { success: true };
  });
}


// ─────────────────────────────────────────────────────────
// 함께 보기: 동료 교사가 링크와 비밀번호로 이 과제 하나에 들어와 함께 보고 피드백·채점한다
//  · 학생 글은 과제를 만든 선생님의 드라이브에 그대로 있고, 드라이브를 공유하지 않는다
//  · 초대를 끄거나 비밀번호를 바꾸면 그 전에 들어온 사람은 모두 끊긴다
// ─────────────────────────────────────────────────────────
const CO_HOURS = 12;

function coInfo_(a) { return a && a.co && a.co.on === true && a.co.id ? a.co : null; }
function coHash_(aid, id, pw) { return computeHmacHex_('co|' + aid + '|' + id + '|' + pw); }
function coName_(v) { return String(v || '').replace(/[|<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 20); }

function createCoToken_(aid, id, name) {
  const payload = 'CO|' + (Date.now() + CO_HOURS * 3600000) + '|' + aid + '|' + id + '|' + name;
  return Utilities.base64EncodeWebSafe(payload, Utilities.Charset.UTF_8) + '.' + computeHmacHex_(payload);
}

/** 함께 보는 선생님의 표. 초대가 살아 있을 때만 { aid, id, name }을 돌려준다. */
function coToken_(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString('UTF-8');
    if (computeHmacHex_(payload) !== parts[1]) return null;
    const segs = payload.split('|');
    if (segs.length !== 5 || segs[0] !== 'CO' || !(Number(segs[1]) > Date.now())) return null;
    const co = coInfo_(getAssignmentById_(segs[2]));
    return co && co.id === segs[3] ? { aid: segs[2], id: segs[3], name: segs[4] } : null;
  } catch (e) {
    return null;
  }
}

function coView_(a, baseUrl) {
  const co = (a && a.co) || {}, on = !!coInfo_(a), base = baseUrl || resolveWebAppBaseUrl_('');
  return { on: on, hasPassword: !!co.hash, link: on && base ? base + '?mode=teacher&aid=' + encodeURIComponent(a.aid) + '&co=' + co.id : '', people: Array.isArray(co.people) ? co.people : [] };
}

/** 과제를 만든 선생님만 본다. */
function getCoInvite(teacherToken, aid) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '과제를 만든 선생님만 할 수 있습니다.' };
  const a = getAssignmentById_(aid);
  return a ? { success: true, co: coView_(a) } : { error: '해당 과제를 찾을 수 없습니다.' };
}

/** 초대를 켜고 끈다. 비밀번호를 적으면 새 링크가 만들어지고 전에 들어온 사람은 끊긴다. */
function saveCoInvite(teacherToken, aid, on, password) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '과제를 만든 선생님만 할 수 있습니다.' };
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const a = getAssignmentById_(aid);
    if (!a) return { error: '해당 과제를 찾을 수 없습니다.' };
    const pw = String(password || '').trim(), co = a.co || {};
    if (pw && pw.length < 6) return { error: '함께 보기 비밀번호는 6자 이상으로 정해 주세요.' };
    if (pw && pw === getTeacherPin_()) return { error: '내 교사용 비밀번호와 다른 것으로 정해 주세요. 이 비밀번호는 동료 선생님에게 알려 주는 것입니다.' };
    if (on === true && !pw && !co.hash) return { error: '동료 선생님에게 알려 줄 비밀번호를 정해 주세요.' };
    if (pw) {
      co.id = Utilities.getUuid().replace(/-/g, '').substring(0, 20);
      co.hash = coHash_(aid, co.id, pw);
      co.people = [];
    }
    co.on = on === true;
    a.co = co;
    saveAssignmentObj_(a);
    return { success: true, co: coView_(a) };
  } catch (e) {
    return { error: '처리하지 못했습니다: ' + String(e).substring(0, 160) };
  } finally {
    lock.releaseLock();
  }
}

/** 동료 선생님이 링크로 들어와 이름과 비밀번호를 넣는다. */
function coTeacherLogin(aid, id, name, password) {
  const a = getAssignmentById_(String(aid || '')), co = coInfo_(a), who = coName_(name), pw = String(password || '').trim();
  if (!co || co.id !== String(id || '')) return { error: '이 링크는 더 이상 쓸 수 없습니다. 과제를 만든 선생님에게 새 링크를 받아 주세요.' };
  if (!who) return { error: '이름을 적어 주세요. 누가 피드백을 고쳤는지 표시하는 데 씁니다.' };
  const key = 'CO_' + a.aid, wait = tooManyTries_(key);
  if (wait) return { error: wait };
  if (!pw || coHash_(a.aid, co.id, pw) !== co.hash) { countWrong_(key); return { error: '비밀번호가 맞지 않습니다. 과제를 만든 선생님에게 받은 함께 보기 비밀번호를 넣어 주세요.' }; }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const fresh = getAssignmentById_(a.aid), list = Array.isArray(fresh.co.people) ? fresh.co.people.filter(function(p) { return p.name !== who; }) : [];
    list.push({ name: who, at: formatNowKst_() });
    fresh.co.people = list.slice(-12);
    saveAssignmentObj_(fresh);
  } catch (e) {
  } finally {
    lock.releaseLock();
  }
  return { success: true, teacherToken: createCoToken_(a.aid, co.id, who), name: who };
}
