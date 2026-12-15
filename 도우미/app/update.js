'use strict';
// 새 버전이 나왔으면 화면 맨 위에 한 줄로 알린다. 받을지는 선생님이 정한다.
(function(){
  const T=s=>window.ggT?window.ggT(s):s;let tries=0;
  async function look(){
    let d;try{const r=await fetch('/api/update',{method:'POST',headers:{'Content-Type':'application/json','X-Geulgyeol':'1'},body:'{}'});d=await r.json()}catch(e){return}
    if(d.checking&&tries++<5)return setTimeout(look,3000);
    if(!d.newer||sessionStorage.getItem('ggUpLater')===d.latest||document.querySelector('.upbar'))return;
    const bar=document.createElement('div');bar.className='upbar';bar.setAttribute('role','status');
    const s=document.createElement('b');s.textContent=T('새 버전이 나왔습니다.')+' '+d.version+' → '+d.latest;
    const h=document.createElement('span');h.textContent=T('받은 파일을 열어 설치하면 됩니다. 과제와 학생 글은 그대로 남습니다.');
    const a=document.createElement('a');a.href=d.url;a.target='_blank';a.rel='noopener';a.textContent=T('새 설치 파일 받기');
    const x=document.createElement('button');x.type='button';x.textContent=T('나중에');
    x.onclick=()=>{sessionStorage.setItem('ggUpLater',d.latest);bar.remove();document.body.classList.remove('hasup')};
    bar.append(s,h,a,x);document.body.prepend(bar);document.body.classList.add('hasup');
  }
  look();
})();
