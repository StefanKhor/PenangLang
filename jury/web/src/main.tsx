import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ArrowUpRight, ScanLine, Scale, Users, MessageCircle, Clock3, History, PackageSearch, Search, Check, CheckCircle2, ChevronLeft, ChevronRight, LockKeyhole, Sparkles, Hand, RotateCcw, ShoppingBag, Store, CircleHelp, Camera, AlertCircle, Gavel, Star } from 'lucide-react'
import { Card, Badge, Button, Accordion, AccordionItem, AccordionTrigger, AccordionContent, Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger, Progress, cn } from './components/ui'
import './style.css'
import type { ScanModel } from './ModelViewer'
const ModelViewer = lazy(() => import('./ModelViewer'))

const labels = {refund_buyer:'Refund buyer',side_with_seller:'Side with seller',partial_refund:'Partial refund'} as const
type Choice = keyof typeof labels
const choices = Object.keys(labels) as Choice[]
type Role = 'buyer'|'seller'
type Support = Role|'unclear'
type Defect = {type:string;severity:'severe'|'moderate'|'minor';assessedBy?:'ai'|'scanner';photo:number;x:number;y:number;confidence:number;description:string}
type Evidence = {check:'chat'|'complaint_vs_scan'|'cause'|'timeline'|'history';headline:string;finding:string;quote:string;supports:Support;strength:'weak'|'moderate'|'strong';juryVisible:boolean}
type Brief = {agreedFacts:string[];buyerPosition:string;sellerPosition:string;evidenceForBuyer:string[];evidenceForSeller:string[];uncertainties:string[]}
type Counts = Record<Choice,number>
type Tally = {counts:Counts;total:number}
type JurorProfile = {name:string;rating:number;orders:number;memberSince:number}
type JurorIdentity = {role:Role;profile:JurorProfile}
type JoinedJuror = Pick<JurorProfile,'name'|'rating'> & {role:Role;voted:boolean}
type Selection = {simulated:true;minRating:number;eligiblePool:number;drawn:number;excludedForConflict:number;rules:string[]}
type Voting = Tally & {open:boolean;byRole:Record<Role,Tally>;jurors:JoinedJuror[]}
type Outcome = {refundAmount:number;currency:string;steps:string[]}
type Result = {outcome:Outcome|null;juryDecision:Choice|null;buyerDecision:Choice|null;sellerDecision:Choice|null;consensus:'agree'|'split'|null;aiRecommendation:{decision:Choice;reasons:string[]};agree:boolean}
type Claim = {id:string;item:string;complaint:string;photos:{side:string;source:string;url:string}[];defects:Defect[];evidence:Evidence[];brief:Brief;route:'jury'|'approve'|'reject';sample:boolean;model?:ScanModel;selection:Selection;voting:Voting;result:Result|null}
const weights = {weak:1,moderate:2,strong:3} as const
const juryVisible = (e:Evidence) => e.juryVisible !== false && e.check !== 'history'
const weight = (items:Evidence[], side:Support) => items.filter(e=>juryVisible(e)&&e.supports===side).reduce((sum,e)=>sum+weights[e.strength],0)
const amountLabel = (o:Outcome) => o.refundAmount===0?'No refund':o.currency+' '+o.refundAmount.toFixed(2)+' refunded'
function Strength({e}:{e:Evidence}){return <span className="strength-dots" aria-label={e.strength+' evidence strength'} title={e.strength+' evidence strength'}>{Array.from({length:weights[e.strength]},(_,i)=><i key={i}/>)}</span>}
const supportLabels = {buyer:'Supports buyer',seller:'Supports seller',unclear:'Contested'}
const checkMeta = {chat:[MessageCircle,'Chat'],complaint_vs_scan:[ScanLine,'Scan'],cause:[PackageSearch,'Cause'],timeline:[Clock3,'Timeline'],history:[History,'History']} as const
const decision = (c:Choice|null) => c ? labels[c] : 'No votes were cast'
const base = (id:string) => '/api/cases/'+encodeURIComponent(id)
async function request<T>(path:string, body?:unknown):Promise<T> {
  const res = await fetch(path, body===undefined ? {cache:'no-store'} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await res.json()
  if(!res.ok) throw Object.assign(new Error(data.error || 'Request failed'),{status:res.status})
  return data
}
function useClaim(id:string) {
  const [claim,setClaim]=useState<Claim|null>(null), [error,setError]=useState('')
  useEffect(()=>{let active=true,timer:ReturnType<typeof setTimeout>; async function poll(){try{const c=await request<Claim>(base(id));if(active){setClaim(prev=>prev&&!prev.voting.open&&c.voting.open?prev:c);setError('')}}catch(e){if(active)setError((e as Error).message)}finally{if(active)timer=setTimeout(poll,1000)}}poll();return()=>{active=false;clearTimeout(timer)}},[id])
  return {claim,setClaim,error,setError}
}
function navigate(path:string){history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0)}
function Logo(){return <a href="/" className="logo" onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate('/')}}}><span className="logo-mark"><Scale size={22}/></span> Fair Refund<span className="logo-dot">.</span></a>}
function Avatar({role,large=false,index=0}:{role:Role;large?:boolean;index?:number}) {
  const buyer=role==='buyer', color=buyer?'var(--buyer)':'var(--seller)', pale=buyer?'var(--buyer-tint)':'var(--seller-tint)', skin=['var(--art-skin-light)','var(--art-skin-deep)','var(--art-skin-medium)'][index%3]
  return <svg className={large?'avatar-large':'avatar'} viewBox="0 0 100 100" role="img" aria-label={buyer?'Buyer juror':'Seller juror'}><rect x="2" y="2" width="96" height="96" rx="29" fill={pale}/><circle cx="50" cy="36" r="19" fill={skin}/><path d={index%2?'M31 32 Q29 9 50 12 Q74 12 69 34 L60 25 35 31Z':'M31 33 Q26 10 49 12 Q72 12 70 33 Q56 31 44 23Z'} fill="var(--ink)"/><path d="M18 83 Q19 57 42 56 L50 66 58 56 Q81 57 82 83 Z" fill={color}/><circle cx="43" cy="37" r="1.7" fill="var(--ink)"/><circle cx="57" cy="37" r="1.7" fill="var(--ink)"/><path d="M44 44 Q50 49 56 44" fill="none" stroke="var(--art-smile)" strokeWidth="2" strokeLinecap="round"/><rect x="64" y="71" width="24" height="24" rx="8" fill="white"/>{buyer?<path d="M70 80h12l-1 9h-10z M73 80v-2a3 3 0 0 1 6 0v2" fill="none" stroke={color} strokeWidth="1.8"/>:<path d="M69 81h14l-2-5H71z M71 82v7h10v-7 M75 89v-5h3v5" fill="none" stroke={color} strokeWidth="1.8"/>}</svg>
}
// One-shot progress for visual counts; reduced motion always shows the final value.
function useMotionProgress(active:boolean,duration:number) {
  const [progress,setProgress]=useState(0)
  const completed=useRef(false)
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setReduced(media.matches)
    media.addEventListener('change',change)
    return()=>media.removeEventListener('change',change)
  },[])
  useEffect(()=>{
    if(!active||completed.current)return
    if(reduced){completed.current=true;setProgress(1);return}
    let frame=0
    const start=performance.now()
    const tick=(now:number)=>{
      const t=Math.min(1,(now-start)/duration)
      setProgress(1-Math.pow(1-t,3))
      if(t<1)frame=requestAnimationFrame(tick)
      else completed.current=true
    }
    frame=requestAnimationFrame(tick)
    return()=>cancelAnimationFrame(frame)
  },[active,duration,reduced])
  return reduced?1:progress
}
function Balance({buyer,seller,unclear,hero=false,active=true}:{buyer:number;seller:number;unclear:number;hero?:boolean;active?:boolean}) {
  const target=Math.max(-12,Math.min(12,(seller-buyer)*5))
  const tilt=active||window.matchMedia('(prefers-reduced-motion: reduce)').matches?target:0
  const progress=useMotionProgress(active&&!hero,1200)
  return <div className={cn('balance',hero&&'balance-hero')}><svg viewBox="0 0 620 280" role="img" aria-label={hero?'Balanced buyer and seller illustration':buyer+' buyer, '+seller+' seller, '+unclear+' contested evidence weight'}>
    <defs><pattern id="dots" width="17" height="17" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="var(--border)"/></pattern></defs>
    <rect x="32" y="12" width="556" height="244" rx="8" fill="var(--tint)"/><rect x="32" y="12" width="556" height="244" rx="8" fill="url(#dots)" opacity=".6"/>
    <ellipse cx="310" cy="249" rx="189" ry="12" fill="var(--tint-warm)"/>
    <path d="M310 77 L310 221" stroke="var(--ink)" strokeWidth="13" strokeLinecap="round"/><path d="M254 235 Q259 216 280 216 H340 Q361 216 366 235Z" fill="var(--ink)"/>
    <g style={{transform:'rotate('+tilt+'deg)',transformOrigin:'310px 78px',transition:'transform 1.2s cubic-bezier(.22,1.32,.38,1)'}}>
      <path d="M141 78 Q310 64 479 78" stroke="var(--ink)" strokeWidth="12" fill="none" strokeLinecap="round"/>
      {[{x:145,n:buyer,color:'var(--buyer)',ink:'var(--buyer-ink)',light:'var(--buyer-tint)',label:'Buyer'},{x:475,n:seller,color:'var(--seller)',ink:'var(--seller-ink)',light:'var(--seller-tint)',label:'Seller'}].map(p=><g key={p.label} transform={'translate('+p.x+' 78)'}><g style={{transform:'rotate('+(-tilt)+'deg)',transformOrigin:'0 0',transition:'transform 1.2s cubic-bezier(.22,1.32,.38,1)'}}><path d="M0 0 L-64 108 M0 0 L64 108" stroke={p.color} strokeWidth="3" strokeLinecap="round"/><path d="M-76 107 H76 Q68 149 0 149 Q-68 149 -76 107Z" fill={p.color}/><rect x="-47" y="46" width="94" height="67" rx="8" fill={p.light}/><text y="91" textAnchor="middle" fontWeight="800" fontSize="40" fill={p.ink}>{hero?'✓':Math.round(p.n*progress)}</text><text y="135" textAnchor="middle" fill="var(--ink)" fontSize="19" fontWeight="800">{p.label}</text></g></g>)}
    </g>
    <circle cx="310" cy="78" r="14" fill="var(--surface)" stroke="var(--ink)" strokeWidth="6"/>
    {!hero&&<g><rect x="258" y="149" width="104" height="47" rx="8" fill="var(--surface)" stroke="var(--border)"/><text x="310" y="169" fontSize="20" fontWeight="800" textAnchor="middle" fill="var(--muted)">{Math.round(unclear*progress)}</text><text x="310" y="185" fontSize="12" fontWeight="700" textAnchor="middle" fill="var(--muted)">Contested</text></g>}
    {hero&&<g fill="var(--primary)"><path d="M78 38 l5 10 11 5-11 5-5 10-5-10-11-5 11-5Z"/><path d="M538 30 l4 8 8 4-8 4-4 8-4-8-8-4 8-4Z"/></g>}
  </svg></div>
}
function stageTitle(n:number,title:string,Icon:typeof ScanLine){return <div className="stage-title"><div className="number">{n}</div><div><h2>{title}</h2></div><Icon className="stage-icon" size={27}/></div>}
function Sample({sample,live=false}:{sample:boolean;live?:boolean}){return sample?<Badge variant="sample"><AlertCircle size={13} className="mr-1"/>Sample data</Badge>:live?<Badge className="live-ai"><span/>Live AI analysis</Badge>:null}
const severityLabel = (severity:Defect['severity']) => severity
function AssessmentHint({defect}:{defect:Defect}){return defect.assessedBy==='ai'?<small className="assessment-hint">AI-assessed</small>:null}
const initialPhoto = (claim:Claim) => claim.defects.find(d=>claim.photos[d.photo])?.photo ?? 0
function ScanPanel({claim}:{claim:Claim}){
  const [showModel,setShowModel]=useState(!!claim.model)
  return <div className="scan-visual">{claim.model&&<div className="scan-toggle" role="group" aria-label="Evidence view"><button aria-pressed={showModel} onClick={()=>setShowModel(true)}>3D model</button><button aria-pressed={!showModel} onClick={()=>setShowModel(false)}>Photos</button></div>}{showModel&&claim.model?<Suspense fallback={<div className="model-canvas"><div className="model-status">Loading 3D viewer…</div></div>}><ModelViewer model={claim.model}/></Suspense>:<Photos claim={claim}/>}</div>
}
function Photos({claim,phone=false}:{claim:Claim;phone?:boolean}) {
  const [photo,setPhoto]=useState(()=>initialPhoto(claim)), [pin,setPin]=useState<number|null>(null), [scanning,setScanning]=useState(!phone)
  useEffect(()=>{const timer=setTimeout(()=>setScanning(false),1600+claim.defects.length*250+650);return()=>clearTimeout(timer)},[])
  const p=claim.photos[photo]
  if(!p)return <div className="no-photo"><Camera size={38}/><p>No photos available</p></div>
  const defects=claim.defects.map((d,i)=>({...d,i})).filter(d=>d.photo===photo)
  return <div className="photo-card"><div className={cn("photo-frame",scanning&&"scan-active")}><img src={p.url} alt={p.side+' view of '+claim.item}/>{defects.map((d,i)=><button key={d.i} className={'pin '+d.severity} style={{left:d.x*100+'%',top:d.y*100+'%',animationDelay:scanning?(1600+i*250)+'ms':undefined}} aria-label={d.description} aria-expanded={pin===d.i} onClick={()=>setPin(pin===d.i?null:d.i)}>{d.i+1}</button>)}{pin!==null&&defects.find(d=>d.i===pin)&&<div className="pin-popover"><button onClick={()=>setPin(null)} aria-label="Close defect" className="float-right text-xl">×</button><b className="capitalize">{severityLabel(claim.defects[pin].severity)} · {claim.defects[pin].type}</b><AssessmentHint defect={claim.defects[pin]}/><p>{claim.defects[pin].description}</p></div>}</div><div className="photo-caption"><span className="capitalize"><Camera size={15}/> {p.side} view</span><Badge variant="outline">{p.source==='captured'?'Captured in app':'Uploaded'}</Badge>{claim.photos.length>1&&<div className="photo-nav"><button aria-label="Previous photo" onClick={()=>{setScanning(false);setPhoto((photo+claim.photos.length-1)%claim.photos.length);setPin(null)}}><ChevronLeft size={19}/></button>{photo+1}/{claim.photos.length}<button aria-label="Next photo" onClick={()=>{setScanning(false);setPhoto((photo+1)%claim.photos.length);setPin(null)}}><ChevronRight size={19}/></button></div>}</div>{claim.photos.length>1&&<div className="scan-thumbnails">{claim.photos.map((image,i)=><button key={image.url} aria-pressed={photo===i} aria-label={image.side+' photo'} onClick={()=>{setPhoto(i);setPin(null);setScanning(false)}}><img src={image.url} alt=""/><span>{image.side}</span></button>)}</div>}</div>
}
function Defects({defects}:{defects:Defect[]}){return <div className="defects">{defects.length?defects.map((d,i)=><span key={i} className={'defect-chip '+d.severity}><span className="severity-dot"/><b className="capitalize">{d.type}</b><span className="capitalize">{severityLabel(d.severity)}</span><AssessmentHint defect={d}/></span>):<Badge variant="buyer">No visible defects</Badge>}</div>}
function EvidenceCards({items,phone=false}:{items:Evidence[];phone?:boolean}) {
  const unique=items.filter((e,i)=>items.findIndex(item=>item.check===e.check)===i)
  const shown=phone?[...unique,...items.filter(e=>!unique.includes(e))].filter(juryVisible).slice(0,5):[...items].sort((a,b)=>Number(!juryVisible(a))-Number(!juryVisible(b)))
  return <div className="evidence-grid">{shown.map((e,i)=>{const [Icon,name]=checkMeta[e.check]||[CircleHelp,'Evidence'];return <Dialog key={i}><DialogTrigger asChild><button type="button" style={{"--evidence-delay":(i*120)+"ms"} as React.CSSProperties} className={'evidence-card '+e.supports+(!juryVisible(e)?' hidden-evidence':'')} aria-label={e.headline+', '+e.strength+' evidence'+(!juryVisible(e)?', Hidden from jury':'')}><div className="evidence-top"><span className="check-icon"><Icon size={21}/></span><span>{name}</span><Strength e={e}/><ArrowUpRight size={17} className="evidence-arrow"/></div><strong>{e.headline||e.finding.split(/\s+/).slice(0,8).join(' ')}</strong>{juryVisible(e)?<Badge variant={e.supports==='unclear'?'default':e.supports}>{supportLabels[e.supports]}</Badge>:<Badge><LockKeyhole size={13} className="mr-1"/>Hidden from jury</Badge>}</button></DialogTrigger><DialogContent><div className="dialog-icon"><Icon size={25}/></div>{juryVisible(e)?<Badge variant={e.supports==='unclear'?'default':e.supports}>{supportLabels[e.supports]}</Badge>:<Badge><LockKeyhole size={13} className="mr-1"/>Hidden from jury</Badge>}<Strength e={e}/><DialogTitle className="text-2xl font-extrabold mt-3">{e.headline||name}</DialogTitle><DialogDescription className="text-muted text-lg mt-3">{e.finding}</DialogDescription>{e.quote&&<blockquote className="quote-detail">“{e.quote}”</blockquote>}</DialogContent></Dialog>})}</div>
}
function BriefPanel({brief:b,expanded=false}:{brief:Brief;expanded?:boolean}) {
  const list=(items:string[])=><ul className="list-disc pl-5 space-y-1">{items.map((s,i)=><li key={i}>{s}</li>)}</ul>
  return <Card className="brief-card"><Accordion type="single" collapsible defaultValue={expanded?'brief':undefined}><AccordionItem value="brief"><AccordionTrigger><span className="flex items-center gap-3"><Scale size={21} className="text-accent"/> Neutral case brief</span></AccordionTrigger><AccordionContent><div className="brief-grid"><div><h4>Agreed facts</h4>{list(b.agreedFacts)}</div><div><h4>Uncertainties</h4>{list(b.uncertainties)}</div><div><h4>Buyer’s position</h4><p>{b.buyerPosition}</p></div><div><h4>Seller’s position</h4><p>{b.sellerPosition}</p></div><div className="brief-evidence"><h4>Evidence for each side</h4><div className="brief-grid"><div><Badge variant="buyer">Buyer</Badge>{list(b.evidenceForBuyer)}</div><div><Badge variant="seller">Seller</Badge>{list(b.evidenceForSeller)}</div></div></div></div></AccordionContent></AccordionItem></Accordion></Card>
}
const avatarIndex = (name:string) => Array.from(name).reduce((sum,c)=>sum+c.charCodeAt(0),0)
function IdentityCard({identity:{role,profile}}:{identity:JurorIdentity}) {
  return <Card className="identity-card"><Avatar role={role} index={avatarIndex(profile.name)}/><div className="identity-details"><span className="identity-label">Signed in as</span><strong>{profile.name}</strong><div className="identity-stats"><span className="rating"><Star size={15} fill="currentColor"/> {profile.rating.toFixed(1)}</span><span>{profile.orders} orders</span><span>Member since {profile.memberSince}</span></div><span className="demo-note">Simulated for demo</span></div></Card>
}
function SelectionCard({selection:s}:{selection:Selection}) {
  return <Card className="selection-card"><div className="selection-heading"><h3>How this jury was chosen</h3><span className="demo-note">Simulated for demo</span></div><p><b>{s.drawn}</b> jurors drawn at random from {s.eligiblePool.toLocaleString('en-US')} eligible · {s.excludedForConflict} excluded for conflict of interest</p><div className="selection-rules">{s.rules.map((rule,i)=><span key={rule} className={cn('selection-rule',i===0&&'rating-rule')}>{i===0&&<Star size={13} fill="currentColor"/>}{rule}</span>)}</div></Card>
}
function VoteGroup({role,tally,open,jurors}:{role:Role;tally:Tally;open:boolean;jurors:JoinedJuror[]}) {
  const members=jurors.filter(j=>j.role===role)
  return <Card className={'vote-group '+role}><div className="group-title"><div className="flex items-center gap-2">{role==='buyer'?<ShoppingBag size={20}/>:<Store size={20}/>}<h3>{role==='buyer'?'Buyers':'Sellers'}</h3></div><strong title="Votes cast">{tally.total}</strong></div><div className="avatars">{members.map((j,i)=><div className="joined-juror" key={j.name+'-'+i} title={j.name+' · '+j.rating.toFixed(1)+'★ · '+(j.voted?'Voted':'Not yet voted')}><div className="juror-avatar"><Avatar role={role} index={avatarIndex(j.name)}/>{j.voted&&<span className="juror-voted" aria-label="Voted"><Check size={12} strokeWidth={3}/></span>}</div><span className="juror-name">{role==='buyer'?j.name.split(' ')[0]:j.name}</span></div>)}{!members.length&&open&&Array.from({length:4},(_,i)=><span key={i} className="empty-avatar" style={{animationDelay:i*.18+'s'}} aria-hidden="true"><Users size={18}/></span>)}</div>{!members.length&&open?<p className="waiting">Waiting for the first juror</p>:choices.map(c=><div className="bar-row" key={c}><div><span>{labels[c]}</span><b>{tally.counts[c]}</b></div><Progress value={tally.total?tally.counts[c]/tally.total*100:0} indicatorClassName={role==='buyer'?'bg-buyer':'bg-seller'}/></div>)}</Card>
}
function RoomVote({tally}:{tally:Tally}) {
  return <Card className="vote-group room-vote"><div className="group-title"><div className="flex items-center gap-2"><Hand size={20}/><h3>Room vote</h3><Badge variant="outline">Show of hands</Badge></div><strong>{tally.total}</strong></div>{choices.map(c=><div className="bar-row" key={c}><div><span>{labels[c]}</span><b>{tally.counts[c]}</b></div><Progress value={tally.counts[c]/tally.total*100}/></div>)}</Card>
}
function Verdict({result:r}:{result:Result}) {
  const [revealed,setRevealed]=useState(false),[flipping,setFlipping]=useState(false)
  const progress=useMotionProgress(true,1000)
  useEffect(()=>{
    if(!flipping)return
    const timer=setTimeout(()=>{setRevealed(true);setFlipping(false)},300)
    return()=>clearTimeout(timer)
  },[flipping])
  function reveal(){
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)setRevealed(true)
    else setFlipping(true)
  }
  return <><div className="verdict verdict-reveal"><div className="confetti" aria-hidden="true">{Array.from({length:40},(_,i)=><i key={i} style={{
    "--x":((i*37+11)%100)+"%",
    "--drift":((i*29)%160-80)+"px",
    "--spin":((i%2?1:-1)*(360+i*19))+"deg",
    "--fall-delay":((i*17)%340)+"ms",
    "--fall-time":(1150+(i*47)%600)+"ms",
    "--piece-color":["var(--primary)","var(--buyer)","#ffc452","#fff"][i%4]
  } as React.CSSProperties}/>)}</div><div><span className="eyebrow"><Gavel size={17}/> JURY VERDICT</span><h2>{r.outcome?(r.outcome.refundAmount===0?amountLabel(r.outcome):r.outcome.currency+" "+(r.outcome.refundAmount*progress).toFixed(2)+" refunded"):decision(r.juryDecision)}</h2>{r.outcome&&<><p className="verdict-decision">{decision(r.juryDecision)}</p><p>The jury's decision is final</p><ul className="outcome-steps">{r.outcome.steps.map(step=><li key={step}><CheckCircle2 size={19}/>{step}</li>)}</ul></>}{r.consensus==='agree'&&<p>Buyers and sellers agree</p>}{r.consensus==='split'&&<p>Split: buyers chose {decision(r.buyerDecision)}, sellers chose {decision(r.sellerDecision)}</p>}</div><CheckCircle2 size={65} className="verdict-icon"/></div><div className="reveal-wrap"><div className={cn('flip-card',flipping&&'flipping',revealed&&'revealed')}><div className="flip-front"><LockKeyhole size={30}/><div><h3>AI recommendation is sealed</h3><p className="ai-helper">What the AI would have decided on its own. Hidden until the jury has voted.</p><p>The people have decided. Now compare the AI.</p></div><Button onClick={reveal} disabled={flipping}>Reveal AI recommendation <ArrowRight size={18}/></Button></div>{revealed&&<div className="flip-back"><Sparkles size={28}/><div><span className="eyebrow">AI RECOMMENDATION</span><p className="ai-helper">What the AI would have decided on its own. Hidden until the jury has voted.</p><h3>{labels[r.aiRecommendation.decision]}</h3><ul>{r.aiRecommendation.reasons.map((s,i)=><li key={i}>{s}</li>)}</ul>{r.juryDecision&&<Badge variant={r.agree?'buyer':'seller'}>{r.agree?'Jury and AI agree':'Jury overruled the AI'}</Badge>}</div></div>}</div></div></>
}
function Jury({claim:c,onClose,busy}:{claim:Claim;onClose:(counts?:Counts)=>void;busy:boolean}) {
  const [manual,setManual]=useState<Counts>({refund_buyer:0,side_with_seller:0,partial_refund:0})
  if(c.route!=='jury')return <div className="verdict"><div><span className="eyebrow">Decided automatically</span><h2>{c.route==='approve'?'Refund approved':'Claim rejected'}</h2></div><CheckCircle2 size={60}/></div>
  return <>{!c.voting.open&&c.result&&<Verdict result={c.result}/>}<div className={cn('jury-grid',!c.voting.open&&'closed')} >{c.voting.open&&<div className="jury-join"><Card className="qr-card"><span className="live-label"><span/> VOTING OPEN</span><h3>Scan to join the jury</h3><p className="juror-note">Simulated eligible buyers and sellers. Each earns 50 demo coins.</p><img src={base(c.id)+'/qr'} alt="QR code to join the jury"/><a className="text-accent font-bold flex items-center gap-1 text-sm" href={'/vote/'+c.id} target="_blank" rel="noreferrer">Open vote page <ArrowUpRight size={15}/></a><div className="qr-id">CASE {c.id.toUpperCase()}</div></Card><SelectionCard selection={c.selection}/></div>}<div className="tallies"><div className="tally-head"><div><h3><span>{c.voting.total}</span> {c.voting.total===1?'vote':'votes'} cast</h3><p>{c.voting.open?'Live jury votes':'Final jury votes'}</p></div>{c.voting.open&&<span className="live-label"><span/> LIVE</span>}</div><div className="groups">{c.voting.total>0&&c.voting.byRole.buyer.total===0&&c.voting.byRole.seller.total===0?<RoomVote tally={c.voting}/>:<><VoteGroup role="buyer" tally={c.voting.byRole.buyer} open={c.voting.open} jurors={c.voting.jurors}/><VoteGroup role="seller" tally={c.voting.byRole.seller} open={c.voting.open} jurors={c.voting.jurors}/></>}</div>{c.voting.open&&<div className="jury-actions"><Dialog><DialogTrigger asChild><Button variant="ghost"><Hand size={17}/> Show of hands</Button></DialogTrigger><DialogContent><DialogTitle className="text-2xl font-bold">Show of hands</DialogTitle><DialogDescription className="mt-2 text-muted">Enter the room's totals. These replace phone votes.</DialogDescription><form className="manual-form" onSubmit={e=>{e.preventDefault();onClose(manual)}}>{choices.map(ch=><label key={ch}>{labels[ch]}<input type="number" min="0" step="1" required value={manual[ch]} onChange={e=>setManual({...manual,[ch]:Number(e.target.value)})}/></label>)}<Button type="submit" disabled={busy}>Close voting</Button></form></DialogContent></Dialog><Button size="lg" disabled={busy} onClick={()=>onClose()}><LockKeyhole size={19}/> Close voting</Button></div>}</div></div></>
}
function Loading({error}:{error:string}){return <div className="loading"><Logo/><Card className="p-8 mt-6">{error?<><AlertCircle/> <h2>{error}</h2><a href="/" className="text-accent underline">Return home</a></>:<><div className="spinner"/><p>Loading claim…</p></>}</Card></div>}
function Host({id}:{id:string}) {
  const {claim:c,setClaim,error,setError}=useClaim(id),[busy,setBusy]=useState(false),[stage,setStage]=useState(1),[validationSeen,setValidationSeen]=useState(false),[evidenceSeen,setEvidenceSeen]=useState(false)
  useEffect(()=>{const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting)setStage(Number((e.target as HTMLElement).dataset.stage))},{rootMargin:'-15% 0px -65% 0px'});document.querySelectorAll('[data-stage]').forEach(el=>observer.observe(el));return()=>observer.disconnect()},[!!c])
  useEffect(()=>{
    if(!c)return
    const section=document.getElementById('stage-2')
    if(!section)return
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){setValidationSeen(true);observer.disconnect()}
    },{rootMargin:'-10% 0px -12% 0px'})
    observer.observe(section)
    const grid=section.querySelector('.evidence-grid')
    const evidenceObserver=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){setEvidenceSeen(true);evidenceObserver.disconnect()}
    },{rootMargin:'0px 0px -8% 0px'})
    if(grid)evidenceObserver.observe(grid)
    return()=>{observer.disconnect();evidenceObserver.disconnect()}
  },[!!c])
  async function close(counts?:Counts){setBusy(true);try{setClaim(await request<Claim>(base(id)+'/close',counts?{manualCounts:counts}:{}));setError('')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
  const validationProgress=useMotionProgress(validationSeen,1200)
  if(!c)return <Loading error={error}/>
  const counts=(s:Support)=>weight(c.evidence,s)
  const buyer=counts('buyer'),seller=counts('seller')
  const routeLabel={jury:'Sent to jury',approve:'Approved automatically',reject:'Rejected automatically'}[c.route]
  return <><header className="topbar"><div className="topbar-inner"><Logo/><nav className="steps" aria-label="Claim stages">{['Scan','AI validation','Human jury'].map((s,i)=><React.Fragment key={s}>{i>0&&<span className="step-divider">·</span>}<a className={stage===i+1?'active':''} href={'#stage-'+(i+1)}><span>{i+1}</span>{s}</a></React.Fragment>)}</nav><div className="case-meta"><Sample sample={c.sample} live/><span className="case-id">#{c.id.toUpperCase()}</span></div></div><nav className="summary-strip" aria-label="Claim summary"><a href="#stage-1"><ScanLine size={17}/>{c.defects.length} defects found</a><a href="#stage-2"><Scale size={19} style={{transform:"rotate("+Math.max(-15,Math.min(15,(seller-buyer)*5))+"deg)"}}/>Evidence weight: Buyer {buyer} · Seller {seller}</a><a href="#stage-3"><Gavel size={17}/>{routeLabel}</a></nav></header><main className="host">{error&&<p className="error" role="alert">{error}</p>}<section id="stage-1" data-stage="1" className="stage">{stageTitle(1,'Scan',ScanLine)}<Card className="scan-grid" style={{"--chip-delay":(1600+c.defects.filter(d=>d.photo===0).length*250+350)+"ms"} as React.CSSProperties}><ScanPanel claim={c}/><div className="scan-info"><div className="flex items-center gap-2"><Badge variant="outline">CLAIM #{c.id.toUpperCase()}</Badge><Sample sample={c.sample}/></div><h2 title={c.item}>{c.item}</h2><span className="eyebrow">BUYER'S COMPLAINT</span><blockquote>“{c.complaint}”</blockquote><div className="defect-heading"><ScanLine size={19}/><b>Detected defects</b><Badge>{c.defects.length}</Badge></div><Defects defects={c.defects}/><p className="hint">Select a numbered marker or photo pin to inspect the damage.</p></div></Card></section><section id="stage-2" data-stage="2" className={cn("stage",evidenceSeen&&"validation-seen")}>{stageTitle(2,'AI validation',Scale)}<Card className="balance-card"><div className="balance-copy"><Badge variant="outline"><Sparkles size={14} className="mr-1"/> EVIDENCE WEIGHT</Badge><h3>What does the evidence support?</h3><div className="count-summary"><Badge variant="buyer">Buyer {Math.round(buyer*validationProgress)}</Badge><Badge variant="seller">Seller {Math.round(seller*validationProgress)}</Badge><Badge>Contested {Math.round(counts('unclear')*validationProgress)}</Badge></div></div><Balance buyer={counts('buyer')} seller={counts('seller')} unclear={counts('unclear')} active={validationSeen}/></Card><div className="section-label"><h3>Evidence checks <span>{c.evidence.length}</span></h3><span>Tap any card for details <ArrowUpRight size={15}/></span></div><EvidenceCards items={c.evidence}/><BriefPanel brief={c.brief}/></section><section id="stage-3" data-stage="3" className="stage">{stageTitle(3,'Human jury',Users)}<Jury claim={c} onClose={close} busy={busy}/></section><footer><Logo/><span>AI checks the evidence. People decide.<button type="button" className="jury-reset" title="Clear jury votes" aria-label="Clear jury votes" onClick={async()=>{if(!window.confirm('Clear all jurors and votes for this case?'))return;try{setClaim(await request<Claim>(base(id)+'/reset',{}));setError('')}catch(e){setError((e as Error).message)}}}>reset</button></span></footer></main></>
}
// Keep the compact decision screen readable; the sheet always preserves the original text.
function short(text:string,limit:number){
  const words=text.trim().split(/\s+/)
  return words.length>limit?words.slice(0,limit).join(' ')+'…':text
}
function ParcelArt(){
  return <svg viewBox="0 0 260 210" className="parcel-art" aria-hidden="true">
    <circle cx="130" cy="102" r="89" fill="var(--tint)"/>
    <ellipse cx="130" cy="179" rx="77" ry="12" fill="var(--tint-warm)"/>
    <path d="M56 68 130 39 204 68 130 99Z" fill="var(--parcel-top)"/>
    <path d="M56 68 130 99 130 174 56 143Z" fill="var(--parcel-left)"/>
    <path d="M130 99 204 68 204 143 130 174Z" fill="var(--parcel-right)"/>
    <path d="M99 51 173 81 156 88 82 58Z" fill="var(--parcel-tape)"/>
    <path d="M156 88 173 81 173 110 156 117Z" fill="var(--parcel-fold)"/>
    <path d="m145 137 39-16v17l-39 16z" fill="var(--parcel-tape)"/>
    <path d="m153 140 23-10m-23 16 13-6" stroke="var(--parcel-detail)" strokeWidth="2" strokeLinecap="round"/>
    <path d="M37 96v15m-7-7h14M223 44v16m-8-8h16" stroke="var(--gradient-start)" strokeWidth="3" strokeLinecap="round"/>
  </svg>
}
function BallotArt({closed}:{closed:boolean}){
  return <svg className="ballot-art" viewBox="0 0 280 260" aria-hidden="true">
    <circle cx="140" cy="124" r="108" fill="var(--tint)"/>
    <ellipse cx="140" cy="228" rx="99" ry="12" fill="var(--tint-warm)"/>
    <path d="M55 129 85 99h110l30 30v83a12 12 0 0 1-12 12H67a12 12 0 0 1-12-12Z" fill="var(--primary)"/>
    <path d="M55 129 85 99h110l30 30Z" fill="var(--gradient-end)"/>
    <rect x="99" y="112" width="82" height="8" rx="4" fill="var(--primary-hover)"/>
    {!closed&&<g className="ballot-paper" transform="rotate(-12 140 84)"><rect x="103" y="28" width="74" height="98" rx="9" fill="white" stroke="var(--tint-warm)" strokeWidth="2"/><circle cx="140" cy="72" r="22" fill="var(--tint)"/><path d="m129 72 8 8 15-17" fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></g>}
    <rect x="55" y="129" width="170" height="95" rx="12" fill="var(--primary)"/>
    <circle cx="140" cy="176" r="24" fill="var(--tint)"/>
    {closed?<g fill="none" stroke="var(--primary)" strokeWidth="4"><rect x="130" y="173" width="20" height="14" rx="3"/><path d="M134 173v-5a6 6 0 0 1 12 0v5"/></g>:<path d="m128 176 8 8 16-18" fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>}
    <g stroke="var(--gradient-start)" strokeWidth="3" strokeLinecap="round"><path d="M38 51v18m-9-9h18M232 75v16m-8-8h16M218 20v12m-6-6h12"/></g>
  </svg>
}
type Sheet = {kind:'all'}|{kind:'evidence';index:number}|{kind:'defect';index:number}
function PhonePhoto({claim:c,role,onDetails}:{claim:Claim;role:Role;onDetails:(s:Sheet)=>void}){
  const [photo,setPhoto]=useState(()=>initialPhoto(c))
  const p=c.photos[photo]
  return <div className="decision-photo">
    {p?<div className="decision-image-wrap"><div className="decision-image"><img src={p.url} alt={p.side+' view of '+c.item}/>
      {c.defects.map((d,i)=>d.photo===photo&&<button key={i} className={'pin '+d.severity} style={{left:d.x*100+'%',top:d.y*100+'%'}} aria-label={d.description} onClick={()=>onDetails({kind:'defect',index:i})}>{i+1}</button>)}
    </div></div>:<ParcelArt/>}
    <div className="photo-tags"><Badge variant={role}>{role==='buyer'?<ShoppingBag size={13}/>:<Store size={13}/>} <span className="capitalize ml-1">{role}</span></Badge><Sample sample={c.sample}/></div>
    {c.photos.length>1&&<div className="decision-photo-nav"><button aria-label="Previous photo" onClick={()=>setPhoto((photo+c.photos.length-1)%c.photos.length)}><ChevronLeft size={20}/></button><button aria-label="Next photo" onClick={()=>setPhoto((photo+1)%c.photos.length)}><ChevronRight size={20}/></button></div>}
    <div className="item-overlay"><h1 title={c.item}>{short(c.item,5)}</h1></div>
  </div>
}
function DecisionSheet({claim:c,sheet,onClose}:{claim:Claim;sheet:Sheet|null;onClose:()=>void}){
  const entries=(sheet?.kind==='evidence'?[c.evidence[sheet.index]]:c.evidence).filter(e=>e&&juryVisible(e))
  const defect=sheet?.kind==='defect'?c.defects[sheet.index]:null
  return <Dialog open={sheet!==null} onOpenChange={v=>{if(!v)onClose()}}><DialogContent className="decision-sheet">
    <div className="sheet-handle"/>
    <DialogTitle className="text-2xl font-extrabold pr-8">{sheet?.kind==='evidence'?'Evidence details':defect?'Detected damage':'Claim details'}</DialogTitle>
    <DialogDescription className="text-muted mt-2">{c.item}</DialogDescription>
    <blockquote className="quote-detail">“{c.complaint}”</blockquote>
    {defect&&<div className="sheet-finding"><Badge>{severityLabel(defect.severity)}</Badge><AssessmentHint defect={defect}/><h3>{defect.type}</h3><p>{defect.description}</p></div>}
    {entries.map((e,i)=>e&&<div className="sheet-finding" key={i}><Badge variant={e.supports==='unclear'?'default':e.supports}>{supportLabels[e.supports]}</Badge><Strength e={e}/><h3>{e.headline||e.finding}</h3><p>{e.finding}</p>{e.quote&&<blockquote className="quote-detail">“{e.quote}”</blockquote>}</div>)}
    <BriefPanel brief={c.brief} expanded/>
  </DialogContent></Dialog>
}
function Phone({id}:{id:string}) {
  const {claim:c,error,setError}=useClaim(id),[identity,setIdentity]=useState<JurorIdentity|null>(null),[intro,setIntro]=useState(true),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Choice|null>(()=>{const value=localStorage.getItem('jury-vote-'+id) as Choice|null;return value&&choices.includes(value)?value:null}),[closed,setClosed]=useState(false)
  const [editing,setEditing]=useState(false),[sheet,setSheet]=useState<Sheet|null>(null),[voteError,setVoteError]=useState('')
  const [voterId]=useState(()=>{let v=localStorage.getItem('jury-voter-id');if(!v){v=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');localStorage.setItem('jury-voter-id',v)}return v})
  useEffect(()=>{request<JurorIdentity>(base(id)+'/jurors',{voterId}).then(setIdentity).catch(e=>setError(e.message))},[id,voterId])
  const open=!!c&&c.route==='jury'&&c.voting.open&&!closed
  async function vote(ch:Choice){setBusy(true);setVoteError('');try{await request(base(id)+'/votes',{voterId,choice:ch});setSelected(ch);setEditing(false);localStorage.setItem('jury-vote-'+id,ch);setError('')}catch(e){if((e as {status?:number}).status===409)setClosed(true);else setVoteError((e as Error).message)}finally{setBusy(false)}}
  if(!c||!identity)return <Loading error={error}/>
  const {role}=identity
  if(!open||(selected&&!editing))return <main className="confirmation-screen"><div className="role-top"><Logo/><Sample sample={c.sample}/></div><div className="confirmation-center"><BallotArt closed={!open}/><h1 role="status">{open&&selected?'Vote recorded: '+labels[selected]:'Voting has closed.'}</h1>{!open&&c.result&&<div className="phone-outcome"><p>{decision(c.result.juryDecision)}</p>{c.result.outcome&&<strong>{amountLabel(c.result.outcome)}</strong>}</div>}{open&&<Button variant="outline" size="lg" onClick={()=>{setIntro(false);setEditing(true)}}><RotateCcw size={19}/> Change my vote</Button>}</div></main>
  if(intro)return <main className={'role-screen '+role}><div className="role-top"><Logo/><Sample sample={c.sample}/></div><div className="role-center"><h1>You are on the jury as a {role}</h1><IdentityCard identity={identity}/><Button size="lg" className="w-full role-next" onClick={()=>setIntro(false)}>See the claim <ArrowRight size={22}/></Button></div></main>
  const unclear=c.evidence.filter(e=>juryVisible(e)&&e.supports==='unclear').length
  // Reserve a few words for the role, complaint, group labels and details controls.
  const sideCounts=['buyer','seller'].map(side=>c.evidence.filter(e=>juryVisible(e)&&e.supports===side).length)
  const visibleCount=sideCounts.reduce((sum,n)=>sum+Math.min(n,3),0)
  const extraWords=sideCounts.filter(n=>n>3).length*2
  const complaintLimit=visibleCount>=5?5:8
  const reserved=10+(c.sample?2:0)+extraWords+
    short(c.item,5).trim().split(/\s+/).length+
    short(c.complaint,complaintLimit).trim().split(/\s+/).length
  const headlineLimit=Math.max(3,Math.min(4,Math.floor((41-reserved)/Math.max(1,visibleCount))))
  return <main className="decision-screen">
    <PhonePhoto claim={c} role={role} onDetails={setSheet}/>
    <blockquote className="decision-complaint" title={c.complaint}>“{short(c.complaint,complaintLimit)}”</blockquote>
    <div className="decision-columns">{(['buyer','seller'] as const).map(side=>{
      const items=c.evidence.map((e,index)=>({...e,index})).filter(e=>juryVisible(e)&&e.supports===side)
      return <section className={'decision-side '+side} key={side}><h2>{side==='buyer'?<ShoppingBag size={17}/>:<Store size={17}/>}For the {side}</h2>
      <div className="decision-chips">{items.slice(0,3).map(e=>{const [Icon]=checkMeta[e.check]||[CircleHelp];return <button key={e.index} className="decision-chip" aria-label={e.headline+", "+e.strength+" evidence"} onClick={()=>setSheet({kind:'evidence',index:e.index})}><Icon size={17}/><span>{short(e.headline||e.finding,headlineLimit)}</span><Strength e={e}/></button>})}</div>
      {items.length>3&&<button className="more-link" onClick={()=>setSheet({kind:'all'})}>+{items.length-3} more</button>}</section>
    })}</div>
    <div className="decision-meta"><span>{unclear} contested</span><button onClick={()=>setSheet({kind:'all'})}>Details <ArrowUpRight size={14}/></button></div>
    {(voteError||error)&&<p className="decision-error" role="alert">{voteError||error}</p>}
    <div className="decision-actions">{choices.map((ch,i)=>{const Icon=[ShoppingBag,Store,Scale][i];return <button key={ch} className={'decision-vote vote-'+i} disabled={busy} onClick={()=>vote(ch)}><Icon size={23}/><span>{labels[ch]}</span><ChevronRight size={19}/></button>})}</div>
    <DecisionSheet claim={c} sheet={sheet} onClose={()=>setSheet(null)}/>
  </main>
}
function ScanCapture({onSkip}:{onSkip:()=>void}) {
  const video=useRef<HTMLVideoElement>(null)
  const [live,setLive]=useState(false),[stage,setStage]=useState(0)
  useEffect(()=>{
    let disposed=false,stream:MediaStream|undefined
    async function openCamera(){
      try{
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})
        if(disposed){stream.getTracks().forEach(track=>track.stop());return}
        const element=video.current
        if(element){element.srcObject=stream;await element.play();if(!disposed)setLive(true)}
      }catch{stream?.getTracks().forEach(track=>track.stop())}
    }
    void openCamera()
    const detected=setTimeout(()=>setStage(1),2500),capturing=setTimeout(()=>setStage(2),4000)
    return()=>{disposed=true;clearTimeout(detected);clearTimeout(capturing);stream?.getTracks().forEach(track=>track.stop())}
  },[])
  const status=['Point the camera at the item','Object detected','Capturing 3D scan'][stage]
  return <main className="capture-screen">
    <header className="capture-header"><span><Camera size={19}/> 3D SCANNER</span><button onClick={onSkip}>Skip <ChevronRight size={16}/></button></header>
    <div className="capture-content">
      <h1>Scan the item</h1>
      <div className="capture-frame">
        <div className="capture-placeholder" aria-hidden="true"/>
        <video ref={video} className={cn('capture-video',live&&'live')} muted autoPlay playsInline aria-label="Camera preview"/>
        <div className="capture-grid" aria-hidden="true"/>
        <div className="capture-sweep" aria-hidden="true"/>
        <div className="capture-corners" aria-hidden="true"><i/><i/><i/><i/></div>
        <div className="capture-dots" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} style={{left:`${[22,68,43,77,32,61,16,83][i]}%`,top:`${[26,23,38,68,75,58,53,42][i]}%`,'--dot-delay':`${-i*.41}s`} as React.CSSProperties}/>)}</div>
        {stage>0&&<div className="capture-lock"><span className="capture-chip"><CheckCircle2 size={14}/>{status}</span>{stage===2&&<div className="capture-ring" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27"/><circle className="capture-ring-progress" cx="32" cy="32" r="27" pathLength="100"/></svg><ScanLine size={24}/></div>}</div>}
      </div>
      <p className="capture-status" aria-live="polite"><span/>{status}</p>
    </div>
    <p className="capture-note">Demo capture. The prepared scan result is used.</p>
  </main>
}
const friendlyLoadError=(e:unknown)=>e instanceof TypeError||/load failed|failed to fetch|networkerror|network request failed/i.test((e as Error)?.message||'')?"Can't reach the server. Check it is running, then try again.":(e as Error)?.message||'Something went wrong. Please try again.'
function Home(){
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const [phase,setPhase]=useState<'home'|'capture'|'progress'>('home'),[step,setStep]=useState(0)
  const [caseUrl,setCaseUrl]=useState('')
  const started=useRef(false),active=useRef(false),mounted=useRef(true)
  const importPromise=useRef<Promise<{caseUrl:string}>|null>(null)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  function importScan(){
    if(active.current)return
    active.current=true
    const promise=request<{caseUrl:string}>('/api/cases/import-scan',{})
    importPromise.current=promise
    setPhase('capture');setError('');setStep(0);setCaseUrl('')
    promise.then(c=>{if(mounted.current&&importPromise.current===promise)setCaseUrl(c.caseUrl)},e=>{
      if(mounted.current&&importPromise.current===promise){setError(friendlyLoadError(e));setPhase('progress');active.current=false}
    })
  }
  async function loadSample(){
    setBusy(true);setError('')
    try{const c=await request<{caseUrl:string}>('/api/cases/sample',{});if(mounted.current)navigate(c.caseUrl)}
    catch(e){if(mounted.current){setError(friendlyLoadError(e));setBusy(false)}}
  }
  useEffect(()=>{if(!started.current&&new URLSearchParams(location.search).get('import')==='1'){started.current=true;importScan()}},[])
  // The sample claim has no button; it stays reachable at /?sample=1 as a fallback for the demo.
  useEffect(()=>{if(!started.current&&new URLSearchParams(location.search).get('sample')==='1'){started.current=true;void loadSample()}},[])
  useEffect(()=>{
    if(error)return
    if(phase==='capture'){const timer=setTimeout(()=>setPhase('progress'),7000);return()=>clearTimeout(timer)}
    if(phase==='progress'){
      const timers=[1,2,3].map(i=>setTimeout(()=>setStep(i),i*6000))
      return()=>timers.forEach(clearTimeout)
    }
  },[phase,error])
  useEffect(()=>{if(phase==='progress'&&step===3&&caseUrl&&!error)navigate(caseUrl)},[phase,step,caseUrl,error])
  if(phase==='capture')return <ScanCapture onSkip={()=>setPhase('progress')}/>
  const visibleStep=step===3&&!caseUrl?2:step
  if(phase==='progress')return <main className="import-screen"><div className="import-header"><Logo/><Badge className="live-ai"><span/>Live AI analysis</Badge></div><div className="import-card"><div className="import-orbit"><ScanLine size={48}/></div><span className="import-kicker">SCANNER HANDOFF</span><h1>{error?'Scan import interrupted':'Bringing evidence into focus'}</h1><p>{error?'The scan import could not be completed.':'Connecting your 3D scan to a fair claims decision.'}</p><div className="import-steps" aria-live="polite">{['Receiving 3D scan','AI validating evidence','Preparing jury'].map((label,i)=>{const Icon=[ScanLine,Sparkles,Users][i];return <div key={label} className={cn('import-step',i===visibleStep&&!error&&'current',i<visibleStep&&'complete')}><span><Icon size={22}/></span><b>{label}</b>{i<visibleStep?<CheckCircle2 size={22}/>:i===visibleStep&&!error?<i className="import-spinner"/>:<small>0{i+1}</small>}</div>})}</div>{error&&<><p className="import-error" role="alert">{error}</p><div className="home-actions"><Button onClick={importScan}><RotateCcw size={18}/>Try again</Button><Button variant="outline" onClick={()=>{setPhase('home');setError('')}}>Back to home</Button></div></>}</div></main>
  return <div className="home"><header className="home-nav"><Logo/><Badge variant="outline">EVIDENCE-LED DECISIONS</Badge></header><main className="home-main"><div className="home-content"><Badge variant="outline"><Sparkles size={15} className="mr-1"/> A BETTER WAY TO RESOLVE CLAIMS</Badge><h1>Fair Refund<span>.</span></h1><p>AI checks the evidence. People decide.</p><div className="home-actions"><Button size="lg" disabled={busy} onClick={importScan}><ScanLine size={21}/> Import scan from scanner</Button></div>{error&&<div className="error" role="alert"><p>{error}</p><Button variant="outline" className="mt-3" disabled={busy} onClick={()=>void loadSample()}><RotateCcw size={16}/>Try again</Button></div>}<div className="home-steps"><span><ScanLine size={20}/> Scan</span><span><Scale size={20}/> AI validation</span><span><Users size={20}/> Human jury</span></div></div><div className="home-art"><div className="art-label"><span className="live-label"><span/> FAIR BY DESIGN</span></div><Balance buyer={0} seller={0} unclear={0} hero/><div className="art-caption"><Avatar role="buyer"/><div><b>Two sides. One fair decision.</b><p>Clarity before judgment.</p></div><Avatar role="seller"/></div></div></main><footer className="home-footer">Fair Refund <span>Built for fairer claims.</span></footer></div>}
function App(){const [path,setPath]=useState(location.pathname);useEffect(()=>{const update=()=>setPath(location.pathname);window.addEventListener('popstate',update);return()=>window.removeEventListener('popstate',update)},[]);const [,route,id]=path.split('/');return route==='case'&&id?<Host key={id} id={decodeURIComponent(id)}/>:route==='vote'&&id?<Phone key={id} id={decodeURIComponent(id)}/>:<Home/>}
createRoot(document.getElementById('root')!).render(<App/>)
