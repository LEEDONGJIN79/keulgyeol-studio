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
