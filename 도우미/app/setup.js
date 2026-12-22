'use strict';
const $=s=>document.querySelector(s);let S=null;
async function api(op,b){let r;try{r=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Geulgyeol':'1'},body:JSON.stringify(b||{})})}catch{throw Error('글결 스튜디오가 꺼졌습니다. 아이콘을 눌러 다시 켜 주세요.')}const d=await r.json();if(!r.ok)throw Error(d.error);return d}
function show(done){$('#steps').hidden=done;$('#done').hidden=!done;$('#back').hidden=!(S&&S.dashboard);$('#msg').textContent='';scrollTo(0,0)}
$('#keep').onclick=()=>show(true);
$('#copy').onclick=()=>{if(S)open(S.template,'_blank','noopener')};
async function save(){const b=$('#save');$('#msg').textContent='';b.disabled=true;b.textContent='주소를 여는 중';try{S.dashboard=(await api('setup',{url:$('#url').value})).dashboard;show(true)}catch(x){$('#msg').textContent=x.message}finally{b.disabled=false;b.textContent='확인하고 저장'}}
$('#save').onclick=save;
function recon(on){$('#recon').hidden=!on;$('#old').hidden=on;$('#fresh').hidden=on;$('#msg2').textContent='';if(on)$('#recon').scrollIntoView({block:'start'})}
$('#re').onclick=()=>recon(true);$('#new').onclick=()=>recon(false);
$('#find').onclick=()=>open('https://drive.google.com/drive/search?q='+encodeURIComponent((S&&S.lang&&S.lang!=='ko'?'Keulgyeol Studio':'글결 스튜디오')+' type:spreadsheet'),'_blank','noopener');
async function save2(){const b=$('#save2');$('#msg2').textContent='';b.disabled=true;b.textContent='주소를 여는 중';try{S.dashboard=(await api('setup',{url:$('#url2').value})).dashboard;recon(false);$('#first').textContent='전에 쓰던 대시보드에 다시 연결했습니다. 전에 정한 비밀번호로 들어가면 과제와 학생 글이 그대로 있습니다.';show(true)}catch(x){$('#msg2').textContent=x.message}finally{b.disabled=false;b.textContent='확인하고 연결'}}
$('#save2').onclick=save2;$('#url2').onkeydown=e=>{if(e.key==='Enter'&&!$('#save2').disabled)save2()};$('#url').onkeydown=e=>{if(e.key==='Enter'&&!$('#save').disabled)save()};
$('#open').onclick=()=>open('/open','_blank','noopener');
$('#again').onclick=async()=>{const u=S.dashboard.split('?')[0];try{await navigator.clipboard.writeText(u);$('#copied').textContent='복사했습니다.'}catch{$('#copied').textContent=u}};
$('#ai').onclick=()=>open('/','_blank','noopener');
$('#redo').onclick=()=>{$('#url').value='';recon(false);show(false)};
const OLD=/[?&]old=1(&|$)/.test(location.search);
$('#oldnew').onclick=()=>{history.replaceState(null,'','/setup');$('#oldcopy').hidden=true;$('#redo').onclick()};
$('#oldkeep').onclick=()=>{location.href='/open?keep=1'};
$('#oldmute').onclick=async()=>{try{await api('keepold')}catch(x){$('#msg').textContent=x.message;return}location.href='/open?keep=1'};
$('#lang').onchange=async e=>{await api('lang',{lang:e.target.value});location.reload()};
api('info').then(async d=>{S=d;$('#lang').value=d.lang;if(!d.langSet){const n=(navigator.language||'ko').slice(0,2);if(n!=='ko'&&[...$('#lang').options].some(o=>o.value===n)){await api('lang',{lang:n});return location.reload()}}if(d.win)$('#next').textContent='바탕 화면의 [글결 스튜디오 v2] 아이콘을 두 번 누르면 언제든 대시보드가 열립니다. 시작 메뉴에서 “글결”을 찾아도 됩니다.';if(d.linux)$('#next').textContent='앱 목록에서 [글결 스튜디오 v2]를 찾아 누르면 언제든 대시보드가 열립니다. 즐겨찾기에 추가해 두면 편합니다.';show(!!d.dashboard&&!/[?&]start=new(&|$)/.test(location.search));$('#oldcopy').hidden=!(OLD&&d.dashboard)}).catch(x=>{$('#msg').textContent=x.message});
