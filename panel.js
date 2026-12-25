(()=>{
'use strict';
if(globalThis.jd100show){globalThis.jd100show();return}
const sku=location.pathname.match(/^\/(\d+)\.html$/)?.[1];
if(!sku||location.origin!=='https://item.jd.com')return;
const source=location.origin+location.pathname,product=document.title.split('【图片')[0];
const categories=['差评','中评','好评'],rows=[];
let target=100,limits={差评:30,中评:30,好评:40};
// 按最大余数法分配完整条数，余数相同时按面板顺序。
function plan(total,weights){
 if(!Number.isSafeInteger(total)||total<1)throw Error('总数请填正整数。');
 if(weights.length!==3||weights.some(v=>!Number.isFinite(v)||v<0))throw Error('三个比例都要填写，允许填 0。');
 const sum=weights.reduce((a,b)=>a+b,0);
 if(!Number.isFinite(sum)||sum<=0)throw Error('比例不能全为 0 或过大。');
 const exact=weights.map(w=>total*(w/sum)),parts=exact.map(Math.floor);
 const order=[0,1,2].filter(i=>weights[i]>0).sort((a,b)=>(exact[b]-parts[b])-(exact[a]-parts[a]));
 const extra=total-parts.reduce((a,b)=>a+b,0);
 if(extra<0||extra>order.length)throw Error('数值过大，请缩小后重试。');
 for(let j=0;j<extra;j++)parts[order[j]]++;
 return Object.fromEntries(categories.map((k,i)=>[k,parts[i]]));
}
function configure(total,weights){
 const next=plan(total,weights);
 for(const k of categories)if(count(k)>next[k])throw Error(k+'已保存 '+count(k)+' 条，新配额仅 '+next[k]+' 条。请调大配额，已有数据已保留。');
 limits=next;target=total;
}

function count(k){return rows.filter(r=>r[5]===k).length}
function add(k,data){
 let remaining=limits[k]-count(k);
 const used=new Set(rows.map(r=>r[6].replace(/\s/g,'')));
 for(const [user,date,text,spec,,,score='',useful='',replies=''] of data){
 const key=text.replace(/\s/g,'');
 if(!limits[k]||remaining<=0||rows.length>=target)break;
 if(!key||used.has(key)||user.length>45)continue;
 remaining--;
 used.add(key);rows.push([user,product,date,spec,score,k,text,useful,replies,sku,source,'待标注']);
 }
}
function csv(){
 const header=['展示昵称','商品页标题','日期原文','规格','评分','评价分类','评论文本','有用数','回复数','来源页商品ID','来源页','真假标签'];
 return '\ufeff'+[header,...rows].map(r=>r.map(x=>'"'+(/^[\s]*[=+@-]/.test(x)?"'":'')+x.replaceAll('"','""')+'"').join(',')).join('\r\n');
}
function clothingSpec(s){
 return /^[^，。！？,!?\n]{1,42}\s+(?:[2-9]?X{0,4}[SL]|M)(?:\s*[（(]\d{3}\/\d{2,3}[A-Z]?[）)])?$/i.test(s);
}
function parse(s){
 const lines=s.replace(/\r/g,'').split('\n').map(t=>t.trim().replace(/^[|｜·\s]+/,'')
 .replace(/!?\[(avatar|star|more)\]\([^)]+\)/gi,(_,k)=>k==='star'?'':('@'+k))
 .replace(/^\*\*(商家[：:])\*\*/,'$1').replace(/^\*\*(.+)\*\*$/,'$1')
 .replace(/\\([*~])/g,'$1')).filter(Boolean);
 const hits=[],out=[];
 lines.forEach((t,i)=>{
 const m=t.match(/^(?:超赞\s*|[★☆]+\s*)?((?:\d{4}-)?\d{2}-\d{2})(?!\d)(.*)$/);
 if(!m)return;
 let n=i-1;
 while(n>=0&&/^(PLUS|超赞|该店铺购买.*|该店铺已购.*|[★☆]+)$/.test(lines[n]))n--;
 if(n>=0&&!/^(@|svg|商家：|有用)/.test(lines[n]))hits.push({i,n,date:m[1],spec:m[2].trim()});
 });
 hits.forEach(({i,n,date,spec},j)=>{
 let block=lines.slice(i+1,hits[j+1]?.n??lines.length);
 let nick=lines[n].replace(/该店铺购买.*$/,'').trim();
 if(!spec&&clothingSpec(nick)){spec=nick;nick=''}
 if(!spec&&block.length>1&&clothingSpec(block[0]))spec=block.shift();
 let tail=block.findIndex(t=>/^(@more|@avatar|svg\d*$|回复\s*\d*$|有用$|[.·…]+$)/.test(t));
 let meta=tail<0?[]:block.splice(tail);
 while(block.length>1&&/^\d+$/.test(block.at(-1)))block.pop();
 let replies=block.filter(t=>/^商家[：:]/.test(t)).length;
 let body=block.join('\n').split(/(?:^|\n)商家[：:]/)[0].trim();
 let raw=meta.filter(t=>!t.startsWith('@')).join(' ');
 if((nick||spec)&&body&&!body.endsWith("展开")&&!/^(回复|有用|当前商品|最新|\d{1,4})$/.test(nick))out.push([nick,date,body.replace(/\s*\n\s*/g,' '),spec,String(replies),raw]);
 });
 return out;
}
/* 仅检查已渲染的评价卡片。缺失数值保持为空，绝不按评价分类推算星级。 */
const shown=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
const label=e=>['aria-label','title','alt'].map(k=>e.getAttribute(k)||'').join(' ').trim();
const compact=t=>t.replace(/\s+/g,'');
const starAsset='17fa37516a580e1e.png'; // 用户复制的星标图片，结合截图校验，不能单凭图片名推断星级
function interactionPair(card,dateNode){
 // 先找图标旁的独立数字。两个按钮可能共享 commentBtn 类，不能以此判断含义。
 const items=[];
 for(const e of card.querySelectorAll('span,button,div,a,i,b,em,strong,[role="button"]')){
  if(e.childElementCount||!shown(e)||!(dateNode.compareDocumentPosition(e)&4))continue;
  const t=compact(e.innerText||e.textContent||'');
  if(!/^(?:回复|有用|点赞|已赞|\d{1,9})$/.test(t))continue;
  const box=e.getBoundingClientRect();
  if(!box.width||!box.height)continue;
  items.push({box,t,e});
 }
 const icons=[...card.querySelectorAll('svg')].filter(e=>shown(e)&&(dateNode.compareDocumentPosition(e)&4));
 // 使用最后一行的两个数值，要求各自有相邻图标，且从左到右为回复、有用。
 const near=item=>icons.some(i=>{
   const a=i.getBoundingClientRect(),b=item.box;
   return Math.abs(a.top+a.height/2-b.top-b.height/2)<9&&b.left-a.right>=-3&&b.left-a.right<26;
 });
 const ordered=items.filter(near).sort((a,b)=>a.box.top-b.box.top).slice(-2).sort((a,b)=>a.box.left-b.box.left);
 const value=t=>/^\d+$/.test(t)?t:'';
 if(ordered.length===2){
  const [l,r]=ordered;
  if(Math.abs(l.box.top-r.box.top)<8&&r.box.left-l.box.left>14&&
     !/有用|点赞|已赞/.test(l.t)&&r.t!=='回复')return [value(r.t),value(l.t)];
 }
 // 有些图标与数字是兄弟节点，直接按用户复制的 svg 标记顺序解析。
 const tail=icons.slice(-2);
 if(tail.length===2){
  const [l,r]=tail.map(e=>e.getBoundingClientRect());
  if(Math.abs(l.top-r.top)<10&&r.left-l.left>10){
   const values=tail.map(icon=>{
    for(let p=icon.parentElement;p&&p!==card;p=p.parentElement){
     if(p.querySelectorAll('svg').length!==1)break;
     const t=compact(p.innerText||p.textContent||'');
     if(/^(?:有用|回复|点赞|已赞|\d{1,9})$/.test(t))return value(t);
     if(t.length>20)break;
    }
    return null;
   });
   if(values.every(v=>v!==null))return [values[1],values[0]];
  }
 }
 return null;
}
const memo=new Map(),manual=new Map(),pending=new Map();
const artByRow=new WeakMap();
function starImage(card,date){
 const imgs=[...card.querySelectorAll('img')].filter(e=>shown(e)&&(e.compareDocumentPosition(date)&4));
 return imgs.reverse().find(e=>{
  const b=e.getBoundingClientRect();
  return b.height>0&&b.width/b.height>=4&&b.width/b.height<=11&&
    (/star|星级|评分/i.test(label(e)+' '+e.className)||Math.abs(b.top-date.getBoundingClientRect().top)<10);
 });
}
function imageKey(img){
 if(!img)return '';
 try{
 const u=new URL(img.currentSrc||img.src);
 if(u.protocol!=='https:'||!/^img\d+\.360buyimg\.com$/.test(u.hostname)||!/\.(png|webp|jpg|avif)$/i.test(u.pathname))return '';
 return u.href;
 }catch{return ''}
}
// 左侧可能含有“还不错”“超赞”等图文标签。从右边数五个独立的星形色块。
function readPixels(px,w,h){
 const bars=[];
 for(let x=0;x<w;x++){
  let r=0,g=0;
  for(let y=1;y<h-1;y++){
   const j=4*(y*w+x),[a,b,c,d]=px.subarray(j,j+4);
   if(d<140)continue;
   if(a>165&&a-b>65&&a-c>60)r++;
   if(a>=150&&a<240&&Math.max(a,b,c)-Math.min(a,b,c)<18)g++;
  }
  if(r+g<h*.12)continue;
  let bar=bars.at(-1);
  if(!bar||x-bar.end>2){bar={start:x,r:0,g:0};bars.push(bar)}
  bar.end=x;bar.r+=r;bar.g+=g;
 }
 const five=bars.slice(-5);
 if(five.length!==5)return '';
 const widths=five.map(b=>b.end-b.start+1);
 if(Math.min(...widths)<h*.34||Math.max(...widths)>1.45*Math.min(...widths))return '';
 const steps=five.slice(1).map((b,i)=>b.start-five[i].start);
 if(Math.max(...steps)>1.25*Math.min(...steps))return '';
 const flags=five.map(b=>b.r>4*b.g?'1':b.g>4*b.r?'0':'?').join('');
 return /^1+0*$/.test(flags)?String(flags.replaceAll('0','').length):'';
}
function starStrip(img){
 const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
 if(!ih||iw<4*ih||iw>11*ih)return '';
 try{
  const c=document.createElement('canvas');c.width=Math.round(iw/ih*32);c.height=32;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,c.width,c.height);
  return readPixels(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height);
 }catch{return ''}
}
async function loadStar(key){
 // 仅限评价中已出现的京东公共星图，不携带账号信息，失败不重试。
 try{
  const response=await fetch(key,{credentials:'omit',mode:'cors',cache:'force-cache',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3500)});
  if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))return '';
  const blob=await response.blob();
  if(blob.size>100000)return '';
  const img=await createImageBitmap(blob);
  try{return starStrip(img)}finally{img.close()}
 }catch{return ''}
}
async function readBatch(el){
 const data=readReviews(el);
 await Promise.all(data.map(async row=>{
  const key=artByRow.get(row);
  if(!key||row[6])return;
  if(!pending.has(key)&&pending.size<15)pending.set(key,loadStar(key));
  const score=await pending.get(key);
  if(score)memo.set(key,score);
  row[6]=manual.get(key)||score||'';
 }));
 return data;
}
function rating(card,dateNode){
 const before=e=>e===dateNode||!!(e.compareDocumentPosition(dateNode)&4);
 const marks=[...card.querySelectorAll('img,svg,[aria-label],[title],[class*="star" i],[class*="rating" i],[class*="score" i]')].filter(e=>before(e)&&shown(e));
 const stars=[];
 for(const e of marks){
 const tag=label(e),cls=e.getAttribute('class')||'';
 const a=tag.match(/(?:评分|星级|评价星级|评分为)\s*[:：]?\s*([1-5])(?:\.0)?(?:分|星|$)|^([1-5])(?:星|颗星|星好评|星评价)$/);
 if(a)return a[1]||a[2];
 const m=cls.match(/(?:^|\s)(?:star|stars|star-level|score|rating)[_-]([1-5])(?:\s|$)/i);
 if(m)return m[1];
 if(/star|星级/i.test(tag+' '+cls)||(e.tagName==='IMG'&&e.src.includes(starAsset)))stars.push(e);
 }
 const glyph=card.innerText.match(/(?:^|\s)(★{1,5})(☆{0,4})(?=\s|$)/);
 if(glyph&&glyph[1].length+glyph[2].length===5)return String(glyph[1].length);
 for(const e of stars){
 const rect=e.getBoundingClientRect();
 const style=e.style.width;
 if(/^(20|40|60|80|100)%$/.test(style)&&rect.width>0&&e.parentElement.getBoundingClientRect().width>=rect.height*4)
 return String(parseInt(style)/20);
 if(rect.height>0&&rect.width/rect.height>4){
 // 五星整条图片被外层裁切时按可见比例读取。
 for(let p=e.parentElement;p&&p!==card;p=p.parentElement){
 const box=p.getBoundingClientRect();
 if(!/hidden|clip/.test(getComputedStyle(p).overflowX)||box.width<=0||box.width>rect.width+1)continue;
 const ratio=5*box.width/rect.width;
 if(Math.abs(ratio-5)<.06 && /active|filled|selected|bright/i.test((p.getAttribute('class')||'')+' '+(e.getAttribute('class')||'')))return '5';
 if(ratio>=.85&&ratio<4.15&&Math.abs(ratio-Math.round(ratio))<.15)return String(Math.round(ratio));
 }
 }
 }
 // 整条星图可能是一张图片，不能按图片张数计分。
 for(const img of stars.filter(e=>e.tagName==='IMG')){
  const box=img.getBoundingClientRect();
  if(!box.height||box.width/box.height<4)continue;
  const pixels=starStrip(img);
  if(pixels)return pixels;
  // 用户复制的原图与两条一星截图对应。只对同一张未裁切、原比例的整行星图使用该标定。
  if((img.currentSrc||img.src).split('?')[0].endsWith('/'+starAsset)&&
     img.naturalHeight>0&&Math.abs(img.naturalWidth/img.naturalHeight-box.width/box.height)<.25&&
     !img.style.objectPosition&&!img.style.clipPath&&stars.filter(e=>e.tagName==='IMG').length===1)return '1';
 }
 const icons=marks.filter(e=>/^(IMG|svg)$/i.test(e.tagName)&&(/star/i.test(label(e))||stars.some(p=>p.contains(e))));
 const small=icons.filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.width<2*b.height});
 if(small.length===5){
 const state=small.map(e=>{
 const s=[e.getAttribute('class'),e.parentElement.getAttribute('class'),label(e)].join(' ');
 if(/inactive|empty|unfill|disabled|grey|gray|star-off/i.test(s))return 0;
 if(/active|filled|selected|star-on|bright/i.test(s))return 1;
 const rgb=(getComputedStyle(e).fill||'').match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
 if(rgb&&+rgb[1]>160&&+rgb[1]>+rgb[2]*1.5)return 1;
 if(rgb&&+rgb[1]>120&&rgb[1]===rgb[2]&&rgb[2]===rgb[3])return 0;
 return null;
 });
 if(!state.includes(null)&&/^1+0*$/.test(state.join('')))return String(state.filter(Boolean).length);
 }
 // 部分页面仅给点亮的星标设置 alt=star，灰星为背景。
 if(small.length>=1&&small.length<=5&&small.every(e=>e.tagName==='IMG'&&e.src.includes(starAsset))){
 const y=small[0].getBoundingClientRect().top;
 if(small.every(e=>Math.abs(e.getBoundingClientRect().top-y)<3))return String(small.length);
 }
 return '';
}
function interactions(card,dateNode){
 const pairByIcons=interactionPair(card,dateNode);
 if(pairByIcons)return pairByIcons;
 const result=['',''],buttons=[];
 for(const icon of card.querySelectorAll('svg,button,[role="button"],[aria-label],[title],img[alt]')){
 if(!shown(icon)||!(dateNode.compareDocumentPosition(icon)&4))continue;
 let p=icon,txt='',hint='',value='';
 for(let i=0;i<5&&p&&p!==card;i++,p=p.parentElement){
 const t=p.tagName.toLowerCase()==='svg'?'':compact(p.innerText||p.textContent||'');
 if(t.length>24)break;
 hint+=' '+label(p)+' '+(p.getAttribute('class')||'');
 const a=t.match(/^(有用|点赞|已赞|回复|评论)?[（(]?(\d{1,9})[）)]?$/);
 if(a||/^(回复|有用|点赞|已赞)$/.test(t)){txt=t;value=a?.[2]||'';break}
 const aria=compact(label(p)).match(/^(有用|点赞|回复|评论)[：:]?(\d{1,9})$/);
 if(aria){txt=aria[1];value=aria[2];break}
 }
 if(!txt||buttons.some(b=>b.p===p))continue;
 const key=txt+' '+hint;
 const type=/有用|点赞|已赞|thumb|praise|useful|helpful|likeBtn/i.test(key)?0:/回复|评论|reply|message/i.test(key)?1:-1;
 if(type>=0&&value)result[type]=value;
 if(p.querySelector('svg')||icon.tagName.toLowerCase()==='svg')buttons.push({p,type,value,box:p.getBoundingClientRect()});
 }
 // 京东弹窗底部同一行的两枚图标，左边回复、右边有用。无法区分的布局留空。
 const pair=buttons.slice(-2).sort((a,b)=>a.box.left-b.box.left);
 if(pair.length===2){
 const [l,r]=pair;
 if(r.box.left>l.box.left+5&&Math.abs(l.box.top-r.box.top)<10&&
 !/有用|点赞/.test(l.p.innerText||'')&&!/回复/.test(r.p.innerText||'')){
 return [r.value,l.value];
 }
 }
 return result;
}
let diagnostics=[];
function readReviews(panel){
 diagnostics=[];
 const data=parse(panel.innerText),cards=[];
 const dates=[...panel.querySelectorAll('span,time,div,p,b,em,i')].filter(e=>
 (!e.childElementCount||[...e.childNodes].some(n=>n.nodeType===3&&/^\d{2}/.test(n.textContent.trim())))&&/^(?:20\d\d-)?\d\d-\d\d(?:\s|$)/.test(e.textContent.trim())&&shown(e));
 const counts=new Map();
 for(const el of dates)for(let p=el.parentElement;p&&p!==panel;p=p.parentElement)counts.set(p,(counts.get(p)||0)+1);
 for(const el of dates){
 let card=null;
 for(let p=el.parentElement;p&&p!==panel&&counts.get(p)===1;p=p.parentElement)card=p;
 if(card)cards.push({card,el,text:compact(card.innerText),date:el.textContent.trim().slice(0,10).split(/\s/)[0]});
 }
 for(const row of data){
 let matches=cards.filter(c=>c.date===row[1]&&c.text.includes(compact(row[2]))&&(!row[0]||c.text.includes(compact(row[0]))));
 if(matches.length>1&&row[3])matches=matches.filter(c=>c.text.includes(compact(row[3])));
 if(matches.length!==1)continue;
 const {card,el}=matches[0];
 const art=starImage(card,el),key=imageKey(art);
 if(key)artByRow.set(row,key);
 row[6]=manual.get(key)||memo.get(key)||rating(card,el);
 if(key&&row[6]&&!manual.has(key))memo.set(key,row[6]);
 [row[7],row[8]]=interactions(card,el);
 if(diagnostics.length<3){
 const dim=e=>{const z=e.getBoundingClientRect();return Math.round(z.width)+'×'+Math.round(z.height)};
 const shapes=[...card.querySelectorAll('img,svg')].filter(e=>shown(e)&&(e.compareDocumentPosition(el)&4)).slice(-6).map(e=>e.tagName.toLowerCase()+(/star/i.test(label(e))?'★':'')+dim(e)+(e.tagName==='IMG'?' 原'+e.naturalWidth+'×'+e.naturalHeight:'')+(e.src?.includes(starAsset)?' A':''));
 const buttons=[...card.querySelectorAll('svg')].filter(e=>shown(e)&&(el.compareDocumentPosition(e)&4)).slice(-3).map(e=>{
 const t=compact(e.parentElement.innerText||'');return dim(e)+' '+(/^(回复|有用|\d{1,9})$/.test(t)?t:'?');
 });
 diagnostics.push('第'+(data.indexOf(row)+1)+'条 星标区 '+shapes.join(' / ')+'\n按钮 '+buttons.join(' / '));
 }
 }
 return data;
}


function restore(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines.shift()!==csv().replace(/^\uFEFF/,'').split('\r\n')[0])throw Error('表头不匹配');
 const data=lines.map(line=>{
 if(!/^"(?:""|[^"])*"(?:,"(?:""|[^"])*")*$/.test(line))throw Error('请选已整理的单行 CSV');
 const r=line.slice(1,-1).split('","').map(x=>x.replaceAll('""','"'));
 if(r.length!==12||r[9]!==sku||r[10]!==source||!Object.hasOwn(limits,r[5])||!r[6].trim())throw Error('商品或字段不匹配');
 return r;
 });
 if(!data.length||new Set(data.map(r=>r[6].replace(/\s/g,''))).size!==data.length||Object.keys(limits).some(k=>data.filter(r=>r[5]===k).length>limits[k]))throw Error('请检查重复记录，并先设置足以容纳导入数据的各类配额');
 return data;
}
const host=document.createElement('div');
host.style.cssText='position:fixed!important;left:8px!important;bottom:14px!important;z-index:2147483647!important;width:284px!important';
const root=host.attachShadow({mode:'closed'});
root.innerHTML=`<style>section{font:14px/1.55 system-ui;color:#163847;background:white;padding:14px;border:1px solid #abc;border-radius:12px;box-shadow:0 4px 24px #0003;text-align:left}button,select{background:#075e61;color:white;font:14px system-ui;border:0;padding:7px;border-radius:6px;margin:4px 2px;cursor:pointer}button:disabled{opacity:.45}#hide{float:right;margin:0;padding:1px 7px}#msg{white-space:pre-wrap;overflow-wrap:anywhere;max-height:21vh;overflow:auto;font-size:13px;background:#edf5f7;padding:7px;margin:6px 0}small{display:block;color:#546a76}section{max-height:calc(100vh - 62px);overflow:auto}details{padding:6px;background:#f2f7fa;margin:6px 0}summary{cursor:pointer;color:#075e61;font-weight:bold}input[type=number]{width:90px;border:1px solid #a6bbc6;border-radius:5px;padding:4px;font:14px system-ui;margin:3px 0}.shares{display:flex;gap:6px}.shares input[type=number]{display:block;width:60px}#estimate{color:#075e61}#cancel{color:#17585a;background:white}</style>
<section><button id="hide">隐藏</button><strong>JD100 · 1.3.1</strong><details id="settings" open><summary>采集设置</summary>
<label>总数（条） <input type="number" id="goal" min="1" step="1" value="100"></label>
<div class="shares"><label>差评<input type="number" id="bad" value="30" min="0" step="any"></label><label>中评<input type="number" id="mid" value="30" min="0" step="any"></label><label>好评<input type="number" id="good" value="40" min="0" step="any"></label></div>
<small>按比例分配，如 3 : 3 : 4。填 0 跳过该类。</small>
<small id="estimate" aria-live="polite"></small>
<button id="apply">应用设置</button><button id="cancel">取消修改</button></details>
<div id="total"></div><small id="coverage"></small>
<small>先点京东分类，等列表更新后，在此选同一类。</small>
<select id="cat"><option value="">选分类</option><option>差评</option><option>中评</option><option>好评</option></select><button id="preview">预览</button><button id="diag">诊断</button>
<div id="cal" style="max-height:15vh;overflow:auto"></div><div id="msg">请打开商品评价弹窗。— 表示未读到明确数值。</div>
<button id="start" disabled>确认并采集</button><button id="stop" disabled>暂停</button><br>
<button id="resume">导入进度</button><input type="file" id="file" accept=".csv" hidden><button id="save" disabled>导出 CSV</button><button id="undo" disabled>撤销本批</button>
<small>切换分类前请暂停。刷新或关闭前请导出。</small></section>`;
document.documentElement.append(host);
globalThis.jd100show=()=>host.style.display='block';
const $=id=>root.getElementById(id),msg=t=>$('msg').textContent=t;
let epoch=0,timer=null,panel=null,sample='',history=[],busy=false;
const fields=['goal','bad','mid','good'].map($);
let applied=fields.map(e=>e.value);
const dirty=()=>fields.some((e,i)=>e.value!==applied[i]||e.validity.badInput);
function draft(){
 const [total,...weights]=fields.map(e=>e.valueAsNumber);
 return [total,weights];
}
function estimate(){
 try{
 const next=plan(...draft());
 $('estimate').textContent='预计 '+categories.map(k=>k+next[k]).join(' · ')+' 条';
 }catch(e){$('estimate').textContent=e.message}
}
for(const input of fields)input.oninput=()=>{
 estimate();pause(dirty()?'请应用设置或取消修改后再预览。':'请重新预览。');
};
$('apply').onclick=()=>{
 if(busy)return;
 try{
 configure(...draft());
 applied=fields.map(e=>e.value);
 $('settings').open=false;
 pause('已应用。请选择尚未采满的分类，核对后预览。');
 }catch(e){pause(e.message);$('estimate').textContent=e.message}
};
$('cancel').onclick=()=>{
 fields.forEach((e,i)=>e.value=applied[i]);estimate();$('settings').open=false;pause('已保留原设置。');
};
estimate();
function update(){
 for(const input of fields)input.disabled=busy;
 $('apply').disabled=busy;$('cancel').disabled=busy;
 $('coverage').textContent='已保存记录中 · '+['评分','有用','回复'].map((t,i)=>t+rows.filter(r=>r[[4,7,8][i]]!=='').length).join(' / ');
 $('total').textContent='总计 '+rows.length+'/'+target+' 条 · '+Object.keys(limits).map(k=>k+count(k)+'/'+limits[k]).join(' · ');
 $('resume').disabled=busy||dirty()||!!rows.length;$('save').disabled=!rows.length;$('undo').disabled=busy||!history.length;
 $('cat').disabled=$('preview').disabled=busy||dirty();$('stop').disabled=!busy;
}
function pause(t){
 epoch++;$('cal').replaceChildren();clearTimeout(timer);busy=false;sample='';$('start').disabled=true;update();msg(t);
}
function findPanel(){
 const seen=new Set();
 for(const x of [.51,.36,.65,.74])for(const y of [.56,.72,.85,.44]){
 for(const el of document.elementsFromPoint(innerWidth*x,innerHeight*y)){
 if(seen.has(el)||el===document.documentElement||el===document.body)continue;
 seen.add(el);
 if(el.clientHeight<140||el.scrollHeight<=el.clientHeight||!/auto|scroll/.test(getComputedStyle(el).overflowY))continue;
 const t=el.innerText;
 if(/有用|商家[：:]|回复/.test(t)&&parse(t).length)return el;
 }
 }
}
function ok(){
 return document.visibilityState==='visible'&&location.origin+location.pathname===source&&panel?.isConnected&&panel.getClientRects().length&&
 !/当前页面异常|暂时无法展示该商品|安全验证|访问过于频繁|请完成验证/.test(document.body.innerText);
}
$('resume').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
 if(f.size>Math.max(2000000,target*4096))throw Error('文件过大');
 const data=restore(await f.text());
 if(busy||rows.length)return;
 rows.push(...data);history.push(0);pause('已导入 '+data.length+' 条，请选分类继续。');
 }catch(err){pause('导入失败：'+err.message)}
};
$('diag').onclick=()=>{if(!busy)msg(diagnostics.join('\n')||'请先预览。无法定位评价卡片时不显示诊断。')};
function calibration(data){
 const seen=new Set();
 $('cal').replaceChildren();
 for(const row of data){
  const key=artByRow.get(row);
  if(!key||seen.has(key))continue;
  seen.add(key);
  const box=document.createElement('div'),img=document.createElement('img'),select=document.createElement('select');
  img.referrerPolicy='no-referrer';img.src=key;img.alt='星图';img.style.cssText='height:18px;max-width:148px;vertical-align:middle';
  select.style.cssText='font-size:12px;padding:3px';
  select.add(new Option('自动'+(memo.get(key)?' '+memo.get(key)+'星':' / 待核'),''));
  for(let i=1;i<=5;i++)select.add(new Option('校准 '+i+' 星',String(i)));
  select.value=manual.get(key)||'';
  select.onchange=()=>{
   if(select.value)manual.set(key,select.value);else manual.delete(key);
   $('preview').click();
  };
  box.append(img,select);$('cal').append(box);
 }
}
$('preview').onclick=async()=>{
 pause('请选择和京东一致的分类。');
 const k=$('cat').value;if(!k)return;
 if(count(k)>=limits[k])return msg(k+'配额已满或为 0，请换分类或调整设置。');
 panel=findPanel();
 if(!panel||!ok())return msg('未识别到可滚动的评论弹窗，请检查页面。没有读取到评论时请停止。');
 const id=epoch;msg('正在识别星标…');
 const data=await readBatch(panel);
 if(id!==epoch||!ok())return;
 calibration(data);
 sample=JSON.stringify(data);
 msg(k+' · 识别到 '+data.length+' 条，请核对\n'+data.slice(0,3).map(r=>r[0]+' '+r[1]+' '+r[3]+'\n评分 '+(r[6]||'—')+' · 有用 '+(r[7]||'—')+' · 回复 '+(r[8]||'—')+'\n'+r[2].slice(0,90)).join('\n'));
 $('start').disabled=count(k)>=limits[k];
};
$('start').onclick=()=>{
 const k=$('cat').value;
 if(!ok()||sample!==JSON.stringify(readReviews(panel)))return pause('列表变化，请重新预览。');
 const before=rows.length;let stale=0,lastTop=-1,lastHeight=-1;
 $('settings').open=false;const run=++epoch;$('cal').replaceChildren();busy=true;$('start').disabled=true;update();
 async function tick(){
 if(!busy||epoch!==run)return;
 if(!ok())return pause('页面变化或不可见，已暂停。');
 const n=rows.length,data=await readBatch(panel);
 if(!busy||epoch!==run)return;
 if(!ok())return pause('页面已变化，请重新预览。');
 const missing=data.find(r=>!r[6]&&artByRow.has(r)&&!rows.some(saved=>compact(saved[6])===compact(r[2])));
 if(missing){
  pause('出现未识别星图。请按红星数量选择“校准”，再确认采集。');
  calibration(data);return;
 }
 if(!data.length)return pause('没有读到有效评论，已暂停。');
 add(k,data);
 if(rows.length>before&&n===before)history.push(before);
 update();
 if(count(k)>=limits[k])return pause(rows.length===target?'已满 '+target+' 条，请导出 CSV。':k+'已完成。请在京东切换下一类，再选分类并预览。');
 const top=panel.scrollTop,height=panel.scrollHeight;
 stale=n===rows.length && Math.abs(top-lastTop)<2 && height===lastHeight?stale+1:0;
 lastTop=top;lastHeight=height;
 if(stale>=5)return pause((top+panel.clientHeight>=height-3?'滚动到底，未加载新评论。':'滚动位置未变化。')+'请检查页面是否有下一页或验证提示。如有下一页可手动翻页后再预览。');
 msg('采集中 · '+k+' '+count(k)+'/'+limits[k]+'\n请保持标签页可见。');
 panel.scrollBy(0,Math.floor(panel.clientHeight*.85));
 timer=setTimeout(tick,2400);
 }
 tick();
};
$('cat').onchange=()=>pause('请核对京东已选分类，点预览。');
$('stop').onclick=()=>pause('已暂停。');
$('hide').onclick=()=>{pause('已暂停。');host.style.display='none'};
$('undo').onclick=()=>{if(history.length&&confirm('撤销最近一次采集？')){rows.length=history.pop();pause('已撤销。')}};
$('save').onclick=()=>{
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv()],{type:'text/csv;charset=utf-8'}));
 link.download='京东主站_'+sku+'_'+rows.length+'条.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
document.addEventListener('visibilitychange',()=>{if(busy&&document.hidden)pause('标签页已切换，采集暂停。')});
document.addEventListener('pointerdown',e=>{if(busy&&!e.composedPath().includes(host))pause('检测到页面操作，已暂停。')},true);
update();
})();
