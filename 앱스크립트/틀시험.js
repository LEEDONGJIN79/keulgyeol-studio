// 틀(Shell.js)을 실제 구글에서 시험할 때만 묶음 끝에 붙이는 코드. 출시용 묶음에는 들어가지 않는다.
var ggRealDoGet_ = ggDoGet_;
function ggTestEcho(a, b) { return { a: a, b: b === undefined ? 'undefined' : b, n: arguments.length, ver: APP_VERSION }; }
function ggTestSave(s) { CacheService.getScriptCache().put('ggtest', String(s).slice(0, 5000), 600); return 'saved'; }
function ggTestSecret_() { return 'secret'; }
ggDoGet_ = function (e) {
  var p = (e && e.parameter) || {}, t0 = Date.now(), o;
  if (!p.t) return ggRealDoGet_(e);
  try {
    if (p.t === 'state') o = ggState_();
    else if (p.t === 'install') o = ggInstall_(p.v);
    else if (p.t === 'clear') { ggClear_(); o = { ok: 1 }; }
    else if (p.t === 'flush') { var m = GG.meta, ks = ['gg:active']; if (m.parts) Object.keys(m.parts).forEach(function (k) { ks.push('gg:' + m.version + ':' + k); }); CacheService.getScriptCache().removeAll(ks); o = { removed: ks.length }; }
    else if (p.t === 'html') { var h = ggHtml_(p.name); o = { len: h.length, head: h.slice(0, 40) }; }
    else if (p.t === 'inc') { o = { len: include_(p.name).length, i18n: i18nTag_('en').length }; }
    else if (p.t === 'latest') o = { latest: ggLatest_(true) };
    else if (p.t === 'props') { var ks2 = PropertiesService.getDocumentProperties().getKeys(); o = { keys: ks2.length }; }
    else if (p.t === 'saved') o = { saved: CacheService.getScriptCache().get('ggtest') };
    else if (p.t === 'page') {
      var tpl = HtmlService.createTemplate('<html><head>/*SHIM*/</head><body><pre id="o">wait</pre><div style="display:none"><?!= include_("qrlib").length ?></div><script>var B=<?!= bootJson ?>,out={boot:B.x,qr:typeof qrcode},n=0;function done(){if(++n<4)return;var s=JSON.stringify(out);document.getElementById("o").textContent=s;ggRun.ggTestSave(s)}'
        + 'ggRun.withSuccessHandler(function(v){out.echo=v;done()}).withFailureHandler(function(e){out.echo="FAIL "+e;done()}).ggTestEcho("가",undefined);'
        + 'ggRun.withSuccessHandler(function(v){out.secret=v;done()}).withFailureHandler(function(e){out.secret="막힘: "+e.message;done()}).ggTestSecret_();'
        + 'ggRun.withSuccessHandler(function(v){out.none=v;done()}).withFailureHandler(function(e){out.none="막힘: "+e.message;done()}).noSuchFunction(1);'
        + 'ggRun.withUserObject({u:7}).withSuccessHandler(function(v,u){out.user=u&&u.u;done()}).withFailureHandler(function(e){out.user="FAIL "+e;done()}).ggTestEcho(1,2);'
        + '<\/script></body></html>');
      tpl.bootJson = JSON.stringify({ x: 'boot-ok' });
      return tpl.evaluate();
    }
    else if (p.t === 'peer') o = ggTestPeer_();
    else if (p.t === 'co') o = ggTestCo_();
    else if (p.t === 'student') o = ggTestStudent_();
    else if (p.t === 'import') o = ggTestImport_();
    else if (p.t === 'import2') o = ggTestImportSplit_();
    else if (p.t === 'impsetup') o = ggTestImpSetup_(Number(p.n) || 8);
    else if (p.t === 'impone') o = ggTestImpOne_(p.aid, p.file, p.no);
    else if (p.t === 'impdone') o = ggTestImpDone_(p.aid, p.folder);
    else if (p.t === 'forget') { var Tk = createTeacherToken_(), ca = CacheService.getScriptCache(); ca.put('gg:latest', '0.0.1', 3600); var b4 = ggUpdateInfo(Tk).latest, bad = forgetLatestVersion('x.y'), fr = forgetLatestVersion(Tk), af = ggUpdateInfo(Tk); o = { before: b4, blocked: !!bad.error, forgot: fr.success === true, after: af.latest, newer: af.newer, version: af.version }; }
    else if (p.t === 'base') { var sp = PropertiesService.getScriptProperties(); if (p.clear === '1') { sp.deleteProperty(PROP_WEBAPP_BASE_URL); sp.deleteProperty(PROP_WEBAPP_VERIFIED_PAIR); } o = { before: sp.getProperty(PROP_WEBAPP_BASE_URL) || '', got: p.run === '1' ? resolveWebAppBaseUrl_(String(p.base || '')) : '(안 돌림)', after: sp.getProperty(PROP_WEBAPP_BASE_URL) || '' }; }
    else o = { error: 'unknown test' };
  } catch (err) { o = { error: String(err && err.stack || err).slice(0, 500) }; }
  o.ms = Date.now() - t0; o.boot = GG.ms; o.from = GG.from; o.version = GG.version;
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
};

/** 서로 읽기를 실제 구글에서 가상 학생으로 돌려 본다. 시험용 과제를 하나 만들고, 끝나면 '지금 과제'를 원래대로 돌려놓는다. */
function ggTestPeer_() {
  var log = [], t0 = Date.now(), prev = getActiveAid_(), T = createTeacherToken_(), aid = '';
  function ok(name, cond, extra) { log.push((cond ? 'OK   ' : 'FAIL ') + name + ' (' + (Date.now() - t0) + 'ms)' + (cond ? '' : ' ' + JSON.stringify(extra === undefined ? null : extra).slice(0, 240))); }
  try {
    var made = createAssignmentFromTeacher(T, { name: '서로 읽기 시험 (지워도 됩니다) ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss'), questions: [{ title: '문항 1', guide: '' }, { title: '문항 2', guide: '' }], peer: { live: true, after: true, anon: true }, clientBaseUrl: '' });
    ok('과제 만들기', made && made.assignment && made.assignment.aid, made);
    aid = made.assignment.aid;
    ok('과제에 서로 읽기 설정이 저장됨', JSON.stringify(made.assignment.peer) === JSON.stringify({ live: true, after: true, anon: true }), made.assignment.peer);
    var login = function (c, n, name) { return studentLoginOrRegister({ aid: aid, grade: '1', classNum: String(c), number: String(n), name: name, password: '1234' }); };
    var a = login(3, 1, '가상일'), b = login(3, 2, '가상이'), d = login(4, 1, '가상사');
    ok('가상 학생 세 명 들어옴', a.sessionToken && b.sessionToken && d.sessionToken, [a.error, b.error, d.error]);
    var sa = a.sessionToken, sb = b.sessionToken, sd = d.sessionToken;
    var save = function (s, answers) { return saveStudentWriting({ sessionToken: s, started: true, answers: answers, newEvents: [], updateDoc: false }); };
    var r1 = save(sa, ['가상일이 쓴 첫 문장이다. 둘째 문장도 있다.', '']), r2 = save(sb, ['가상이의 글', '둘째 문항']), r3 = save(sd, ['다른 반 글', '']);
    ok('글 저장, 응답에 서로 읽기 설정', !r1.error && !r2.error && !r3.error && r1.peer && r1.peer.live === true, [r1, r2]);
    var L = getPeerLive(sa, '');
    ok('함께 보기: 같은 반 친구 한 명만', L && L.peers && L.peers.length === 1, L);
    ok('함께 보기: 이름을 가림', /^글쓴이 \d{3}$/.test(L.peers[0].name) && JSON.stringify(L).indexOf('가상이"') === -1 && JSON.stringify(L).indexOf('다른 반') === -1, L);
    ok('함께 보기: 친구 글 내용', JSON.stringify(L.answers) === JSON.stringify(['가상이의 글', '둘째 문항']), L.answers);
    var idB = L.peers[0].id, tA = Date.now(), L2 = getPeerLive(sa, idB), tB = Date.now() - tA;
    ok('함께 보기 두 번째(캐시) ' + tB + 'ms', L2.sel === idB, L2);
    ok('제출 전에는 읽기가 열리지 않음', getPeerReading(sa).needSubmit === true);
    ok('제출', !submitWork(sa).error && !submitWork(sb).error && !submitWork(sd).error);
    var R = getPeerReading(sa);
    ok('읽기: 제출한 같은 반 글 한 편', R.peers && R.peers.length === 1 && JSON.stringify(R.peers[0].answers) === JSON.stringify(['가상이의 글', '둘째 문항']), R);
    var C1 = addPeerComment(sa, idB, '  이 문장이   좋았어. ', '가상이의');
    ok('댓글 달기', C1.peers && C1.peers[0].comments.length === 1 && C1.peers[0].comments[0].text === '이 문장이 좋았어.', C1);
    ok('다른 반 글에는 달 수 없음', !!addPeerComment(sd, idB, '다른 반에서').error);
    ok('같은 댓글 두 번은 막음', !!addPeerComment(sa, idB, '이 문장이 좋았어.').error);
    var M = getPeerReading(sb).mine;
    ok('받은 댓글이 보이고 쓴 사람은 가려짐', M && M.comments.length === 1 && /^글쓴이 \d{3}$/.test(M.comments[0].by), M);
    var cid = M.comments[0].id, all = getPeerComments(T, aid).comments;
    ok('교사는 누가 누구에게 썼는지 봄', all.length === 1 && all[0].from === '1-3-1|가상일' && all[0].to === '1-3-2|가상이', all);
    ok('교사가 가리면 안 보임', !setPeerCommentHidden(T, aid, cid, true).error && getPeerReading(sb).mine.comments.length === 0);
    ok('교사가 다시 보이게 함', !setPeerCommentHidden(T, aid, cid, false).error && getPeerReading(sb).mine.comments.length === 1);
    ok('남의 댓글은 지우지 못함', !!deletePeerComment(sb, cid).error);
    ok('자기 댓글 지우기', deletePeerComment(sa, cid).peers[0].comments.length === 0);
    ok('이름 보이기로 바꿈', !savePeerSettings(T, aid, { live: true, after: true, anon: false }).error && getPeerReading(sa).peers[0].name === '가상이');
    ok('설정 끄기', !savePeerSettings(T, aid, { live: false, after: false, anon: true }).error && getPeerLive(sa, '').off === true);
  } catch (e) {
    log.push('ERROR ' + String(e && e.stack || e).slice(0, 400));
  } finally {
    if (prev) PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, prev);
  }
  return { aid: aid, fail: log.filter(function (x) { return x.indexOf('OK') !== 0; }).length, log: log };
}

/** 함께 보기(동료 교사)를 실제 구글에서 가상 학생으로 돌려 본다. 시험용 과제를 하나 만들고, 끝나면 '지금 과제'를 원래대로 돌려놓는다. */
function ggTestCo_() {
  var log = [], t0 = Date.now(), prev = getActiveAid_(), T = createTeacherToken_(), aid = '';
  function ok(name, cond, extra) { log.push((cond ? 'OK   ' : 'FAIL ') + name + ' (' + (Date.now() - t0) + 'ms)' + (cond ? '' : ' ' + JSON.stringify(extra === undefined ? null : extra).slice(0, 240))); }
  try {
    var others = listAllAssignments_().map(function (x) { return x.aid; });
    var made = createAssignmentFromTeacher(T, { name: '함께 보기 시험 (지워도 됩니다) ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss'), questions: [{ title: '문항 1', guide: '' }], clientBaseUrl: '' });
    ok('과제 만들기', made && made.assignment && made.assignment.aid, made);
    aid = made.assignment.aid;
    var st = studentLoginOrRegister({ aid: aid, grade: '1', classNum: '3', number: '1', name: '가상일', password: '1234' });
    ok('가상 학생 들어와 글 저장', st.sessionToken && !saveStudentWriting({ sessionToken: st.sessionToken, started: true, answers: ['가상일이 쓴 글이다.'], newEvents: [], updateDoc: false }).error, st.error);
    var key = '1-3-1|가상일', pw1 = 'co-' + Utilities.getUuid().substring(0, 8), pw2 = 'co-' + Utilities.getUuid().substring(0, 8);
    var v = getCoInvite(T, aid).co;
    ok('처음에는 꺼져 있음', v && v.on === false && v.link === '', v);
    ok('비밀번호 없이는 켜지 못함', !!saveCoInvite(T, aid, true, '').error);
    ok('짧은 비밀번호는 막음', !!saveCoInvite(T, aid, true, '123').error);
    v = saveCoInvite(T, aid, true, pw1).co;
    ok('켜짐', v && v.on && v.hasPassword, v);
    ok('링크가 이 웹앱 주소로 만들어짐', /^https:\/\/script\.google\.com\/.+\/exec\?mode=teacher&aid=.+&co=[a-z0-9]{20}$/.test(v.link), v.link.replace(/\/s\/[^/]+/, '/s/…'));
    var id = (v.link.match(/[?&]co=([a-z0-9]+)/) || [])[1] || '';
    var dash = getTeacherDashboardData(T, aid, '');
    ok('만든 선생님 화면에 비밀번호 흔적이 없음', dash.currentAssignment.coOn === true && !('co' in dash.currentAssignment) && JSON.stringify(dash).indexOf('hash') === -1);
    ok('틀린 비밀번호는 막음', !!coTeacherLogin(aid, id, '김가상', 'wrong-pw').error);
    ok('이름이 없으면 막음', !!coTeacherLogin(aid, id, '', pw1).error);
    ok('틀린 초대 번호는 막음', !!coTeacherLogin(aid, 'zzz', '김가상', pw1).error);
    var C = coTeacherLogin(aid, id, ' 김가상|<b> ', pw1);
    ok('동료 선생님 들어옴, 이름 다듬음', C.teacherToken && C.name === '김가상 b', C.error || C.name);
    var ct = C.teacherToken;
    ok('들어온 사람 목록', JSON.stringify(getCoInvite(T, aid).co.people.map(function (p) { return p.name; })) === '["김가상 b"]');
    var d = getTeacherDashboardData(ct, others[0] || 'none', '');
    ok('초대받은 과제 하나만 보임', d.assignments && d.assignments.length === 1 && d.currentAssignment.aid === aid && d.students.length === 1 && JSON.stringify(d).indexOf('hash') === -1, { n: d.assignments && d.assignments.length, e: d.error });
    ok('동료 화면에 드라이브 폴더·교사 링크가 없음', !d.currentAssignment.teacherDashboardLink && d.co && d.co.name === '김가상 b', d.co);
    ok('동료가 학생 글과 피드백을 봄', !getFeedbackDetail(ct, aid, key).error && !getFeedbackSettings(ct, aid).error && !getClassReport(ct, aid).error);
    var it = saveFeedbackItem(ct, aid, key, { summary: '잘 썼습니다.' });
    ok('동료가 고치면 이름이 남음', it.item && it.item.meta.by === '김가상 b', it);
    ok('동료가 돌려줌', !returnFeedback(ct, aid, [key], {}).error);
    it = getFeedbackDetail(T, aid, key).item;
    ok('돌려준 사람 이름이 남음', it && it.status === 'returned' && it.meta.returnedBy === '김가상 b', it && it.meta);
    it = saveFeedbackItem(T, aid, key, { summary: '만든 선생님이 고침.' });
    ok('만든 선생님이 고치면 이름이 빔', it.item && it.item.meta.by === '', it);
    ok('동료는 과제를 만들지 못함', !!createAssignmentFromTeacher(ct, { name: 'x', questions: [{ title: 'q' }] }).error);
    ok('동료는 과제 설정을 바꾸지 못함', !!updateAssignmentSettings(ct, aid, { writingAllowed: false }, '').error);
    ok('동료는 초대를 바꾸거나 보지 못함', !!saveCoInvite(ct, aid, false, '').error && !!getCoInvite(ct, aid).error);
    ok('동료는 다른 과제를 열지 못함', !others[0] || (!!getFeedbackDetail(ct, others[0], key).error && !!getClassReport(ct, others[0]).error));
    ok('동료의 표는 만든 선생님 표로 통하지 않음', verifyTeacherToken_(ct) === false);
    ok('끄면 바로 끊김', !saveCoInvite(T, aid, false, '').error && !!getTeacherDashboardData(ct, aid, '').error && !!getFeedbackDetail(ct, aid, key).error && !!coTeacherLogin(aid, id, '김가상', pw1).error);
    ok('다시 켜면 이어짐', !saveCoInvite(T, aid, true, '').error && !getFeedbackDetail(ct, aid, key).error);
    var v2 = saveCoInvite(T, aid, true, pw2).co;
    ok('비밀번호를 바꾸면 링크가 바뀌고 끊김', v2 && v2.link !== v.link && v2.people.length === 0 && !!getFeedbackDetail(ct, aid, key).error && !!coTeacherLogin(aid, id, '김가상', pw2).error, v2 && v2.people);
    var again = studentLoginOrRegister({ aid: aid, grade: '1', classNum: '3', number: '1', name: '가상일', password: '1234' });
    ok('학생 화면에는 초대 정보가 가지 않음', !!again.sessionToken && !/"co"|hash/.test(JSON.stringify(again)));
    ok('끝나고 초대 끔', !saveCoInvite(T, aid, false, '').error && getCoInvite(T, aid).co.on === false);
  } catch (e) {
    log.push('ERROR ' + String(e && e.stack || e).slice(0, 400));
  } finally {
    if (prev) PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, prev);
  }
  return { aid: aid, fail: log.filter(function (x) { return x.indexOf('OK') !== 0; }).length, log: log };
}

/** 2.2.1 의 학번 고치기, 학생 지우기, 과제 복사, 과제 보관, 바로가기 파일 치우기를 실제 구글에서 가상 학생으로 돌려 본다. 시험용 과제 둘은 끝나면 보관함에 넣어 둔다. */
function ggTestStudent_() {
  var log = [], t0 = Date.now(), prev = getActiveAid_(), T = createTeacherToken_(), aid = '', aid2 = '';
  function ok(name, cond, extra) { log.push((cond ? 'OK   ' : 'FAIL ') + name + ' (' + (Date.now() - t0) + 'ms)' + (cond ? '' : ' ' + JSON.stringify(extra === undefined ? null : extra).slice(0, 300))); }
  function parentName(a) { var it = DriveApp.getFolderById(a.parentFolderId).getParents(); return it.hasNext() ? it.next().getName() : ''; }
  try {
    var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss');
    var made = createAssignmentFromTeacher(T, { name: '2.2.1 시험 (지워도 됩니다) ' + stamp, questions: [{ title: '문항 1', guide: '' }], clientBaseUrl: '' });
    ok('과제 만들기', made && made.assignment && made.assignment.aid, made);
    aid = made.assignment.aid;
    ok('바로가기 html 파일을 만들지 않음', !made.assignment.dashboardHtmlFileId && !getAssignmentById_(aid).dashboardHtmlFileId);
    var login = function (n, name, pw) { return studentLoginOrRegister({ aid: aid, grade: '1', classNum: '3', number: String(n), name: name, password: pw }); };
    var save = function (s, text) { return saveStudentWriting({ sessionToken: s, started: true, answers: [text], newEvents: [], updateDoc: true }); };
    var s1 = login(3, '가상일', '1234'), s2 = login(2, '가상이', '2222');
    ok('가상 학생 둘 들어와 글 저장', s1.sessionToken && s2.sessionToken && !save(s1.sessionToken, '가상일이 쓴 글이다.').error && !save(s2.sessionToken, '가상이가 쓴 글이다.').error, [s1.error, s2.error]);
    var a = getAssignmentById_(aid), ss = SpreadsheetApp.openById(a.resultSheetId);
    var rowOf = function (key) { return rowsOf_(ss.getSheetByName(RAW_DATA_TAB), DCOL_TOTAL).filter(function (r) { return String(r[0]) === key; })[0]; };
    var doc1 = String(rowOf('1-3-3|가상일')[DCOL_DOC_ID - 1] || ''), doc2 = String(rowOf('1-3-2|가상이')[DCOL_DOC_ID - 1] || '');
    ok('학생 문서가 있음', !!doc1 && !!doc2, [doc1 ? 1 : 0, doc2 ? 1 : 0]);
    ok('피드백 저장', !saveFeedbackItem(T, aid, '1-3-3|가상일', { summary: '잘 썼습니다.' }).error);
    // 학번 고치기
    ok('이미 있는 번호로는 못 옮김', updateStudentInfo(T, aid, '1-3-3|가상일', { grade: '1', classNum: '3', number: '2', name: '가상일' }).taken === '가상이');
    var u = updateStudentInfo(T, aid, '1-3-3|가상일', { grade: '1', classNum: '3', number: '01', name: '가상일' });
    ok('학번 고치기', u.studentKey === '1-3-1|가상일', u);
    var dash = getTeacherDashboardData(T, aid, ''), me = dash.students.filter(function (x) { return x.name === '가상일'; })[0];
    ok('명단에 새 학번, 글은 그대로', dash.students.length === 2 && me && me.studentKey === '1-3-1|가상일' && me.answers[0] === '가상일이 쓴 글이다.', me && me.studentKey);
    ok('피드백이 따라옴', (getFeedbackDetail(T, aid, '1-3-1|가상일').item || { feedback: {} }).feedback.summary === '잘 썼습니다.');
    ok('학생 문서 이름이 바뀜', doc1 && DriveApp.getFileById(doc1).getName().indexOf('[1-3-1] 가상일') === 0, doc1 && DriveApp.getFileById(doc1).getName().replace(/—.*/, ''));
    var sum = ss.getSheetByName(SUMMARY_TAB), sumText = sum ? JSON.stringify(sum.getDataRange().getDisplayValues()) : '';
    var f1 = sum ? findSummaryRow_(sum, '1', '3', '1') : { isNew: true }, f3 = sum ? findSummaryRow_(sum, '1', '3', '3') : { isNew: false };
    ok('점검 시트 명단이 바뀜', !f1.isNew && f3.isNew && sumText.indexOf('가상일') !== -1, [f1.isNew, f3.isNew]);
    ok('들어와 있던 창이 그대로 저장됨', !save(s1.sessionToken, '가상일이 이어서 쓴 글이다.').error && rowOf('1-3-1|가상일') && getTeacherDashboardData(T, aid, '').students.length === 2);
    var again = login(1, '가상일', '1234');
    ok('새 번호와 쓰던 비밀번호로 다시 들어옴', again.success && !again.isNew && again.student.answers[0] === '가상일이 이어서 쓴 글이다.', again.error);
    ok('옛 번호에 다른 학생이 들어옴', (function () { var s3 = login(3, '가상삼', '3333'); return s3.success && s3.isNew; })());
    // 학생 지우기
    ok('없는 학생은 못 지움', !!deleteStudent(T, aid, '없는|학생').error);
    ok('학생 지우기', !deleteStudent(T, aid, '1-3-2|가상이').error);
    dash = getTeacherDashboardData(T, aid, '');
    ok('명단에서 사라짐, 다른 학생 글은 그대로', dash.students.length === 2 && !dash.students.some(function (x) { return x.name === '가상이'; }) && dash.students.filter(function (x) { return x.name === '가상일'; })[0].answers[0] === '가상일이 이어서 쓴 글이다.', dash.students.map(function (x) { return x.studentKey; }));
    ok('지운 학생의 문서가 휴지통으로 감', doc2 && DriveApp.getFileById(doc2).isTrashed() === true);
    ok('다른 학생 문서는 그대로', doc1 && DriveApp.getFileById(doc1).isTrashed() === false);
    ok('지운 글의 사본이 숨긴 탭에 남음', rowsOf_(ss.getSheetByName('_지운학생'), 5).some(function (r) { return String(r[0]) === '1-3-2|가상이' && String(r[4]).indexOf('가상이가 쓴 글') !== -1; }));
    ok('지운 학생의 창은 저장되지 않음', !!save(s2.sessionToken, '지워진 학생의 창.').error);
    ok('지운 번호로 새 학생이 들어옴', (function () { var n = login(2, '가상육', '6666'); return n.success && n.isNew && !save(n.sessionToken, '새 학생의 글.').error; })());
    // 과제 복사
    var st = getFeedbackSettings(T, aid).settings, mark = '복사 시험 표시 ' + stamp, field = '';
    Object.keys(st).forEach(function (k) { if (field || typeof st[k] !== 'string') return; var t = JSON.parse(JSON.stringify(st)); t[k] = mark; var r = saveFeedbackSettings(T, aid, t, ''); if (r.settings && r.settings[k] === mark) field = k; });
    ok('원래 과제의 피드백 설정을 바꿔 둠(' + field + ')', !!field, Object.keys(st));
    var src = JSON.stringify(getFeedbackSettings(T, aid).settings);
    var copy = createAssignmentFromTeacher(T, { name: '2.2.1 복사 시험 (지워도 됩니다) ' + stamp, questions: [{ title: '문항 1', guide: '' }], clientBaseUrl: '', copyFrom: aid });
    ok('과제 복사로 새 과제가 만들어짐', copy && copy.assignment && copy.assignment.aid && copy.assignment.aid !== aid, copy);
    aid2 = copy.assignment.aid;
    ok('피드백·채점 설정이 따라옴', JSON.stringify(getFeedbackSettings(T, aid2).settings) === src && src.indexOf(mark) !== -1);
    ok('학생과 글은 따라오지 않음', getTeacherDashboardData(T, aid2, '').students.length === 0);
    // 과제 보관
    var home = parentName(a);
    var ar = setAssignmentArchived(T, aid, true);
    ok('과제 보관', ar.success && ar.archived === true && ar.folderMoved === true, ar);
    ok('드라이브 폴더가 보관함으로 옮겨짐', parentName(a) === ARCHIVE_FOLDER_NAME, parentName(a));
    dash = getTeacherDashboardData(T, aid, '');
    ok('선택창에서 빠짐', !dash.assignments.some(function (x) { return x.aid === aid; }));
    ok('보관한 과제 목록에 나옴', getArchivedAssignments(T).items.some(function (x) { return x.aid === aid; }));
    ok('보관한 과제에는 글이 저장되지 않음', !!save(s1.sessionToken, '보관한 뒤의 글.').error);
    var un = setAssignmentArchived(T, aid, false);
    ok('다시 꺼냄', un.success && un.folderMoved === true && parentName(a) === home, [un, parentName(a) === home]);
    dash = getTeacherDashboardData(T, aid, '');
    ok('꺼내면 선택창에 돌아오고 학생 글은 그대로, 작성은 닫힌 채', dash.currentAssignment.aid === aid && dash.students.length === 3 && dash.currentAssignment.writingAllowed === false, dash.students.length);
    // 예전 바로가기 html 파일 치우기
    var old = DriveApp.getFolderById(a.parentFolderId).createFile('[대시보드 열기] 시험.html', '<html><body>시험</body></html>', MimeType.HTML), keep = DriveApp.getFolderById(a.parentFolderId).createFile('남겨 둘 파일.html', '<html></html>', MimeType.HTML);
    var fresh = getAssignmentById_(aid); fresh.dashboardHtmlFileId = old.getId(); fresh.dashboardHtmlFileUrl = old.getUrl(); saveAssignmentObj_(fresh);
    ensureAllDriveDashboardHtmlFiles_('');
    ok('적어 둔 바로가기 파일이 휴지통으로 감', DriveApp.getFileById(old.getId()).isTrashed() === true && !getAssignmentById_(aid).dashboardHtmlFileId);
    ok('적어 두지 않은 파일은 건드리지 않음', DriveApp.getFileById(keep.getId()).isTrashed() === false);
    // 업데이트 안내
    CacheService.getScriptCache().remove('gg:notes');
    var notes = getUpdateNotes(T);
    ok('변경 항목을 받아 옴(웹사이트에 올린 뒤에만 채워짐)', notes.success === true, notes);
    log.push('     notes 버전: ' + Object.keys(notes.notes || {}).join(', '));
    ok('끝나고 시험 과제 둘을 보관함에 넣음', setAssignmentArchived(T, aid, true).success && setAssignmentArchived(T, aid2, true).success);
  } catch (e) {
    log.push('ERROR ' + String(e && e.stack || e).slice(0, 500));
  } finally {
    if (prev) PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, prev);
  }
  return { aid: aid, fail: log.filter(function (x) { return x.indexOf('OK') !== 0 && x.indexOf('     ') !== 0; }).length, log: log };
}

/** 글 가져오기: 지어낸 학생 문서를 담은 폴더를 만들어 시험하고, 끝나면 폴더를 휴지통으로 보내고 과제는 보관한다. */
function ggTestImport_() {
  var log = [], t0 = Date.now(), prev = getActiveAid_(), T = createTeacherToken_(), aid = '', folder = null;
  function ok(name, cond, extra) { log.push((cond ? 'OK   ' : 'FAIL ') + name + ' (' + (Date.now() - t0) + 'ms)' + (cond ? '' : ' ' + JSON.stringify(extra === undefined ? null : extra).slice(0, 300))); }
  try {
    var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss');
    var long = '', i; for (i = 0; i < 40; i++) long += '도서관의 자리가 모자라다. ';
    folder = DriveApp.createFolder('가져오기 시험 (지워도 됩니다) ' + stamp);
    var mk = function (name, text) { var d = DocumentApp.create(name); d.getBody().setText(text); d.saveAndClose(); DriveApp.getFileById(d.getId()).moveTo(folder); return d.getId(); };
    var d1 = mk('10301 가상일', long), d2 = mk('가상이_10302', '가상이가 쓴 글이다.\n\n\n\n둘째 문단.'), d3 = mk('1학년 3반 3번 가상삼', ''), d4 = mk('가상사', '학번이 없는 글.');
    folder.createFile('10305 가상오.txt', '구글 문서가 아닌 파일', MimeType.PLAIN_TEXT);
    var made = createAssignmentFromTeacher(T, { name: '가져오기 시험 (지워도 됩니다) ' + stamp, questions: [{ title: '문항 1', guide: '' }], clientBaseUrl: '' });
    ok('과제 만들기', made && made.assignment && made.assignment.aid, made);
    aid = made.assignment.aid;
    ok('폴더 주소가 아니면 막힘', !!listImportFiles(T, aid, 'https://example.com/').error);
    var l = listImportFiles(T, aid, folder.getUrl());
    ok('폴더 읽기: 구글 문서 넷, 다른 파일 하나', l.success && l.files.length === 4 && l.others === 1, l);
    var f1 = (l.files || []).filter(function (f) { return f.id === d1; })[0] || {}, f2 = (l.files || []).filter(function (f) { return f.id === d2; })[0] || {}, f4 = (l.files || []).filter(function (f) { return f.id === d4; })[0] || {};
    ok('파일 이름에서 학번과 이름을 읽음', f1.grade === '1' && f1.classNum === '3' && f1.number === '1' && f1.name === '가상일' && f2.number === '2' && f2.name === '가상이' && f4.grade === '' && f4.name === '가상사', [f1, f2, f4]);
    ok('목록에는 글이 없음', JSON.stringify(l).indexOf('도서관') === -1);
    var r1 = importStudentDoc(T, aid, d1, f1);
    ok('가져오기 1', r1.success && r1.submitted && r1.studentKey === '1-3-1|가상일', r1);
    var r2 = importStudentDoc(T, aid, d2, f2);
    ok('가져오기 2', r2.success, r2);
    ok('빈 문서는 가져오지 않음', !!importStudentDoc(T, aid, d3, { grade: '1', classNum: '3', number: '3', name: '가상삼' }).error);
    ok('같은 학번은 건너뜀', importStudentDoc(T, aid, d4, { grade: '1', classNum: '3', number: '1', name: '가상사' }).exists === true);
    var dash = getTeacherDashboardData(T, aid, ''), one = dash.students.filter(function (x) { return x.name === '가상일'; })[0] || {}, two = dash.students.filter(function (x) { return x.name === '가상이'; })[0] || {};
    ok('명단에 둘, 글이 그대로', dash.students.length === 2 && one.answers && one.answers[0] === long.trim() && two.answers[0] === '가상이가 쓴 글이다.\n\n둘째 문단.', [dash.students.length, one.charCount, two.answers]);
    ok('가져온 글로 표시되고 기록 불일치가 아님', one.imported === true && one.odd === null && one.verdictLabel === '가져온 글' && one.verdictCode === 'CLEAN', [one.imported, one.odd, one.verdictLabel]);
    ok('학생 문서가 만들어짐', !!one.docId && !!two.docId, [one.docId ? 1 : 0, two.docId ? 1 : 0]);
    var a = getAssignmentById_(aid), ss = SpreadsheetApp.openById(a.resultSheetId);
    ok('제출한 글로 잡힘', (submittedText_(ss, '1-3-1|가상일') || [])[0] === long.trim());
    var sum = ss.getSheetByName(SUMMARY_TAB), sumText = sum ? JSON.stringify(sum.getDataRange().getDisplayValues()) : '';
    ok('점검 시트에 가져온 글로 적힘', sumText.indexOf('가져온 글') !== -1 && sumText.indexOf('기록과 글이 맞지 않음') === -1, sumText.slice(0, 200));
    ok('피드백 저장', !saveFeedbackItem(T, aid, '1-3-1|가상일', { summary: '근거가 분명합니다.' }).error);
    ok('원래 문서는 그대로', DocumentApp.openById(d1).getBody().getText().trim() === long.trim() && !DriveApp.getFileById(d1).isTrashed());
    ok('다시 읽으면 이미 있는 학번이라고 알림', (listImportFiles(T, aid, folder.getUrl()).files || []).filter(function (f) { return f.id === d1; })[0].exists === true);
  } catch (e) {
    ok('도중에 멈춤', false, String(e && e.stack || e));
  } finally {
    try { if (folder) folder.setTrashed(true); } catch (e1) {}
    try { if (aid) setAssignmentArchived(T, aid, true); } catch (e2) {}
    try { if (prev) PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, prev); } catch (e3) {}
  }
  return { pass: log.filter(function (x) { return x.indexOf('OK') === 0; }).length, fail: log.filter(function (x) { return x.indexOf('FAIL') === 0; }).length, log: log };
}

/** 받은 글로 과제 만들기: 표가 든 활동지 꼴의 지어낸 문서로, 폴더 살피기 → 과제 만들기 → 문항별로 나눠 가져오기를 시험한다. */
function ggTestImportSplit_() {
  var log = [], t0 = Date.now(), prev = getActiveAid_(), T = createTeacherToken_(), aid = '', folder = null;
  function ok(name, cond, extra) { log.push((cond ? 'OK   ' : 'FAIL ') + name + ' (' + (Date.now() - t0) + 'ms)' + (cond ? '' : ' ' + JSON.stringify(extra === undefined ? null : extra).slice(0, 400))); }
  try {
    var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss');
    folder = DriveApp.createFolder('가져오기 시험 2 (지워도 됩니다) ' + stamp);
    var H = ['1. 내가 주목한 장면', '2. 이 인물은 어떤 사람인가?', '3. 나의 논제와 답'], G = ['장면을 골라 간추려 써 보세요.', '말과 행동을 근거로 정리해 보세요.', '나의 판단과 근거를 밝혀 써 보세요.'];
    // 실제 활동지처럼: 학번·이름 표(1행 4열), 고른 인물·논제 표(2행 2열), 제목·안내 문단, 답은 한 칸짜리 표
    var mk = function (name, id, who, person, thesis, ans, dropTitle) {
      var d = DocumentApp.create(name), b = d.getBody();
      b.appendTable([['학번', id, '이름', who]]);
      b.appendTable([['고른 인물', person], ['나의 논제', thesis]]);
      for (var i = 0; i < 3; i++) { b.appendParagraph(dropTitle === i ? '(제목을 지움)' : H[i]); b.appendParagraph(G[i]); b.appendTable([[ans[i]]]); }
      d.saveAndClose(); DriveApp.getFileById(d.getId()).moveTo(folder); return d.getId();
    };
    var d1 = mk('활동지 가', '20411', '가상일', '오디세우스', '오디세우스는 비겁했다.', ['가상일의 장면.\n둘째 줄.', '가상일의 인물 분석.', '가상일의 논제와 답.']);
    var d2 = mk('활동지 나', '20412', '가상이', '페넬로페', '페넬로페는 강했다.', ['가상이의 장면.', '가상이의 인물 분석.', '가상이의 논제와 답.']);
    var d3 = mk('활동지 다', '20413', '가상삼', '오디세우스', '오디세우스는 지혜로웠다.', ['가상삼의 장면.', '가상삼의 인물 분석.', '']);
    var d4 = mk('활동지 라', '20414', '가상사', '텔레마코스', '텔레마코스는 자랐다.', ['가상사의 장면.', '가상사의 인물 분석.', '가상사의 논제와 답.'], 1);
    var s = scanImportFolder(T, folder.getUrl(), '');
    ok('과제 없이 폴더 살피기', s.success && s.files.length === 4, s);
    var by = {}; (s.files || []).forEach(function (f) { by[f.id] = f; });
    ok('문서 안의 표에서 학번과 이름을 읽음', by[d1] && by[d1].grade === '2' && by[d1].classNum === '4' && by[d1].number === '11' && by[d1].name === '가상일' && by[d4].number === '14' && by[d4].name === '가상사', [by[d1], by[d4]]);
    var com = (s.common || []).map(function (c) { return c.text; });
    ok('제목 후보에 활동지의 제목과 안내문이 있음', H.concat(G).filter(function (t) { return com.indexOf(t) !== -1; }).length >= 5 && com.indexOf('고른 인물') !== -1, com);
    ok('후보와 목록에 학생 글·학번·이름이 없음', !/가상일의|가상이의|장면\.|20411/.test(JSON.stringify(s.common)) && JSON.stringify(s).indexOf('인물 분석') === -1, com);
    ok('안내문은 제목 바로 아래로 표시됨', (s.common || []).filter(function (c) { return c.text === G[0] && c.adj; }).length === 1, s.common);
    var opts = { titles: H, drop: G };
    var pv = previewImportSplit(T, d1, opts);
    ok('미리 보기: 셋으로 나뉨', pv.split && pv.answers.length === 3 && pv.answers[1] === '가상일의 인물 분석.' && pv.answers[2] === '가상일의 논제와 답.', pv);
    ok('미리 보기: 첫 답 앞에 고른 인물과 논제, 학번·이름은 빠짐', pv.answers[0] === '고른 인물\n오디세우스\n나의 논제\n오디세우스는 비겁했다.\n\n가상일의 장면.\n둘째 줄.', pv.answers[0]);
    var p4 = previewImportSplit(T, d4, opts);
    ok('제목을 지운 문서는 나누지 못한다고 알림', p4.split === false && p4.missing.length === 1 && p4.missing[0] === 1, p4);
    var made = createAssignmentFromTeacher(T, { name: '가져오기 시험 2 (지워도 됩니다) ' + stamp, questions: H.map(function (h, i) { return { title: h, guide: G[i] }; }), clientBaseUrl: '' });
    ok('문항 셋인 과제 만들기', made && made.assignment && made.assignment.aid, made);
    aid = made.assignment.aid;
    var r1 = importStudentDoc(T, aid, d1, by[d1], opts), r2 = importStudentDoc(T, aid, d2, by[d2]), r3 = importStudentDoc(T, aid, d3, by[d3], opts), r4 = importStudentDoc(T, aid, d4, by[d4], opts);
    ok('가져오기: 셋은 나뉘고 하나는 통째로', r1.success && r1.split && r2.success && r2.split && r3.success && r3.split && r4.success && r4.unsplit === true, [r1, r2, r3, r4]);
    var dash = getTeacherDashboardData(T, aid, ''), st = function (n) { return dash.students.filter(function (x) { return x.name === n; })[0] || { answers: [] }; };
    ok('명단의 글이 미리 보기와 같음', dash.students.length === 4 && JSON.stringify(st('가상일').answers) === JSON.stringify(pv.answers), st('가상일').answers);
    ok('기준을 보내지 않아도 과제 문항으로 나뉨', st('가상이').answers[1] === '가상이의 인물 분석.' && st('가상이').answers[2] === '가상이의 논제와 답.', st('가상이').answers);
    ok('빈 답은 빈칸으로', st('가상삼').answers[2] === '' && st('가상삼').answers[1] === '가상삼의 인물 분석.', st('가상삼').answers);
    ok('나누지 못한 글은 첫 문항에 통째로', st('가상사').answers[0].indexOf('가상사의 논제와 답.') !== -1 && st('가상사').answers[1] === '', st('가상사').answers);
    ok('모두 가져온 글로 표시', dash.students.every(function (x) { return x.imported === true && x.odd === null && x.verdictLabel === '가져온 글'; }));
    ok('과제를 주고 살피면 이미 있는 학번을 알림', scanImportFolder(T, folder.getUrl(), aid).files.every(function (f) { return f.exists === true; }));
  } catch (e) {
    ok('도중에 멈춤', false, String(e && e.stack || e));
  } finally {
    try { if (folder) folder.setTrashed(true); } catch (e1) {}
    try { if (aid) setAssignmentArchived(T, aid, true); } catch (e2) {}
    try { if (prev) PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, prev); } catch (e3) {}
  }
  return { pass: log.filter(function (x) { return x.indexOf('OK') === 0; }).length, fail: log.filter(function (x) { return x.indexOf('FAIL') === 0; }).length, log: log };
}

/** 여럿을 함께 가져올 때의 빠르기와 안전을 재는 시험: 준비 → (밖에서 impone을 한꺼번에 부름) → 확인과 정리 */
function ggTestImpSetup_(n) {
  var T = createTeacherToken_(), prev = getActiveAid_(), stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd-HHmmss');
  var folder = DriveApp.createFolder('가져오기 시험 3 (지워도 됩니다) ' + stamp), ids = [];
  for (var i = 1; i <= n; i++) {
    var d = DocumentApp.create('209' + (i < 10 ? '0' + i : i) + ' 가상' + i);
    d.getBody().appendParagraph('가상' + i + '의 글이다. 지어낸 글이며 빠르기를 재려고 만들었다. ' + new Array(12).join('문장을 조금 더 적어 길이를 채운다. '));
    d.saveAndClose(); DriveApp.getFileById(d.getId()).moveTo(folder); ids.push(d.getId());
  }
  var made = createAssignmentFromTeacher(T, { name: '가져오기 시험 3 (지워도 됩니다) ' + stamp, questions: [{ title: '글을 쓰시오.', guide: '' }], clientBaseUrl: '' });
  if (prev) PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, prev);
  return { aid: made.assignment.aid, folder: folder.getId(), files: ids };
}
function ggTestImpOne_(aid, file, no) {
  var t0 = Date.now(), r = importStudentDoc(createTeacherToken_(), aid, file, { grade: '2', classNum: '9', number: String(no), name: '가상' + no });
  return { ok: !!(r && r.success), ms: Date.now() - t0, error: r && r.error || '' };
}
function ggTestImpDone_(aid, folder) {
  var T = createTeacherToken_(), dash = getTeacherDashboardData(T, aid, ''), out = { students: dash.students.length,
    good: dash.students.filter(function (x) { return x.imported && x.verdictLabel === '가져온 글' && x.answers[0].indexOf(x.name + '의 글이다.') === 0; }).length,
    numbers: dash.students.map(function (x) { return x.number; }).sort(function (a, b) { return a - b; }).join(',') };
  try { DriveApp.getFolderById(folder).setTrashed(true); } catch (e) {}
  try { setAssignmentArchived(T, aid, true); } catch (e2) {}
  return out;
}
