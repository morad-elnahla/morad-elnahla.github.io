'use strict';

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const modal = one('#preview');
const tabs = all('[data-switch]');
const gallery = tabs.map(link => link.dataset.switch);
let lastFocus;
let current = gallery[0];

// A project link can open a case directly, even on the first page view.
function showProject(id) {
  current = gallery.includes(id) ? id : gallery[0];
  for (const link of tabs) {
    const active = link.dataset.switch === current;
    one('#' + link.dataset.switch).hidden = !active;
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}

function openFromHash() {
  const id = location.hash.slice(1);
  const shot = id.endsWith('-image') && gallery.includes(id.slice(0,-6)) && id !== 'fincon-image';
  if (shot) showProject(id.slice(0,-6));
  if (id === 'tix' || id === 'hospital' || shot) {
    all('[data-window]').forEach(panel => panel.hidden = panel.dataset.window !== (shot ? 'image' : id));
    if (shot) {
      const img = one('#' + current + ' img');
      one('#full').src = img.src;
      one('#full').alt = img.alt;
      one('#picture-title').textContent = one('[data-switch="' + current + '"]').textContent;
    }
    if (!modal.open) {
      lastFocus = document.activeElement;
      modal.showModal();
    }
    modal.scrollTop = 0;
    one('.close').focus({preventScroll:true});
    return;
  }
  if (modal.open) {
    modal.close();
    if (lastFocus) lastFocus.focus({preventScroll:true});
  }
  if (gallery.includes(id)) {
    showProject(id);
    one('#projects').scrollIntoView({block:'start', behavior:'instant'});
  }
}
function leave() {
  if (history.state?.openedFromPage) history.back();
  else {
    const target = location.hash.endsWith('-image') ? current : 'work';
    history.replaceState(null,'','#'+target);
    openFromHash();
    if (target==='work') one('#work').scrollIntoView();
  }
}
one('.close').addEventListener('click', leave);
modal.addEventListener('cancel', event => {event.preventDefault(); leave()});
modal.addEventListener('click', event => {
  const b=modal.getBoundingClientRect();
  if (event.target===modal && (event.clientX<b.left || event.clientX>b.right || event.clientY<b.top || event.clientY>b.bottom)) leave();
});
document.addEventListener('click', event => {
  const anchor=event.target.closest('a[href^="#"]');
  if (!anchor || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const id=anchor.hash.slice(1);
  if (gallery.includes(id)) {
    event.preventDefault();
    history.replaceState(null,'',anchor.hash);
    showProject(id);
  } else if (id==='tix' || id==='hospital' || id.endsWith('-image')) {
    event.preventDefault();
    history.pushState({openedFromPage:true},'',anchor.hash);
    openFromHash();
  }
});
window.addEventListener('hashchange',openFromHash);

// Illustrate only lexical matching. No user text leaves this page.
const query=one('#query'), aliases=one('#aliases'), budget=one('#budget');
const normalize = s => s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/[ً-ْ]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const money = n => 'EGP '+n.toLocaleString('en-US');
let visible=[];
function showMatches() {
  const tokens=normalize(query.value).split(' ').filter(Boolean);
  const results=inventory.filter(([,name,price,extra])=>{
    const terms=normalize(aliases.checked ? [name,...extra].join(' ') : name);
    return price<=Number(budget.value) && tokens.every(term=>terms.includes(term));
  }).sort((a,b)=>a[2]-b[2] || a[0]-b[0]);
  visible=results.slice(0,5);
  one('#count').textContent=results.length ?
    (results.length>5?'First 5 of ':'') + results.length + (results.length===1?' match':' matches') + ' · lowest price first' :
    'No matches. Try enabling aliases or raising the budget.';
  one('#matches').replaceChildren(...visible.map(([id,name,price],index)=>{
    const row=document.createElement('div');
    const position=document.createElement('small');
    const title=document.createElement('span');
    const amount=document.createElement('b');
    position.textContent=(index+1)+'.';
    title.textContent=name;
    title.dir='rtl';
    title.lang='ar';
    amount.textContent=money(price);
    row.append(position,title,amount);
    return row;
  }));
  one('#second').disabled=visible.length<2;
  one('#follow').hidden=true;
}
query.addEventListener('input',showMatches);
[aliases,budget].forEach(el=>el.addEventListener('change',showMatches));
all('.suggestions button').forEach(b=>b.addEventListener('click',()=>{
  query.value=b.textContent;showMatches();
}));
one('#second').addEventListener('click',()=>{
  if (visible.length < 2) return;
  const [id,name,price] = visible[1];
  one('#matches').children[1].classList.add('highlight');
  const follow=one('#follow');
  follow.textContent='Item 2 → catalog ID '+id+' · '+money(price)+' · '+name;
  follow.hidden=false;
});

// Display the evaluation as recorded. Do not infer missing baseline outcomes.
const sourceTitles={
  src001:'GAHAR Handbook for Hospital Standards',
  src002:'Sherwood Forest Hospitals Patient Flow and Escalation Policy'
};
const picker=one('#question');
for (const language of ['ar','en']) {
  const group=document.createElement('optgroup');
  group.label=language==='ar'?'Arabic':'English';
  questions.forEach(([lang,prompt],index)=>{
    if(lang!==language)return;
    const option=new Option(prompt,index);
    option.dir=lang==='ar'?'rtl':'ltr';
    option.lang=lang;
    group.append(option);
  });
  picker.append(group);
}
function replay(){
  const [lang,prompt,source,hits]=questions[Number(picker.value)];
  picker.lang=lang;
  one('.smallprompt').textContent=prompt;
  picker.dir=lang==='ar'?'rtl':'ltr';
  const tokens=normalize(prompt).split(' ');
  const extra=Object.entries(terms).filter(([phrase])=>normalize(phrase).split(' ').every(word=>tokens.includes(word))).map(([,word])=>word);
  one('#terms').textContent=lang==='ar' ? [...new Set(extra)].join(' · ') : 'None. The question is already in English.';
  one('#source').textContent=source+' · '+sourceTitles[source];
  one('#retrieved').textContent=hits.join(', ') + (hits.includes(source)?' — expected source found':' — expected source missing');
}
picker.value='11';
picker.addEventListener('change',replay);
showMatches();
replay();
showProject(current);
openFromHash();
