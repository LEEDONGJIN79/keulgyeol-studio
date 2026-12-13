// node 시험/test_gas.js : 저장부 시험 (가상 학생)
const assert = require('assert'), { world } = require('./mock_gas.js');
const w = world(), T = w.token, A = 'a1', K = '1-3-1|남가상';
const ok = (f, ...a) => { const r = w.call(f, ...a); assert(r && !r.error, f + ': ' + JSON.stringify(r)); return r; };
const me = { aid: A, grade: '1', classNum: '3', number: '1', name: '남가상', password: '1234' };
let s = ok('studentLoginOrRegister', me).sessionToken;
const save = (answers, more) => w.call('saveStudentWriting', Object.assign({ sessionToken: s, started: true, answers, newEvents: [], updateDoc: false }, more));
const v1 = ['도서관이 조용하기만 해서 아쉽다.', '이야기하는 자리가 생긴다.'], v2 = ['도서관이 조용하기만 해서 아쉽다. 설문에서 열 명 중 일곱이 그렇게 답했다.', '이야기하는 자리가 생긴다.'];
const tr = { sid: 'abc123', seq: 0, t0: 1, base: ['', ''], ops: [[10, 0, 0, 0, v1[0]]] };
assert.equal(save(v1, { trace: tr }).traceSeq, 0); save(v1, { trace: tr });
assert.equal(ok('getWritingTrace', T, A, K).chunks.length, 1, '같은 묶음은 한 번만');
// 제출
assert(w.call('submitWork', 'x.y').error); assert(w.call('submitWork', T).error);
assert.equal(ok('getTeacherDashboardData', T, A, '').students[0].submittedAt, '');
const at = ok('submitWork', s).submittedAt; assert.equal(ok('getTeacherDashboardData', T, A, '').students[0].submittedAt, at); assert.equal(ok('studentLoginOrRegister', me).submittedAt, at);
// 인증 없는 요청은 막는다
for (const f of ['getFeedbackSettings', 'saveFeedbackSettings', 'getFeedbackDetail', 'saveFeedbackItem', 'returnFeedback', 'setRevisionOpen', 'getClassReport', 'writeScoreSheet', 'getWritingTrace']) assert(w.call(f, s, A, K).authExpired, f);
assert(w.call('getMyFeedback', T).error); assert(w.call('submitRevision', 'x.y').error);
ok('saveFeedbackSettings', T, A, { modes: ['glow', 'score', '없는것'], strength: 9, criteria: [{ name: '논리', max: 5 }, { name: '' }] }, '가나고');
let st = ok('getFeedbackSettings', T, A); assert.deepEqual(st.settings.modes, ['glow', 'score']); assert.equal(st.settings.strength, 2); assert.equal(st.settings.criteria.length, 1); assert.equal(st.hide, '가나고');
const fb = n => ({ summary: '총평 ' + n, teacher_note: '교사만', strengths: [{ quote: '도서관', comment: '좋아요' }, { quote: '없는 구절', comment: '확인', ok: false }], scores: [{ name: '논리', max: 5, score: n, quote: '', comment: '까닭' }] });
ok('saveFeedbackItem', T, A, K, fb(3), { ai: 'x', modes: ['glow', 'score'], strength: 3, basis: 'h' });
assert.equal(ok('getMyFeedback', s).bundle, null, '초안은 학생에게 보이지 않는다');
ok('updateAssignmentSettings', T, A, { writingAllowed: false }); assert(save(v2).locked, '마감하면 잠긴다'); assert(w.call('submitWork', s).error, '마감 뒤 제출'); assert(w.call('submitRevision', s).error);
assert.equal(ok('returnFeedback', T, A, [K, '없는학생'], { revise: true, showScore: false }).done, 1);
let b = ok('getMyFeedback', s).bundle; assert(b.revise && b.rounds.length === 1 && b.versions.length === 1);
let j = JSON.stringify(b); for (const x of ['교사만', 'scores', '없는 구절', '"ai"']) assert(!j.includes(x), '학생에게 보임: ' + x);
assert(w.call('submitRevision', s).error, '고친 곳이 없으면 내지 않는다');
assert(save(v2).success, '고쳐 쓰기가 열리면 마감 뒤에도 저장된다');
b = ok('submitRevision', s).bundle; assert.deepEqual(b.versions.map(v => v.answers), [v1, v2]); assert(b.revisedAt);
// 2차 피드백을 쓰는 동안 1차는 그대로 보이고, 돌려주면 둘 다 보인다
ok('saveFeedbackItem', T, A, K, fb(5), { ai: 'x', modes: ['score'], strength: 2, basis: 'h2' });
assert.equal(ok('getMyFeedback', s).bundle.rounds.length, 1);
ok('returnFeedback', T, A, [K], { revise: false, showScore: true });
b = ok('studentLoginOrRegister', me).feedback; assert.deepEqual(b.rounds.map(r => (r.feedback.total || {}).got), [undefined, 5], '비공개였던 지난 점수는 그대로 감춘다'); assert.deepEqual(b.rounds.map(r => r.version), [1, 2]); assert(save(['x', 'y']).locked);
const d = ok('getTeacherDashboardData', T, A, '').students[0]; assert.equal(d.fb.status, 'returned'); assert.equal(d.fb.total.got, 5); assert.deepEqual(d.answers, v2);
ok('saveFeedbackItem', T, A, K, Object.assign(fb(4), { summary: '=HYPERLINK("x")' }), null); ok('writeScoreSheet', T, A);
const sh = w.books.result.sheets.find(x => x.name === '채점결과').d; assert.equal(sh[1][4], 4); assert.equal(sh[1][8], "'=HYPERLINK(\"x\")");
assert(w.call('saveFeedbackItem', T, A, '없는학생', fb(1), null).error);
assert(w.call('saveStudentWriting', { sessionToken: s + 'x', answers: v1 }).error);
console.log('저장부 시험 통과');

// 저장: 늦게 온 글, 두 창, 긴 글
{
  const w2 = world(), log = () => w2.call('studentLoginOrRegister', Object.assign({}, me, { password: '0123' })), tok = log().sessionToken;
  const put = (text, o) => w2.call('saveStudentWriting', Object.assign({ sessionToken: tok, started: true, answers: [text, ''], newEvents: [] }, o));
  const now = () => log().student;
  assert.equal(put('하나', { editId: 'windowaa', editSeq: 1, baseRev: 0 }).rev, 1);
  assert.equal(put('셋', { editId: 'windowaa', editSeq: 3, baseRev: 1 }).rev, 2);
  assert(put('둘', { editId: 'windowaa', editSeq: 2, baseRev: 1 }).stale); assert.equal(now().answers[0], '셋', '늦게 온 옛 글');
  const c = put('다른 창', { editId: 'windowbb', editSeq: 1, baseRev: 1 }); assert(c.conflict && c.rev === 2 && c.answers[0] === '셋'); assert.equal(now().answers[0], '셋');
  assert(put('처음 본 글', { editId: 'windowbb', editSeq: 2, baseRev: 1, unchanged: true }).success); assert.equal(now().answers[0], '셋', '안 고친 창은 덮지 않는다');
  assert.equal(put('다른 창', { editId: 'windowbb', editSeq: 3, baseRev: 2 }).rev, 3); assert(put('넷', { editId: 'windowaa', editSeq: 4, baseRev: 2 }).conflict);
  assert(put('가'.repeat(60000), { editId: 'windowbb', editSeq: 4, baseRev: 3 }).tooLong); assert.equal(now().answers[0], '다른 창', '긴 글이 앞의 글을 망치지 않는다');
  const raw = w2.books.result.sheets.find(x => x.name === '_학생데이터'); assert(/^h1:[0-9a-f]{64}$/.test(raw.d[1][5]), '비밀번호를 그대로 적지 않는다');
  raw.d[1][5] = 123; assert(log().success, '앞의 0이 사라진 비밀번호'); put('다른 창', { editId: 'windowbb', editSeq: 5, baseRev: 3 }); assert(/^h0:/.test(raw.d[1][5])); assert(log().success);
  assert(w2.call('studentLoginOrRegister', Object.assign({}, me, { password: '0124' })).error);
  console.log('저장 순서 시험 통과');

  // 비밀번호: 열 번 틀리면 막고, 선생님이 새로 만들어 준다
  const bad = () => w2.call('studentLoginOrRegister', Object.assign({}, me, { password: '9999' })).error;
  for (let i = 0; i < 10; i++) bad();
  assert(/3분/.test(log().error) && /3분/.test(bad()));
  const np = w2.call('resetStudentPassword', w2.token, A, K).password; assert(/^\d{6}$/.test(np));
  assert(log().error, '예전 비밀번호는 못 쓴다'); assert(w2.call('studentLoginOrRegister', Object.assign({}, me, { password: np })).success);
  assert(w2.call('resetStudentPassword', tok, A, K).authExpired, '학생은 남의 비밀번호를 바꿀 수 없다');
  // 이름과 번호 검사, 예전 시트의 비밀번호 가리기
  for (const x of [{ name: '=IMPORTXML(1)' }, { name: '김|하늘' }, { grade: '=1+1' }]) assert(w2.call('studentLoginOrRegister', Object.assign({}, me, { number: '7' }, x)).error, JSON.stringify(x));
  raw.d[1][5] = '4321'; assert(w2.call('getTeacherDashboardData', w2.token, A, '').success); assert(/^h1:/.test(raw.d[1][5]));
  assert(w2.call('studentLoginOrRegister', Object.assign({}, me, { password: '4321' })).success);
  // 교사 비밀번호
  for (let i = 0; i < 10; i++) assert(w2.call('setupOrVerifyTeacherPin', 'wrong', false, '').error);
  w2.props.TEACHER_PIN_V2 = 'right1'; assert(/3분/.test(w2.call('setupOrVerifyTeacherPin', 'right1', false, '').error));
  console.log('로그인 시험 통과');
}

// 점수: 문항이 다른 같은 이름, 덜 된 채점, 읽은 글, 빈 총평
{
  const w3 = world(), t3 = w3.token, s3 = w3.call('studentLoginOrRegister', me).sessionToken, go = (f, ...a) => { const r = w3.call(f, ...a); assert(r && !r.error, f + JSON.stringify(r)); return r; };
  const put = a => go('saveStudentWriting', { sessionToken: s3, started: true, answers: a, newEvents: [] });
  put(['읽은 글', '']);
  const mk = (scores, more) => go('saveFeedbackItem', t3, A, K, Object.assign({ summary: '', scores }, more), { ai: 'x', modes: ['score'], strength: 2, basis: 'b', answers: ['읽은 글', ''] });
  mk([{ name: '논리', max: 5, q: 1, score: 5 }, { name: '논리', max: 2.5, q: 2, score: 1.5 }, { name: '표현', max: 5, score: null }]);
  put(['그 뒤에 고친 글', '']);
  go('writeScoreSheet', t3, A); let d = w3.books.result.sheets.find(x => x.name === '채점결과').d;
  assert.deepEqual(d[0].slice(4, 9), ['문항1 논리 (5)', '문항2 논리 (2.5)', '표현 (5)', '합계', '만점']); assert.deepEqual(d[1].slice(4, 10), [5, 1.5, '', '', 12.5, '채점 덜 됨']);
  assert.equal(go('returnFeedback', t3, A, [K], { showScore: false, revise: true }).done, 1);
  assert.deepEqual(go('getMyFeedback', s3).bundle.versions.map(v => v.answers[0]), ['읽은 글'], '읽은 글이 수정 전 글이다');
  go('saveFeedbackItem', t3, A, K, { summary: '', strengths: [{ quote: '', comment: '좋다' }] }, { ai: 'x', modes: ['glow'], strength: 2, basis: 'b' });
  assert.equal(go('returnFeedback', t3, A, [K], {}).done, 1, '총평이 없어도 돌려준다');
  go('saveFeedbackItem', t3, A, K, { summary: '' }, { ai: 'x', modes: ['glow'], strength: 2, basis: 'b' });
  assert.deepEqual(go('returnFeedback', t3, A, [K], {}).skipped, [K]);
  // 제출한 글, 고쳐 낸 표시, 긴 피드백의 지난 회차
  const w4 = world(), t4 = w4.token, s4 = w4.call('studentLoginOrRegister', me).sessionToken, g = (f, ...a) => { const r = w4.call(f, ...a); assert(r && !r.error, f + JSON.stringify(r)); return r; };
  const p4 = a => g('saveStudentWriting', { sessionToken: s4, started: true, answers: a, newEvents: [] }), st4 = () => g('getTeacherDashboardData', t4, A, '').students[0];
  p4(['낸 글', '']); g('submitWork', s4); assert(!st4().submittedAnswers); p4(['쓰다 만 글', '']); assert.deepEqual(st4().submittedAnswers, ['낸 글', '']);
  const big = n => ({ summary: n + '회', strengths: Array.from({ length: 10 }, () => ({ quote: '', comment: '가'.repeat(2400) })) });
  g('saveFeedbackItem', t4, A, K, big(1), null); g('returnFeedback', t4, A, [K], { revise: true });
  assert.equal(g('getMyFeedback', s4).bundle.versions[0].answers[0], '낸 글', '직접 쓸 때도 낸 글이 수정 전 글');
  p4(['고친 글 1', '']); const ra = g('submitRevision', s4).bundle.revisedAt; assert(!st4().submittedAnswers);
  g('returnFeedback', t4, A, [K], { revise: true, showScore: true }); assert.equal(st4().fb.revisedAt, ra, '설정만 바꾸면 고쳐 낸 표시가 남는다');
  for (let n = 2; n < 5; n++) { g('saveFeedbackItem', t4, A, K, big(n), { ai: '직접 씀', modes: [], strength: 2, basis: '', answers: ['고친 글 ' + n, ''] }); g('returnFeedback', t4, A, [K], { revise: true }); assert.equal(st4().fb.revisedAt, ''); }
  assert.deepEqual(g('getMyFeedback', s4).bundle.rounds.map(r => r.feedback.summary), ['1회', '2회', '3회', '4회']); assert.equal(g('getFeedbackDetail', t4, A, K).item.history.length, 3);
  // 01번과 1번, 빈 글
  assert.equal(g('studentLoginOrRegister', Object.assign({}, me, { number: '01' })).student.studentKey, K); assert.equal(g('getTeacherDashboardData', t4, A, '').students.length, 1);
  p4(['', '']); assert.equal(st4().charCount, 0); assert.equal(w4.call('submitRevision', s4).error, '쓴 글이 없습니다.');
  console.log('점수 시험 통과');
}

// 기록과 글이 맞지 않음: 붙여넣기 기록 없이 글이 한꺼번에 늘면 표시한다
{
  const w5 = world(), t5 = w5.token, g = (f, ...a) => { const r = w5.call(f, ...a); assert(r && !r.error, f + JSON.stringify(r)); return r; };
  const who = n => ({ aid: A, grade: '1', classNum: '3', number: String(n), name: '가상' + n, password: '1234' });
  const tok = n => g('studentLoginOrRegister', who(n)).sessionToken, long = '가'.repeat(700);
  const put = (s, text, more) => g('saveStudentWriting', Object.assign({ sessionToken: s, started: true, answers: [text, ''], newEvents: [], updateDoc: false }, more));
  const of = n => g('getTeacherDashboardData', t5, A, '').students.find(x => x.number === String(n));
  put(tok(1), long, { activeSeconds: 900 }); assert.equal(of(1).odd.count, 1); assert.equal(of(1).odd.chars, 700); assert.equal(of(1).verdictCode, 'WARN');
  put(tok(2), long, { activeSeconds: 900, newEvents: [{ id: 'e1', type: 'EXTERNAL_PASTE', charCount: 700, text: 'x' }] }); assert.equal(of(2).odd, null, '알려 온 붙여넣기는 복붙 판정이 맡는다'); assert.equal(of(2).verdictCode, 'SUSPECT');
  put(tok(3), '가'.repeat(200), { activeSeconds: 5 }); assert.equal(of(3).odd, null, '짧은 글은 보지 않는다');
  put(tok(4), '가'.repeat(240), { activeSeconds: 900 }); put(tok(4), '가'.repeat(480), { activeSeconds: 900 }); assert.equal(of(4).odd, null, '조금씩 늘어난 글');
  put(tok(5), long, { activeSeconds: 3 }); assert(of(5).odd.fast && of(5).odd.count === 1);
  assert.equal(w5.ctx.oddGrowth_(0, 700, [], 1000, 1000 + 600e3), 0, '십 분 동안 쓴 칠백 자');
  assert.equal(w5.ctx.oddGrowth_(0, 700, [], 1000, 1000 + 20e3), 700);
  assert.equal(w5.ctx.oddGrowth_(0, 700, [{ type: 'INTERNAL_PASTE', charCount: 700 }], 1000, 2000), 700, '없는 글을 안에서 옮겼다고 할 수 없다');
  assert.equal(w5.ctx.oddGrowth_(0, 700, [], 0, 2000), 0, '기준 시각이 없으면 보지 않는다');
  console.log('기록 불일치 시험 통과');
}
