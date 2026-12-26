// Judge the text as it appears to a player, including the Android-specific
// wording, a fresh browser, both repeat modes and doubled menu text.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {server,url}=await startDistServer(process.env.COPY_DIST), evidence=process.env.COPY_EVIDENCE;
const before=process.env.COPY_BEFORE==='1';
if(evidence)await fs.mkdir(evidence,{recursive:true});
let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 for(const [w,h,zoom,native] of [[393,873,1,true],[320,568,1,true],[320,568,2,true],[393,873,1,false],[320,568,2,false]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await c.addInitScript(native=>{
   if(native)window.Capacitor={isNativePlatform:()=>true};
   localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша'].map(name=>({name}))));
  },native);
  const p=await c.newPage();p.setDefaultTimeout(7500);
  const click=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
  async function check(id,selector,labels=[]){
   const el=p.locator(selector+':visible').first();await el.waitFor();await p.evaluate(()=>document.fonts.ready);
   if(!before){
    const geometry=await el.evaluate(e=>[e.scrollWidth-e.clientWidth,document.documentElement.scrollWidth-innerWidth]);
    assert.ok(geometry.every(px=>px<=2),id+' horizontal overflow '+geometry);
    for(const text of labels)await el.getByText(text,{exact:true}).first().waitFor();
    // Word wrapping and vertical scrolling are allowed. A partly clipped word
    // inside its actual button or a hidden tail behind an ellipsis is not.
    const clipped=await el.locator('button:visible, summary:visible').evaluateAll(bs=>bs.filter(b=>b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+3).map(b=>[b.innerText,b.scrollWidth,b.clientWidth,b.scrollHeight,b.clientHeight]));
    assert.deepEqual(clipped,[],id+' clipped control');
   }
   if(evidence)await p.screenshot({path:path.join(evidence,[id,w,zoom+'x',native?'app':'web',before?'before':'after'].join('-')+'.png'),animations:'disabled'});
  }
  await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  if(zoom!==1)await p.addStyleTag({content:'html{font-size:200%!important}'});
  await click('open-unify-info');const about=p.locator('#unify-info-dialog[open]');
  await check('about','#unify-info-dialog[open]',before?[]:['Об Игролампе','Политика приватности','Закрыть']);
  if(!before){
   assert.equal(await about.locator('details[open]').count(),0);
   const main=await about.innerText();
   assert.deepEqual(await about.locator('.unify-about-letter > p').allTextContents(),[
    'Привет! Игролампа — мой небольшой инди-проект, который я создаю для тёплых вечеров в хорошей компании.',
    'Здесь собраны разные игры, для которых достаточно одного телефона, друзей и немного свободного времени. Без регистрации и даже без интернета.',
    'Проект постепенно растёт, и впереди ещё много интересного.',
    'Спасибо, что играете. Хорошего вам вечера! 💛'
   ]);
   assert.doesNotMatch(main,/12 игр для компании|честный офлайн|игровой хаб|не вбивая|назойливых/i);
   assert.equal(main.includes('дождитесь загрузки'),!native);
   const detail=about.getByText('Как играть без интернета',{exact:true});
   const info=about.locator('.unify-about-offline');
   assert.equal(await info.locator('p:visible').count(),0);
   await detail.click();
   assert.match(await info.innerText(),/12 игр для компании на одном телефоне\. Имена можно ввести один раз для всех игр\./);
   assert.match(await info.innerText(),/Встроенные игры работают без интернета/);
   assert.match(await info.innerText(),/Чтобы загрузить дополнительные карточки в «Правде или действии» и «Я никогда не…», нужен интернет\./);
   await check('about-expanded','#unify-info-dialog[open]');
   // Hyphenated compounds may wrap at their genuine hyphen. Ordinary
   // Cyrillic words must fit without breaking into arbitrary fragments.
   const brokenWords=await about.locator('.unify-about-list').evaluate(e=>{
    const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),broken=[];
    while(walker.nextNode()){
     const n=walker.currentNode;
     if(!n.parentElement.checkVisibility())continue;
     for(const m of n.data.matchAll(/[А-Яа-яЁё]+/g)){
      const range=document.createRange();range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);
      if(range.getClientRects().length>1)broken.push(m[0]);
     }
    }
    return broken;
   });
   assert.deepEqual(brokenWords,[], 'About split a word across lines');
   const link=about.getByRole('link',{name:'Политика приватности'});
   assert.equal(await link.getAttribute('href'),'./privacy.html');
   await link.scrollIntoViewIfNeeded();
   const scroll=await about.locator('.unify-service-scroll').evaluate(e=>{
    const rect=e.getBoundingClientRect(), l=e.querySelector('.unify-privacy-link').getBoundingClientRect();
    return {fitted:e.scrollWidth<=e.clientWidth+1,visible:l.top>=rect.top-2&&l.bottom<=rect.bottom+2,scrollTop:e.scrollTop,range:e.scrollHeight-e.clientHeight};
   });
   assert.ok(scroll.fitted&&scroll.visible,JSON.stringify(scroll));
   if(zoom===2)assert.ok(scroll.range>0&&scroll.scrollTop>0,JSON.stringify(scroll));
  }
  await about.locator('[data-action=close-dialog]:visible').click();
  await click('open-alias');await click('new-game');await p.locator('[data-action=setup-step][data-step="2"]').click();
  for(const [value,name] of [[0,'Не брать'],[1,'Можно брать']]){
   const b=p.locator('[data-action=set-allow-repeats][data-value="'+value+'"]');await b.click();
   assert.equal(await b.getAttribute('aria-pressed'),'true');
   await check('words-'+value,'.wizard-panel',before?[]:['Темы слов','Слова, угаданные раньше',name]);
   if(!before){
    const grp=p.getByRole('group',{name:'Слова, угаданные раньше'});assert.equal(await grp.getByRole('button',{name}).getAttribute('aria-pressed'),'true');
    assert.doesNotMatch(await p.locator('.wizard-panel').innerText(),/запас|словар|повторы включены|сыгранные/i);
    assert.match(await p.locator('.wizard-panel').innerText(),value?/В этой партии слова не повторяются/:/Пропущенные слова/);
   }
  }
  await click('back');await click('back-unify');await click('open-never');await click('never-open-custom');
  const dlg=p.locator('#never-custom-dialog[open]');
  await check('never-custom','#never-custom-dialog[open]',before?[]:['Свои карточки: Компания','Скопировать код','Ввести код','Закрыть']);
  if(!before){
   assert.equal(await dlg.locator('#never-custom-input').getAttribute('placeholder'),'Например: пел в лифте');
   await dlg.getByText('Ввести код',{exact:true}).click();await dlg.getByRole('button',{name:'Добавить карточки по коду'}).waitFor();
   await check('never-code','#never-custom-dialog[open]');
  }
  await c.close();console.log((before?'BEFORE':'PASS')+' '+[w,h,zoom,native?'app bridge':'web'].join('/')+' about, copy and repeat states');
 }
} finally {await browser?.close();server.closeAllConnections();server.close();}
