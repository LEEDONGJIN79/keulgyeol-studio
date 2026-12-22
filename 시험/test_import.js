// node 시험/test_import.js : 드라이브 폴더의 구글 문서를 학생 글로 가져오는 기능 시험 (가상 학생)
const assert = require('assert'), { world } = require('./mock_gas.js');
const w = world(), T = w.token, A = 'a1', c = w.ctx;
const LONG = '도서관의 자리가 모자라다. '.repeat(40);   // 600자쯤: 한꺼번에 들어오면 '기록과 맞지 않음'으로 잡힐 길이
const FILES = [
  { id: 'f1', name: '10301 가상일', type: 'gdoc', text: LONG },
  { id: 'f2', name: '가상이_10302', type: 'gdoc', text: '  가상이가 쓴 글이다.\r\n\r\n\r\n\r\n둘째 문단.  \n' },
  { id: 'f3', name: '1학년 3반 3번 가상삼 논술', type: 'gdoc', text: '가상삼이 쓴 글이다.' },
  { id: 'f4', name: '1-3-4 가상사의 사본', type: 'gdoc', text: '' },
  { id: 'f5', name: '가상오', type: 'gdoc', text: '학번이 없는 글.' },
  { id: 'f6', name: '10306 가상육.pdf', type: 'pdf', text: 'x' },
  { id: 'f7', name: '가상칠 10307'.normalize('NFD'), type: 'gdoc', text: '맥에서 올린 파일 이름.' }
];
const iter = l => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
const file = f => ({ getId: () => f.id, getName: () => f.name, getMimeType: () => f.type });
c.MimeType = { GOOGLE_DOCS: 'gdoc' };
c.DriveApp.getFolderById = id => { if (id !== 'FOLDERFOLDERFOLDER1234') throw Error('없음'); return { getName: () => '받은 글', getFilesByType: t => iter(FILES.filter(f => f.type === t).map(file)), getFiles: () => iter(FILES.map(file)) }; };
c.DriveApp.getFileById = id => { const f = FILES.find(x => x.id === id); if (!f) throw Error('없음'); return file(f); };
const realOpen = c.DocumentApp.openById;
c.DocumentApp.openById = id => { const f = FILES.find(x => x.id === id); return f ? { getBody: () => ({ getText: () => f.text }) } : realOpen(id); };
const ok = (f, ...a) => { const r = w.call(f, ...a); assert(r && !r.error, f + ': ' + JSON.stringify(r)); return r; };
const bad = (f, ...a) => { const r = w.call(f, ...a); assert(r && r.error, f + ' 가 막히지 않음: ' + JSON.stringify(r).slice(0, 200)); return r; };
const URL = 'https://drive.google.com/drive/folders/FOLDERFOLDERFOLDER1234?usp=sharing';
const roster = () => ok('getTeacherDashboardData', T, A, '').students;

// 파일 이름 읽기
const P = n => c.parseImportName_(n);
assert.deepStrictEqual({ ...P('10301 가상일') }, { grade: '1', classNum: '3', number: '1', name: '가상일' });
assert.deepStrictEqual({ ...P('가상이_10312') }, { grade: '1', classNum: '3', number: '12', name: '가상이' });
assert.deepStrictEqual({ ...P('1학년 3반 12번 가상삼 논술') }, { grade: '1', classNum: '3', number: '12', name: '가상삼' });
assert.deepStrictEqual({ ...P('2-10-07 가상사의 사본') }, { grade: '2', classNum: '10', number: '7', name: '가상사' });
assert.deepStrictEqual({ ...P('1312 가상오') }, { grade: '1', classNum: '3', number: '12', name: '가상오' });
assert.deepStrictEqual({ ...P('가상오') }, { grade: '', classNum: '', number: '', name: '가상오' });
assert.deepStrictEqual({ ...P('20312 Kim Gasang') }, { grade: '2', classNum: '3', number: '12', name: 'Kim Gasang' });
assert.equal(P('2026 논술 수행평가').name, '');

// 막히는 것
bad('listImportFiles', 'x.y', A, URL); bad('listImportFiles', T, 'none', URL); bad('listImportFiles', T, A, 'https://example.com/'); bad('listImportFiles', T, A, 'https://drive.google.com/drive/folders/XXXXXXXXXXXXXXXXXXXXXX');
bad('importStudentDoc', 'x.y', A, 'f1', { grade: '1', classNum: '3', number: '1', name: '가상일' });
bad('importStudentDoc', T, A, 'f1', { grade: '1', classNum: '3', number: '', name: '가상일' });
bad('importStudentDoc', T, A, 'f6', { grade: '1', classNum: '3', number: '6', name: '가상육' });   // 구글 문서가 아님
bad('importStudentDoc', T, A, 'f4', { grade: '1', classNum: '3', number: '4', name: '가상사' });   // 빈 문서
bad('importStudentDoc', T, A, 'nope', { grade: '1', classNum: '3', number: '9', name: '가상구' });
bad('importStudentDoc', T, A, 'f1', { grade: '1', classNum: '3', number: '1', name: '=가상|일' });
assert.equal(roster().length, 0, '막힌 가져오기가 학생을 남김');

// 목록: 구글 문서만, 학번 순, 글은 들어 있지 않다
const l = ok('listImportFiles', T, A, URL);
assert.equal(l.folderName, '받은 글'); assert.equal(l.files.length, 6); assert.equal(l.others, 1); assert.equal(l.questions, 2); assert.equal(l.locked, false);
assert(!JSON.stringify(l).includes('쓴 글'), '목록에 학생 글이 들어 있음');
const f7 = l.files.find(f => f.id === 'f7'); assert.deepStrictEqual([f7.grade, f7.classNum, f7.number, f7.name], ['1', '3', '7', '가상칠'], '풀어 쓴 한글 이름을 못 읽음');
assert(l.files.every(f => !f.exists));

// 가져오기
const r1 = ok('importStudentDoc', T, A, 'f1', { grade: '1', classNum: '3', number: '01', name: '가상일' });
assert.equal(r1.studentKey, '1-3-1|가상일'); assert.equal(r1.chars, LONG.trim().length); assert(r1.submitted);
ok('importStudentDoc', T, A, 'f2', { grade: '1', classNum: '3', number: '2', name: '가상이' });
let list = roster(); assert.equal(list.length, 2);
const one = list.find(s => s.name === '가상일'), two = list.find(s => s.name === '가상이');
assert.equal(one.answers[0], LONG.trim()); assert.equal(one.answers[1], ''); assert.equal(two.answers[0], '가상이가 쓴 글이다.\n\n둘째 문단.');
assert.equal(one.imported, true); assert.equal(one.odd, null, '가져온 글이 기록 불일치로 잡힘'); assert.equal(one.verdictCode, 'CLEAN'); assert.equal(one.verdictLabel, '가져온 글');
assert.equal(one.externalPasteCount, 0); assert.equal(one.started, true);
// 제출한 글로 잡혀 피드백을 만들 수 있다
assert.equal(c.submittedText_(c.SpreadsheetApp.openById('result'), '1-3-1|가상일')[0], LONG.trim());
ok('saveFeedbackItem', T, A, '1-3-1|가상일', { summary: '근거가 분명합니다.' });
assert.equal(ok('getFeedbackDetail', T, A, '1-3-1|가상일').item.feedback.summary, '근거가 분명합니다.');

// 같은 학번은 다시 가져오지 않고, 있던 글도 그대로다
const again = bad('importStudentDoc', T, A, 'f3', { grade: '1', classNum: '3', number: '1', name: '가상삼' }); assert(again.exists);
assert.equal(roster().find(s => s.number === '1').answers[0], LONG.trim());
assert(ok('listImportFiles', T, A, URL).files.find(f => f.id === 'f1').exists, '이미 가져온 학번을 알려 주지 않음');
// 직접 쓴 학생과 섞여도 그 학생은 그대로다
const s8 = w.call('studentLoginOrRegister', { aid: A, grade: '1', classNum: '3', number: '8', name: '가상팔', password: '8888' }); assert(s8.success);
w.call('saveStudentWriting', { sessionToken: s8.sessionToken, started: true, answers: ['가상팔이 직접 쓴 글.', ''], newEvents: [], updateDoc: false });
const eight = roster().find(s => s.name === '가상팔'); assert(!eight.imported); assert.equal(eight.verdictLabel, '정상 작성');
bad('importStudentDoc', T, A, 'f3', { grade: '1', classNum: '3', number: '8', name: '가상삼' });
assert.equal(roster().find(s => s.number === '8').answers[0], '가상팔이 직접 쓴 글.');
// 아무도 모르는 비밀번호라 학생은 못 들어온다. 선생님이 새로 주면 들어와 이어 쓰고, 표시는 남는다
assert(w.call('studentLoginOrRegister', { aid: A, grade: '1', classNum: '3', number: '1', name: '가상일', password: '1234' }).error);
const pw = ok('resetStudentPassword', T, A, '1-3-1|가상일');
const newPw = pw.password || pw.newPassword || pw.pw; assert(newPw, JSON.stringify(pw));
const back = w.call('studentLoginOrRegister', { aid: A, grade: '1', classNum: '3', number: '1', name: '가상일', password: String(newPw) }); assert(back.success && !back.isNew, JSON.stringify(back).slice(0, 200));
assert.equal(back.student.answers[0], LONG.trim());
assert(w.call('saveStudentWriting', { sessionToken: back.sessionToken, started: true, answers: [LONG.trim() + ' 덧붙임.', ''], newEvents: [], activeSeconds: 30, updateDoc: false }).success);
const after = roster().find(s => s.name === '가상일'); assert.equal(after.imported, true); assert.equal(after.odd, null, '이어 쓴 뒤 기록 불일치로 잡힘');
// 마감한 과제에는 가져오지 않는다
w.props.ASSIGNMENT_ITEM_a1 = JSON.stringify(Object.assign(JSON.parse(w.props.ASSIGNMENT_ITEM_a1), { writingAllowed: false }));
bad('importStudentDoc', T, A, 'f3', { grade: '1', classNum: '3', number: '3', name: '가상삼' }); assert(ok('listImportFiles', T, A, URL).locked);
console.log('글 가져오기 시험 통과');
