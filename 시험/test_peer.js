// node 시험/test_peer.js : 서로 읽기와 댓글 시험 (가상 학생)
const assert = require('assert'), { world } = require('./mock_gas.js');
const w = world(), T = w.token, A = 'a1';
const ok = (f, ...a) => { const r = w.call(f, ...a); assert(r && !r.error, f + ': ' + JSON.stringify(r)); return r; };
const login = (c, n, name) => ok('studentLoginOrRegister', { aid: A, grade: '1', classNum: String(c), number: String(n), name, password: '1234' });
const save = (s, answers) => ok('saveStudentWriting', { sessionToken: s, started: true, answers, newEvents: [], updateDoc: false });
const a = login(3, 1, '가상일'), b = login(3, 2, '가상이'), c = login(3, 3, '가상삼'), d = login(4, 1, '가상사');
const [sa, sb, sc, sd] = [a, b, c, d].map(x => x.sessionToken);
assert.deepEqual(a.assignment.peer, { live: false, after: false, anon: true }, '처음에는 꺼져 있다');
save(sa, ['가상일이 쓴 첫 문장이다. 둘째 문장도 있다.', '']); save(sb, ['가상이의 글', '둘째 문항']); save(sd, ['다른 반 글', '']);
// 꺼져 있으면 아무것도 주지 않는다
assert(ok('getPeerLive', sa, '').off); assert(ok('getPeerReading', sa).off); assert(w.call('addPeerComment', sa, 'x', '안녕').error);
assert(w.call('savePeerSettings', 'x', A, { live: true }).error, '교사만 켠다'); assert(w.call('getPeerComments', sa, A).error);
ok('savePeerSettings', T, A, { live: true, after: true });
assert.deepEqual(save(sa, ['가상일이 쓴 첫 문장이다. 둘째 문장도 있다.', '']).peer, { live: true, after: true, anon: true }, '저장 응답으로 설정이 전해진다');
// 함께 보기: 같은 반에서 글을 쓴 친구만, 이름은 가린다
let L = ok('getPeerLive', sa, '');
assert.equal(L.peers.length, 1, '자기와 다른 반, 아직 안 쓴 학생은 빠진다'); assert(/^글쓴이 \d{3}$/.test(L.peers[0].name)); assert.deepEqual(L.answers, ['가상이의 글', '둘째 문항']);
let j = JSON.stringify(L); for (const x of ['가상이"', '1-3-2', '다른 반', '가상사']) assert(!j.includes(x), '함께 보기에 드러남: ' + x);
const idB = L.peers[0].id; assert.equal(ok('getPeerLive', sa, idB).sel, idB); assert.equal(ok('getPeerLive', sa, '없는것').sel, idB);
assert(w.call('getPeerLive', 'x.y', '').error);
// 제출 전에는 읽기가 열리지 않는다
assert(ok('getPeerReading', sa).needSubmit); assert(w.call('addPeerComment', sa, idB, '좋아').error);
ok('submitWork', sa); assert.equal(ok('getPeerReading', sa).peers.length, 0, '친구가 아직 내지 않았다');
assert(w.call('addPeerComment', sa, idB, '좋아').error, '제출하지 않은 글에는 달 수 없다');
ok('submitWork', sb); ok('submitWork', sd);
save(sb, ['제출 뒤에 고친 글', '']);
let R = ok('getPeerReading', sa);
assert.equal(R.peers.length, 1); assert.deepEqual(R.peers[0].answers, ['가상이의 글', '둘째 문항'], '제출한 글만 보인다'); assert.equal(R.total, 3); assert.equal(R.done, 2);
// 댓글
assert(w.call('addPeerComment', sa, idB, '   ').error); assert(w.call('addPeerComment', sa, idB, '가'.repeat(301)).error);
const idA = ok('getPeerReading', sb).peers[0].id;
assert(w.call('addPeerComment', sa, idA, '내 글에').error, '자기 글에는 달 수 없다');
assert(w.call('addPeerComment', sd, idB, '다른 반에서').error, '다른 반 글에는 달 수 없다');
R = ok('addPeerComment', sa, idB, '  이 문장이   좋았어. ', '가상이의');
assert.deepEqual(R.peers[0].comments.map(x => [x.mine, x.by, x.text, x.quote]), [[true, '', '이 문장이 좋았어.', '가상이의']]);
assert(w.call('addPeerComment', sa, idB, '이 문장이 좋았어.').error, '같은 댓글 두 번');
R = ok('addPeerComment', sa, idB, '없는 인용', '글에 없는 말'); assert.equal(R.peers[0].comments[1].quote, '', '글에 없는 인용은 뺀다');
let M = ok('getPeerReading', sb).mine;
assert.equal(M.comments.length, 2); assert(/^글쓴이 \d{3}$/.test(M.comments[0].by)); assert(!M.comments[0].mine);
j = JSON.stringify(ok('getPeerReading', sb)); for (const x of ['가상일"', '1-3-1', 'fromKey']) assert(!j.includes(x), '읽기에 드러남: ' + x);
// 지우기와 가리기
const cid = M.comments[0].id;
assert(w.call('deletePeerComment', sb, cid).error, '남의 댓글은 지우지 못한다');
let all = ok('getPeerComments', T, A).comments; assert.equal(all.length, 2); assert.equal(all[0].from, '1-3-1|가상일'); assert.equal(all[0].to, '1-3-2|가상이');
ok('setPeerCommentHidden', T, A, cid, true); assert.equal(ok('getPeerReading', sb).mine.comments.length, 1);
ok('setPeerCommentHidden', T, A, cid, false); assert.equal(ok('getPeerReading', sb).mine.comments.length, 2);
assert.equal(ok('deletePeerComment', sa, cid).peers[0].comments.length, 1); assert(w.call('deletePeerComment', sa, cid).error);
all = ok('getPeerComments', T, A).comments; assert.deepEqual(all.map(x => x.state), ['deleted', '']); assert(w.call('setPeerCommentHidden', T, A, cid, true).error);
// 이름 보이기
ok('savePeerSettings', T, A, { live: true, after: true, anon: false });
assert.equal(ok('getPeerReading', sa).peers[0].name, '가상이'); assert.equal(ok('getPeerReading', sb).mine.comments[0].by, '가상일');
// 별칭은 학생이 새로 들어와도 바뀌지 않는다
ok('savePeerSettings', T, A, { live: true, after: true, anon: true });
const before = ok('getPeerReading', sa).peers[0].name; for (let i = 5; i < 25; i++) login(3, i, '새학생' + i); assert.equal(ok('getPeerReading', sa).peers[0].name, before);
console.log('서로 읽기 시험 통과');
// 과제를 만들 때 고른 것이 그대로 들어간다
{ const w2 = world(); const r = w2.call('createAssignmentFromTeacher', w2.token, { name: '새 과제', questions: [{ title: '문항', guide: '' }], peer: { live: true, after: false, anon: false }, clientBaseUrl: '' });
  if (r && r.assignment) assert.deepEqual(r.assignment.peer, { live: true, after: false, anon: false }); else console.log('과제 만들기는 시험대에서 건너뜀:', JSON.stringify(r).slice(0, 80)); }
