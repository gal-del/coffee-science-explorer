// Answer engine. Runs entirely in the browser: no AI service, account, key or server.
// 1. match the question to a written answer  2. pull the most relevant sentences from the transcripts
// 3. judge whether the episodes cover it     4. suggest outside sources
const Engine=(()=>{
const STOP=new Set('a an the and or of to in is it its that this these those for on with as are was were be been am at by from you your i my me we our us they them their he she his her so but if then than do does did doing done can could should would will shall may might must have has had having what which who whom whose when where why how there here about into out up down over under not no yes just very really more most much many some any all also get got make makes made go use used using need want like tell explain give know think say says said mean means me please between vs versus thing things way ways coffee coffees podcast episode episodes james harper good best better important work works ok okay affect affects effect effects impact influence focus matter matters did take takes long talk find found study studies real stay today form'.split(' '));
const SYN={colour:'color',colours:'color',flavor:'flavour',flavors:'flavour',flavours:'flavour',taste:'flavour',tastes:'flavour',flavourful:'flavour',odour:'aroma',odor:'aroma',smell:'aroma',scent:'aroma',smells:'aroma',decaffeinated:'decaf',decaffeination:'decaf',fertilizer:'fertiliser',fertilizers:'fertiliser',geisha:'gesha',cupping:'cupping',expensive:'cost',pricey:'cost',costly:'cost',costs:'cost',triangulation:'triangle',triangular:'triangle',canephora:'robusta',bicarbonate:'carbonate',froth:'foam',microfoam:'foam',frothing:'foam',iced:'cold',noise:'sound',noisy:'sound',loud:'sound',music:'sound',profitable:'profit',profits:'profit',earnings:'income',earn:'income',salary:'income',species:'species',varieties:'variety',varietal:'variety',varietals:'variety',cultivar:'variety',cultivars:'variety',heating:'heat',kettle:'kettle',limescale:'limescale',freezer:'freeze',freezing:'freeze',frozen:'freeze',storing:'store',storage:'store',stored:'store',grinding:'grind',grinder:'grinder',grinders:'grinder',ground:'grind',grinds:'grind',roasting:'roast',roasted:'roast',roasts:'roast',roaster:'roast',brewing:'brew',brewed:'brew',brews:'brew',fermented:'ferment',fermentation:'ferment',fermenting:'ferment',healthy:'health',sweetness:'sweet',sweeter:'sweet',bitterness:'bitter',sourness:'sour',acidity:'acid',acidic:'acid',acids:'acid',extraction:'extract',extracted:'extract',extracting:'extract',tasting:'tasting',taster:'tasting',tasters:'tasting',lab:'lab',mug:'cup'};
const stem=w=>SYN[w]||(w=w.length>4?w.replace(/ies$/,'y').replace(/(?:ing|ed|es|s|e)$/,''):w.replace(/([^s])s$/,'$1'),SYN[w]||w);
const words=s=>(String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)||[]);
const terms=s=>words(s).filter(w=>w.length>1&&!STOP.has(w)).map(stem);
const index=docs=>{const df=new Map(),D=docs.map(t=>{const m=new Map();for(const w of terms(t))m.set(w,(m.get(w)||0)+1);for(const w of m.keys())df.set(w,(df.get(w)||0)+1);return{m,l:[...m.values()].reduce((a,b)=>a+b,0)}});const av=D.reduce((a,d)=>a+d.l,0)/(D.length||1),N=D.length;
 const idf=w=>Math.log(1+(N-(df.get(w)||0)+.5)/((df.get(w)||0)+.5));
 return{df,idf,score(i,q){const d=D[i];let s=0;for(const w of q){const f=d.m.get(w);if(f)s+=idf(w)*f*2.2/(f+1.2*(.25+.75*d.l/av))}return s},cover(i,q){let a=0,b=0;for(const w of q){const v=idf(w);b+=v;if(D[i].m.has(w))a+=v}return b?a/b:0}}};
let P,pI,A,aI,qI,S,sI,EP;
const init=(o)=>{EP=o.episodes;P=o.passages;A=o.answers;S=[...o.sources,...o.more.map(m=>({...m,w:m.d,e:[]}))];pI=index(P.map(p=>p[1]));aI=index(A.map(a=>a.q+' '+a.q+' '+a.w));sI=index(S.map(s=>s.t+' '+s.t+' '+s.d+' '+s.w))};
const AD=/sponsor|subscribe|instagram|show notes|podcast app|review|filter stories|patreon|my episode|previous episode|next episode|coming up next/i;
const top=(n,f)=>Array.from({length:n},(_,i)=>({i,s:f(i)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);
// Best one to three sentences of a passage, so quotes stay short
const quote=(t,q)=>{const s=t.split(/(?<=[.?!])\s+/);let b=0,bs=-1;for(let i=0;i<s.length;i++){const w=s.slice(i,i+2).join(' '),T=new Set(terms(w));let v=0;for(const x of q)if(T.has(x))v+=pI.idf(x);if(AD.test(w))v*=.3;if(w.length<60)v*=.6;if(v>bs){bs=v;b=i}}let o=s.slice(b,b+2).join(' ');if(o.length<110&&s[b+2])o+=' '+s[b+2];if(o.length>420)o=o.slice(0,420).replace(/\s\S*$/,'')+'…';return o};
const quotes=(q,k,only,boost=[],strict)=>{const out=[],seen={};for(const x of top(P.length,i=>only&&P[i][0]!==only||strict&&!boost.includes(P[i][0])?0:pI.score(i,q)*(boost.includes(P[i][0])?1.5:1)*(AD.test(P[i][1])?.75:1)).slice(0,60)){const n=P[x.i][0];if((seen[n]||0)>=(only?k:boost.length===1?2:1))continue;seen[n]=(seen[n]||0)+1;out.push({n,own:P[x.i][2],text:quote(P[x.i][1],q),s:x.s,i:x.i});if(out.length>=k)break}return out};
const ask=(text)=>{
 const raw=String(text),m=raw.match(/\b(?:episode|ep\.?)\s*#?(\d{1,2})\b/i);let only=m&&EP.find(e=>e.n===+m[1])?+m[1]:null;
 const q=[...new Set(terms(raw.replace(/\b(?:episode|ep\.?)\s*#?\d{1,2}\b/gi,' ').replace(/\b20\d\d\b/g,' ')))];
 if(!q.length)return only?{kind:'episode',episode:only,quotes:[],links:links([],[only],[]),related:[]}:{kind:'empty'};
 const hits=top(A.length,i=>aI.score(i,q)*(.35+.65*aI.cover(i,q))),h=hits[0],c=h?aI.cover(h.i,q):0;
 // words the written answers never use make a match less certain; judge them by the transcripts too
 const strong=h&&!only&&(c>=.62&&h.s>=2.4||c>=.45&&h.s>=4);
 const a=strong?A[h.i]:null;
 const refs=a?[...new Set([...a.a.matchAll(/\[(\d+)\]/g)].map(x=>+x[1]))]:[];
 const qs=a&&a.x&&!refs.length?[]:quotes(a?.x?terms(a.a):a?[...new Set([...q,...terms(a.q)])]:q,a?.x?2:3,only,refs,a?.x);
 let cov=0;for(const x of quotes(q,6,only))cov=Math.max(cov,pI.cover(x.i,q));
 const known=q.filter(w=>pI.df.has(w)).length/q.length;
 const onTopic=true;
 const kind=a?(a.x?'outside':'answer'):(cov>=.6&&known>=.6&&qs.length&&onTopic)?'quotes':'uncovered';
 const said=kind==='uncovered'?[...new Set(q.flatMap(w=>Object.hasOwn(INDEX,w)?INDEX[w]:[]))].slice(0,4):[];
 return{kind,said,answer:a,quotes:kind==='uncovered'&&(cov<.45||!onTopic)?[]:qs,links:links(a?[...q,...terms(a.q)]:q,refs.length?refs:qs.map(x=>x.n),a?.l||[],kind==='uncovered'),related:hits.filter(x=>A[x.i]!==a&&x.s>1.2).slice(0,3).map(x=>A[x.i].q),cov,missing:a?words(raw).filter(w=>w.length>2&&!STOP.has(w)&&!/^\d+$/.test(w)&&!aI.df.has(stem(w))):[],score:h?.s,ac:c,only}};
const links=(q,eps,must,strict)=>{q=[...new Set(q)];const R=S.map((s,i)=>({s,v:(sI.score(i,q)+(strict?0:s.e.filter(n=>eps.includes(n)).length?1.6:0))*(s.k==='Filter Stories'&&!strict?.7:1)+(must.includes(s.t)?99:0),c:sI.score(i,q)})).filter(x=>x.v>=99||x.c>(strict?2.6:1.4)||(!q.length&&x.v>0)).sort((a,b)=>b.v-a.v);const m=R.find(x=>x.v<99)?.v||0;return R.filter(x=>x.v>=99||x.v>=m*.4&&!(x.s.k==='Filter Stories'&&x.c<(must.length?99:3.8))).slice(0,must.length>2?must.length+1:5).map(x=>x.s)};
return{init,ask,terms};
})();
