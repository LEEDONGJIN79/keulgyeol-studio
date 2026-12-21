// node 시험/test_student.js : 선생님이 학생의 학번·이름을 고치는 기능 시험 (가상 학생)
const assert = require('assert'), { world } = require('./mock_gas.js');
const w = world(), T = w.token, A = 'a1';
const ok = (f, ...a) => { const r = w.call(f, ...a); assert(r && !r.error, f + ': ' + JSON.stringify(r)); return r; };
const bad = (f, ...a) => { const r = w.call(f, ...a); assert(r && r.error, f + ' 가 막히지 않음: ' + JSON.stringify(r).slice(0, 200)); return r; };
const login = (g, c, n, name, pw) => w.call('studentLoginOrRegister', { aid: A, grade: g, classNum: c, number: n, name: name, password: pw });
const save = (tok, text) => w.call('saveStudentWriting', { sessionToken: tok, started: true, answers: [text, ''], newEvents: [], updateDoc: false });
const roster = () => ok('getTeacherDashboardData', T, A, '').students;

// 가상일이 3번 자리에(원래 1번), 가상이는 제 자리 2번에 들어왔다
const s1 = login('1', '3', '3', '가상일', '1234'); assert(s1.success);
const s2 = login('1', '3', '2', '가상이', '2222'); assert(s2.success);
assert(save(s1.sessionToken, '가상일이 쓴 글이다.').success !== false);
// 진짜 3번 가상삼은 못 들어온다
assert(login('1', '3', '3', '가상삼', '3333').error, '남의 번호로 들어와짐');
const oldKey = '1-3-3|가상일';
ok('saveFeedbackItem', T, A, oldKey, { summary: '잘 썼습니다.' });

// 막히는 것
bad('updateStudentInfo', 'x.y', A, oldKey, { grade: '1', classNum: '3', number: '1', name: '가상일' });
bad('updateStudentInfo', T, A, '없는|학생', { grade: '1', classNum: '3', number: '1', name: '가상일' });
bad('updateStudentInfo', T, A, oldKey, { grade: '1', classNum: '3', number: '', name: '가상일' });
bad('updateStudentInfo', T, A, oldKey, { grade: '1', classNum: '3', number: '1', name: '=가상|일' });
const taken = bad('updateStudentInfo', T, A, oldKey, { grade: '1', classNum: '3', number: '02', name: '가상일' });
assert.equal(taken.taken, '가상이', '누가 그 번호에 있는지 알려 주지 않음');
assert.equal(roster().length, 2);

// 고친다: 01번이라고 적어도 1번이 된다
const r = ok('updateStudentInfo', T, A, oldKey, { grade: '1', classNum: '3', number: '01', name: '가상일' });
assert.equal(r.studentKey, '1-3-1|가상일'); assert.equal(r.studentIdLabel, '1-3-1');
let list = roster(); assert.equal(list.length, 2);
const me = list.find(x => x.name === '가상일'); assert.equal(me.studentKey, '1-3-1|가상일'); assert.equal(me.number, '1'); assert.equal(me.answers[0], '가상일이 쓴 글이다.');
// 피드백이 따라온다
assert.equal(ok('getFeedbackDetail', T, A, '1-3-1|가상일').item.feedback.summary, '잘 썼습니다.');
// 들어와 있던 창은 그대로 저장된다
assert(save(s1.sessionToken, '가상일이 이어서 쓴 글이다.').success !== false, '고치기 전에 들어온 창이 끊김');
assert.equal(roster().find(x => x.name === '가상일').answers[0], '가상일이 이어서 쓴 글이다.'); assert.equal(roster().length, 2);
// 새 번호와 쓰던 비밀번호로 다시 들어온다. 옛 번호로는 못 들어온다
const again = login('1', '3', '1', '가상일', '1234'); assert(again.success && !again.isNew, JSON.stringify(again).slice(0, 200));
assert.equal(again.student.answers[0], '가상일이 이어서 쓴 글이다.');
assert(login('1', '3', '1', '가상일', '9999').error, '틀린 비밀번호가 통함');
// 진짜 3번이 이제 들어온다
const s3 = login('1', '3', '3', '가상삼', '3333'); assert(s3.success && s3.isNew, '빈 번호에 못 들어옴');
assert.equal(roster().length, 3);
// 이름만 고치기: 비밀번호 그대로
ok('updateStudentInfo', T, A, '1-3-3|가상삼', { grade: '1', classNum: '3', number: '3', name: '가상셋' });
assert(login('1', '3', '3', '가상셋', '3333').success); assert(login('1', '3', '3', '가상삼', '3333').error);
// 두 번 옮겨도 비밀번호가 통하고, 새 비밀번호를 만들면 그것으로 바뀐다
ok('updateStudentInfo', T, A, '1-3-1|가상일', { grade: '2', classNum: '1', number: '7', name: '가상일' });
assert(login('2', '1', '7', '가상일', '1234').success);
assert(save(s1.sessionToken, '두 번 옮긴 뒤에도 저장된다.').success !== false);
const pw = ok('resetStudentPassword', T, A, '2-1-7|가상일').password;
assert(login('2', '1', '7', '가상일', pw).success); assert(login('2', '1', '7', '가상일', '1234').error);
// 옛 자리에 같은 이름의 다른 학생이 새로 들어오면, 옛 창이 그 학생 글을 건드리지 못한다
let off = 600000; const RealDate = Date;   // 십 분 뒤의 일로 만든다
w.ctx.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + off); } static now() { return RealDate.now() + off; } };
const twin = login('1', '3', '1', '가상일', '5555'); assert(twin.success && twin.isNew);
save(twin.sessionToken, '동명이인의 글.');
assert(save(again.sessionToken, '옛 창의 글.').error, '옛 창이 다른 학생 글을 덮어씀');
list = roster(); assert.equal(list.length, 4);
assert.equal(list.find(x => x.studentKey === '1-3-1|가상일').answers[0], '동명이인의 글.');
// 같은 값으로 저장하면 아무 일도 없다
assert.equal(ok('updateStudentInfo', T, A, '2-1-7|가상일', { grade: '2', classNum: '1', number: '7', name: '가상일' }).same, true);
// 학생 지우기: 만든 선생님만. 지우면 명단에서 사라지고, 그 번호로 다른 학생이 들어온다
ok('saveCoInvite', T, A, true, 'abcdef12'); const coId = (ok('getCoInvite', T, A).co.link.match(/[?&]co=([a-z0-9]+)/) || [])[1];
const C = ok('coTeacherLogin', A, coId, '김가상', 'abcdef12').teacherToken;
bad('deleteStudent', C, A, '1-3-2|가상이'); bad('deleteStudent', 'x.y', A, '1-3-2|가상이'); bad('deleteStudent', T, A, '없는|학생');
ok('saveFeedbackItem', T, A, '1-3-2|가상이', { summary: '지워질 피드백.' });
const before = roster().length;
ok('deleteStudent', T, A, '1-3-2|가상이');
list = roster(); assert.equal(list.length, before - 1); assert(!list.some(x => x.name === '가상이'), '지운 학생이 명단에 남음');
assert.equal(ok('getFeedbackDetail', T, A, '1-3-2|가상이').item, null, '지운 학생의 피드백이 남음');
assert(save(s2.sessionToken, '지워진 학생의 창.').error, '지운 학생의 창이 저장됨');
assert.equal(roster().length, before - 1);
const neo = login('1', '3', '2', '가상육', '6666'); assert(neo.success && neo.isNew, '지운 번호에 못 들어옴');
assert(save(neo.sessionToken, '새 학생의 글.').success !== false);
list = roster(); assert.equal(list.length, before); assert.equal(list.find(x => x.name === '가상육').answers[0], '새 학생의 글.');
// 다른 학생의 글은 그대로다
assert.equal(list.find(x => x.studentKey === '1-3-1|가상일').answers[0], '동명이인의 글.');
assert(w.books.result.sheets.find(x => x.name === '_지운학생').d.some(r => r[0] === '1-3-2|가상이'), '지운 글의 사본이 없음');
// 과제 보관: 만든 선생님만. 선택창에서 빠지고 작성이 닫히며, 다시 꺼내면 돌아온다. 학생 글은 그대로다
bad('setAssignmentArchived', C, A, true); bad('getArchivedAssignments', C); bad('setAssignmentArchived', T, 'zzz', true);
assert.equal(ok('getArchivedAssignments', T).items.length, 0);
ok('setAssignmentArchived', T, A, true);
let dd = ok('getTeacherDashboardData', T, A, ''); assert.equal(dd.assignments.length, 0, '보관한 과제가 선택창에 남음');
assert.deepEqual(ok('getArchivedAssignments', T).items.map(x => x.aid), [A]);
assert(save(neo.sessionToken, '보관한 뒤의 글.').error, '보관한 과제에 글이 저장됨');
ok('setAssignmentArchived', T, A, false);
dd = ok('getTeacherDashboardData', T, A, ''); assert.equal(dd.assignments.length, 1); assert.equal(dd.students.length, before);
assert.equal(dd.currentAssignment.writingAllowed, false, '다시 꺼낸 과제가 저절로 열림');
assert.equal(dd.students.find(x => x.name === '가상육').answers[0], '새 학생의 글.');
assert.equal(ok('getArchivedAssignments', T).items.length, 0);
// 업데이트 안내에 보여 줄 변경 항목: 받지 못해도 오류 없이 빈 목록을 준다
bad('getUpdateNotes', 'x.y'); assert.deepEqual(ok('getUpdateNotes', T).notes, {});
console.log('학생 정보 고치기 시험 통과');
