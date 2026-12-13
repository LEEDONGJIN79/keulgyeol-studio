'use strict';
const $=s=>document.querySelector(s);
function h(t,p,...c){const e=document.createElement(t);for(const[k,v]of Object.entries(p||{}))k.startsWith('on')?e.addEventListener(k.slice(2),v):k in e?e[k]=v:e.setAttribute(k,v);e.append(...c.flat().filter(x=>x!=null&&x!==false));return e}
async function api(op,b){let r;try{r=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Geulgyeol':'1'},body:JSON.stringify(b||{})})}catch{throw Error('도우미가 꺼졌습니다. 글결 AI 도우미를 다시 켜 주세요.')}const d=await r.json();if(!r.ok){const e=Error(d.error);e.kind=d.kind;throw e}return d}
const act=f=>async e=>{const b=e&&e.currentTarget;if(b&&b.tagName==='BUTTON')b.disabled=true;$('#msg').textContent='';try{await f()}catch(x){$('#msg').textContent=x.message}finally{if(b&&b.tagName==='BUTTON')b.disabled=false}};
// 글결 화면은 구글의 앱스크립트 주소에서만 열린다. 시험할 때만 이 컴퓨터의 주소를 허용한다.
const GAS=/^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/,LOCAL=/^http:\/\/localhost:\d+$/;
const ALLOWED=['state','choose','preview','generate','file','organize'];
let S=null,peer=null,linked=false,poll=null;
const STATE={ready:['로그인됨','ok'],'signed-out':['로그인 필요','warn'],missing:['설치 필요','warn'],metered:['구독이 아닌 방식으로 로그인됨','warn'],error:['확인하지 못함','warn']};

const ready=()=>{const p=S&&S.ai.find(x=>x.id===S.provider);return!!(p&&p.state==='ready'&&p.agreed)};
function tell(m){if(peer)peer.win.postMessage({geulgyeol:1,...m},peer.origin)}
function card(p){
  const on=p.id===S.provider,[label,cls]=STATE[p.state]||STATE.error,sel=h('select',{'aria-label':p.name+' 모델',onchange:act(async()=>{await api('choose',{provider:p.id,model:sel.value});await load()})},p.models.map(m=>h('option',{value:m.id,selected:m.id===S.models[p.id]},m.name)));
  const body=[];
  if(on){
    if(p.state==='missing')body.push(h('p',{className:'dim'},p.name+'의 공식 프로그램이 이 컴퓨터에 없습니다. 아래 명령이 새 창에서 실행됩니다.'),h('code',{},p.install),h('div',{className:'row'},h('button',{className:'pri',onclick:act(async()=>{await api('terminal',{provider:p.id,what:'install'})})},'설치하기'),h('button',{onclick:act(()=>load(true))},'설치했어요')));
    else if(p.state==='ready')body.push(h('div',{className:'row',style:''},h('span',{},'모델'),sel,h('span',{className:'grow'}),p.id!=='gemini'&&h('button',{onclick:act(()=>login(p))},'다시 로그인')),
      h('label',{className:'chk'},h('input',{type:'checkbox',checked:p.agreed,onchange:e=>act(async()=>{await api('choose',{provider:p.id,agreed:e.target.checked});await load()})()}),h('span',{},h('b',{},'내 글이 AI 학습에 쓰이지 않게 설정했습니다.'),h('br'),h('span',{className:'dim'},p.privacy))),p.id==='gemini'&&h('details',{},h('summary',{},'이 설정을 바꾸는 방법'),h('p',{className:'dim'},'아래 버튼을 누르면 검은 글씨 창(터미널)이 열립니다. 처음에 색상 따위를 물으면 Enter를 눌러 넘긴 뒤, /config 를 입력해 Enable Telemetry를 끄고 창을 닫습니다. 한 번만 하면 됩니다.'),h('button',{onclick:act(()=>api('terminal',{provider:p.id,what:'settings'}))},'설정 창 열기')));
    else body.push(h('p',{className:'dim'},p.waiting?'브라우저에 열린 '+p.account+' 로그인 화면에서 로그인해 주세요. 끝나면 저절로 바뀝니다.':p.id==='gemini'?'버튼을 누르면 검은 글씨 창(터미널)이 열립니다. 색상 따위를 물으면 Enter로 넘기고, Google OAuth를 골라 로그인한 뒤 그 창을 닫으세요.':p.account+'의 공식 로그인 화면이 열립니다. 글결은 비밀번호를 보거나 저장하지 않습니다.'),h('button',{className:'pri',onclick:act(()=>login(p))},p.account+'으로 로그인'));
  }
  return h('section',{className:'card'+(on?' on':'')},h('div',{className:'row'},h('h2',{},p.name),h('span',{className:'tag '+cls},label),h('span',{className:'grow'}),!on&&h('button',{onclick:act(async()=>{await api('choose',{provider:p.id});await load()})},'이 AI 쓰기')),body);
}
async function login(p){await api('login',{provider:p.id});clearInterval(poll);let n=0;poll=setInterval(async()=>{if(++n>75)return clearInterval(poll);try{const d=await api('state',{only:p.id,fresh:true});if(d.ai[0].state==='ready'){clearInterval(poll);await load()}}catch{}},4000);await load()}
async function load(fresh){S=await api('state',{fresh:!!fresh});draw();if(linked)tell({type:'state',state:S,ready:ready()})}
function draw(){
  $('#ai').replaceChildren(...S.ai.map(card));
  const L=$('#link');L.hidden=!peer;
  if(peer)L.replaceChildren(h('h2',{},linked?'글결 대시보드와 연결되었습니다':'글결 대시보드가 연결을 기다립니다'),h('p',{},linked?(ready()?'이 창은 열어 둔 채 대시보드로 돌아가세요. 닫으면 연결이 끊깁니다.':'아래에서 AI 로그인과 학습 활용 설정을 마쳐 주세요.'):'방금 대시보드에서 [AI 로그인]을 눌렀을 때만 연결하세요. 학생 글은 이 컴퓨터에서 이름을 가린 뒤 고른 AI로 보냅니다.'),linked?'':h('button',{className:'pri',onclick:()=>{linked=true;draw();tell({type:'state',state:S,ready:ready()})}},'연결하기'));
  $('#home').hidden=!!peer;
  $('#home').replaceChildren(h('h2',{},'글결 대시보드'),S.dashboard?h('div',{className:'row'},h('button',{className:'pri',onclick:()=>open('/open','_blank','noopener')},'대시보드 열기'),h('button',{onclick:()=>{location.href='/setup'}},'구글 설정 다시 하기')):h('div',{className:'row'},h('button',{className:'pri',onclick:()=>{location.href='/setup'}},'구글 설정 시작하기')),h('p',{className:'dim'},'다 쓴 뒤에는 글결 스튜디오를 끄면 됩니다.'),h('button',{onclick:act(async()=>{await api('quit');document.body.textContent='글결 스튜디오를 껐습니다. 이 창을 닫으세요.'})},'글결 스튜디오 끄기'));
}
addEventListener('message',async e=>{
  if(!opener||e.source!==opener||!(GAS.test(e.origin)||LOCAL.test(e.origin))||!e.data||e.data.geulgyeol!==1)return;
  const m=e.data;
  if(m.type==='hello'){if(!peer){peer={win:e.source,origin:e.origin};if(S)draw()}if(linked&&S)tell({type:'state',state:S,ready:ready()});return}
  if(!linked||!peer||e.origin!==peer.origin||m.type!=='call'||!ALLOWED.includes(m.op))return;
  try{const r=await api(m.op,m.data);tell({type:'reply',id:m.id,result:r});if(m.op==='choose')load()}catch(x){tell({type:'reply',id:m.id,error:x.message,kind:x.kind});if(['signed-out','missing','agree'].includes(x.kind)){await load(x.kind!=='agree').catch(()=>{});$('#msg').textContent=x.message}}
});
// 어떤 정보도 담지 않은 신호다. 대시보드가 이 신호를 받고 인사를 보낸다.
if(opener)opener.postMessage({geulgyeol:1,type:'ready'},'*');
load().catch(x=>$('#msg').textContent=x.message);
