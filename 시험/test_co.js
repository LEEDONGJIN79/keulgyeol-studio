// node 시험/test_co.js : 함께 보기(동료 교사) 시험 (가상 학생)
const assert = require('assert'), { world } = require('./mock_gas.js');
const w = world(), T = w.token, A = 'a1';
const ok = (f, ...a) => { const r = w.call(f, ...a); assert(r && !r.error, f + ': ' + JSON.stringify(r)); return r; };
const bad = (f, ...a) => { const r = w.call(f, ...a); assert(r && r.error, f + ' 가 막히지 않음: ' + JSON.stringify(r).slice(0, 200)); return r; };
const s = ok('studentLoginOrRegister', { aid: A, grade: '1', classNum: '3', number: '1', name: '가상일', password: '1234' });
ok('saveStudentWriting', { sessionToken: s.sessionToken, started: true, answers: ['가상일이 쓴 글이다.', ''], newEvents: [], updateDoc: false });
const key = ok('getTeacherDashboardData', T, A, '').students[0].studentKey;
// 처음에는 꺼져 있고, 만든 선생님만 켠다
let v = ok('getCoInvite', T, A).co; assert.equal(v.on, false); assert.equal(v.link, '');
bad('getCoInvite', 'x.y', A); bad('saveCoInvite', 'x.y', A, true, 'abcdef12');
bad('saveCoInvite', T, A, true, ''); bad('saveCoInvite', T, A, true, '123');
bad('coTeacherLogin', A, 'anything', '김가상', 'abcdef12');
v = ok('saveCoInvite', T, A, true, 'abcdef12').co; assert(v.on && v.hasPassword);
const dash = ok('getTeacherDashboardData', T, A, '');
assert.equal(dash.currentAssignment.coOn, true); assert(!('co' in dash.currentAssignment), '초대 정보가 화면으로 나감'); assert.equal(dash.co, null);
assert(!JSON.stringify(dash).includes('hash'), '비밀번호 흔적이 화면으로 나감');
const id = (v.link.match(/[?&]co=([a-z0-9]+)/) || [])[1]; assert(id, '초대 번호');
// 들어오기
bad('coTeacherLogin', A, id, '', 'abcdef12'); bad('coTeacherLogin', A, id, '김가상', 'wrong-pw'); bad('coTeacherLogin', A, 'zzz', '김가상', 'abcdef12');
const C = ok('coTeacherLogin', A, id, ' 김가상|<b> ', 'abcdef12'); assert.equal(C.name, '김가상 b');
assert.deepEqual(ok('getCoInvite', T, A).co.people.map(p => p.name), ['김가상 b']);
// 초대받은 과제 하나만 본다
const d = ok('getTeacherDashboardData', C.teacherToken, 'a2', '');
assert.equal(d.assignments.length, 1); assert.equal(d.currentAssignment.aid, A); assert.equal(d.co.name, '김가상 b'); assert.equal(d.students.length, 1);
assert(!JSON.stringify(d).includes('hash'));
// 함께 할 수 있는 일
ok('getFeedbackSettings', C.teacherToken, A); ok('getFeedbackDetail', C.teacherToken, A, key); ok('getClassReport', C.teacherToken, A);
let it = ok('saveFeedbackItem', C.teacherToken, A, key, { summary: '잘 썼습니다.' }).item; assert.equal(it.meta.by, '김가상 b');
ok('returnFeedback', C.teacherToken, A, [key], {});
it = ok('getFeedbackDetail', T, A, key).item; assert.equal(it.status, 'returned'); assert.equal(it.meta.returnedBy, '김가상 b');
it = ok('saveFeedbackItem', T, A, key, { summary: '만든 선생님이 고침.' }).item; assert.equal(it.meta.by, '', '만든 선생님이 고치면 이름이 빈다');
// 할 수 없는 일
bad('createAssignmentFromTeacher', C.teacherToken, { name: 'x', questions: [{ title: 'q' }] });
bad('updateAssignmentSettings', C.teacherToken, A, { writingAllowed: false }, '');
bad('saveCoInvite', C.teacherToken, A, false, ''); bad('getCoInvite', C.teacherToken, A);
bad('getFeedbackDetail', C.teacherToken, 'a2', key); bad('getClassReport', C.teacherToken, 'a2');
for (const f of ['saveTeacherWebAppUrl', 'createShareableTemplate', 'setUiTheme', 'setUiLang']) bad(f, C.teacherToken, 'x');
assert(!w.ctx.verifyTeacherToken_(C.teacherToken), '동료의 표가 만든 선생님 표로 통함');
// 끄면 바로 끊긴다. 다시 켜면 같은 비밀번호로 다시 들어온다
ok('saveCoInvite', T, A, false, ''); bad('getTeacherDashboardData', C.teacherToken, A, ''); bad('getFeedbackDetail', C.teacherToken, A, key); bad('coTeacherLogin', A, id, '김가상', 'abcdef12');
ok('saveCoInvite', T, A, true, ''); ok('getFeedbackDetail', C.teacherToken, A, key);
// 비밀번호를 바꾸면 전에 들어온 사람은 끊기고 링크도 바뀐다
const v2 = ok('saveCoInvite', T, A, true, 'newpass99').co; assert.notEqual(v2.link, v.link); assert.equal(v2.people.length, 0);
bad('getFeedbackDetail', C.teacherToken, A, key); bad('coTeacherLogin', A, id, '김가상', 'newpass99');
// 학생 화면에는 초대 정보가 가지 않는다
const again = ok('studentLoginOrRegister', { aid: A, grade: '1', classNum: '3', number: '1', name: '가상일', password: '1234' });
assert(!/"co"|hash/.test(JSON.stringify(again)), '학생에게 초대 정보가 감');
console.log('함께 보기 시험 통과');
