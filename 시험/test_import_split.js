// node 시험/test_import_split.js : 활동지 꼴의 문서를 문항별로 나눠 가져오는 기능 시험 (가상 학생)
const assert = require('assert'), { world } = require('./mock_gas.js');
const w = world(), T = w.token, c = w.ctx;
// 활동지: 학번·이름 표, 고른 인물·논제 표, 번호 제목 셋과 안내 한 줄씩. 표 안의 글은 줄마다 나온다
const sheet = (id, name, who, thesis, a1, a2, a3, opt = {}) => ['', '학번', id, '이름', name, '고른 인물', who, '나의 논제', thesis,
  opt.noTitle1 ? '1. 장면' : '1. 내가 주목한 장면', '인물의 성격이 드러나는 장면을 골라 써 보세요.', a1, '',
  '2. 이 인물은 어떤 사람인가?', '말과 행동을 근거로 정리해 보세요.', a2,
  '3.  나의 논제와 답 ', '나의 판단과 근거를 밝혀 써 보세요.', a3, ''].join('\n');
const FILES = [
  { id: 'f1', name: '활동지 - 가', text: sheet('20411', '가상일', '오디세우스', '오디세우스는 비겁했다.', '가상일의 장면.\n둘째 줄.', '가상일의 인물 분석.', '가상일의 논제와 답.') },
  { id: 'f2', name: '활동지 - 나', text: sheet('20412', '가상이', '오디세우스', '오디세우스는 지혜로웠다.', '가상이의 장면.', '가상이의 인물 분석.', '가상이의 논제와 답.') },
  { id: 'f3', name: '활동지 - 다', text: sheet('2-4-13', '가상삼', '페넬로페', '페넬로페는 강했다.', '가상삼의 장면.', '가상삼의 인물 분석.', '') },
  { id: 'f4', name: '20414 가상사', text: sheet('', '', '텔레마코스', '텔레마코스는 자랐다.', '가상사의 장면.', '가상사의 인물 분석.', '가상사의 논제와 답.', { noTitle1: true }) },
  { id: 'f5', name: '20415 가상오', text: '학번: 20415\n이름: 가상오\n양식 없이 쓴 글이다.' }
].map(f => Object.assign(f, { type: 'gdoc' }));
const iter = l => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
const file = f => ({ getId: () => f.id, getName: () => f.name, getMimeType: () => f.type });
c.MimeType = { GOOGLE_DOCS: 'gdoc' };
c.DriveApp.getFolderById = () => ({ getName: () => '받은 글', getFilesByType: () => iter(FILES.map(file)), getFiles: () => iter(FILES.map(file)) });
c.DriveApp.getFileById = id => { const f = FILES.find(x => x.id === id); if (!f) throw Error('없음'); return file(f); };
const realOpen = c.DocumentApp.openById;
c.DocumentApp.openById = id => { const f = FILES.find(x => x.id === id); return f ? { getBody: () => ({ getText: () => f.text }) } : realOpen(id); };
const ok = (f, ...a) => { const r = w.call(f, ...a); assert(r && !r.error, f + ': ' + JSON.stringify(r)); return r; };
const URL = 'https://drive.google.com/drive/folders/FOLDERFOLDERFOLDER1234';

// 과제 없이 폴더 살피기: 학번·이름은 문서 안에서, 제목 후보는 여러 문서에 똑같이 있는 줄에서
const s = ok('scanImportFolder', T, URL, '');
const byId = Object.fromEntries(s.files.map(f => [f.id, f]));
assert.deepStrictEqual([byId.f1.grade, byId.f1.classNum, byId.f1.number, byId.f1.name], ['2', '4', '11', '가상일']);
assert.deepStrictEqual([byId.f3.grade, byId.f3.classNum, byId.f3.number, byId.f3.name], ['2', '4', '13', '가상삼']);
assert.deepStrictEqual([byId.f4.number, byId.f4.name], ['14', '가상사']); assert.deepStrictEqual([byId.f5.number, byId.f5.name], ['15', '가상오']);
const com = s.common.map(x => x.text);
for (const t of ['고른 인물', '나의 논제', '2. 이 인물은 어떤 사람인가?', '말과 행동을 근거로 정리해 보세요.', '3. 나의 논제와 답', '나의 판단과 근거를 밝혀 써 보세요.']) assert(com.includes(t), '후보에 없음: ' + t + ' / ' + com.join(' | '));
assert(!com.some(t => /가상|학번|이름|^204|비겁|지혜/.test(t)), '후보에 학생 글이나 학번·이름이 섞임: ' + com.join(' | '));
assert(!JSON.stringify(s).includes('장면.'), '살피기 결과에 학생 글이 들어 있음');
assert(s.common.find(x => x.text === '말과 행동을 근거로 정리해 보세요.').adj, '안내문이 제목 바로 아래라는 표시가 없음');
assert(!s.common.find(x => x.text === '2. 이 인물은 어떤 사람인가?').adj);

// 나누기
const TITLES = ['내가 주목한 장면', '이 인물은 어떤 사람인가?', '나의 논제와 답'], DROP = ['인물의 성격이 드러나는 장면을 골라 써 보세요.', '말과 행동을 근거로 정리해 보세요.', '나의 판단과 근거를 밝혀 써 보세요.'];
const pv = ok('previewImportSplit', T, 'f1', { titles: TITLES, drop: DROP });
assert(pv.split); assert.deepStrictEqual(pv.answers, ['고른 인물\n오디세우스\n나의 논제\n오디세우스는 비겁했다.\n\n가상일의 장면.\n둘째 줄.', '가상일의 인물 분석.', '가상일의 논제와 답.']);
assert.deepStrictEqual(ok('previewImportSplit', T, 'f1', { titles: TITLES, drop: DROP, preface: false }).answers[0], '가상일의 장면.\n둘째 줄.');
// 안내문을 알려 주지 않으면 답에 남는다(틀리게 지우지 않는다)
assert(ok('previewImportSplit', T, 'f1', { titles: TITLES, drop: [], preface: false }).answers[1].startsWith('말과 행동을 근거로'));
// 제목을 못 찾은 문서는 나누지 않고 통째로, 어느 제목인지 알려 준다
const p4 = ok('previewImportSplit', T, 'f4', { titles: TITLES, drop: DROP }); assert(!p4.split); assert.deepStrictEqual(p4.missing, [0]); assert.equal(p4.answers.length, 1); assert(p4.answers[0].includes('가상사의 논제와 답.'));
const p5 = ok('previewImportSplit', T, 'f5', { whole: true }); assert.equal(p5.answers[0], '양식 없이 쓴 글이다.', '학번·이름 줄이 글에 남음');
assert(w.call('previewImportSplit', 'x.y', 'f1', {}).error);

// 문항 셋인 과제에 가져오기
w.props.ASSIGNMENT_ITEM_a1 = JSON.stringify(Object.assign(JSON.parse(w.props.ASSIGNMENT_ITEM_a1), { questions: TITLES.map((t, i) => ({ title: (i + 1) + '. ' + t, guide: DROP[i] })) }));
const A = 'a1', roster = () => ok('getTeacherDashboardData', T, A, '').students;
const r1 = ok('importStudentDoc', T, A, 'f1', byId.f1, { titles: TITLES, drop: DROP }); assert(r1.split && !r1.unsplit);
// 화면이 기준을 보내지 않아도 과제의 문항 제목과 작성 조건으로 나눈다
const r2 = ok('importStudentDoc', T, A, 'f2', byId.f2); assert(r2.split);
const r3 = ok('importStudentDoc', T, A, 'f3', byId.f3); assert(r3.split, '답 하나가 비어도 나눠야 함');
const r4 = ok('importStudentDoc', T, A, 'f4', byId.f4); assert(!r4.split && r4.unsplit, '나누지 못한 것을 알려 주지 않음');
const r5 = ok('importStudentDoc', T, A, 'f5', byId.f5, { whole: true }); assert(!r5.split && !r5.unsplit);
const list = roster(); assert.equal(list.length, 5);
const st = n => list.find(x => x.name === n);
assert.deepStrictEqual(st('가상일').answers, pv.answers);
assert.deepStrictEqual(st('가상이').answers.slice(1), ['가상이의 인물 분석.', '가상이의 논제와 답.']);
assert.deepStrictEqual(st('가상삼').answers.slice(1), ['가상삼의 인물 분석.', '']);
assert(st('가상사').answers[0].includes('가상사의 논제와 답.') && st('가상사').answers[1] === '' && !st('가상사').answers[0].includes('20414'));
assert.deepStrictEqual(st('가상오').answers, ['양식 없이 쓴 글이다.', '', '']);
assert(list.every(x => x.imported && x.odd === null && x.verdictLabel === '가져온 글'));
assert(!JSON.stringify(list.map(x => x.answers)).match(/학번|가상일\n|20411/), '학번·이름 줄이 답에 남음');
// 과제를 주고 살피면 이미 있는 학번과 과제의 문항 제목을 알려 준다
const s2 = ok('scanImportFolder', T, URL, A); assert(s2.files.every(f => f.exists)); assert.equal(s2.questions, 3); assert.deepStrictEqual(s2.titles, TITLES.map((t, i) => (i + 1) + '. ' + t));
assert.deepStrictEqual(ok('listImportFiles', T, A, URL).files.length, 5);
console.log('문항별로 나눠 가져오기 시험 통과');
// '이름'으로 시작하는 글을 이름 칸으로 잘못 읽지 않는다
const d0 = c.importDocId_(['이름이 무엇인지는 중요하지 않다.', '학번을 적지 않았다.']); assert.equal(d0.name, ''); assert.equal(Object.keys(d0.skip).length, 0);
