const vote=async(act,data)=>{await call('/api/election/'+act,data);await pages.elections();say('Done.')};
pages.elections=async function(){const r=await call('/api/election');
 const inp=(label,v,type)=>{const i=el('input',{type:type||'text',value:v,'aria-label':label});return[el('label',{},label,i),i]};
 const[tl,t]=inp('Election title','General Election'),[nl,n]=inp('Days of nominations','5','number'),[cl,c]=inp('Days of campaigning','6','number'),[vl,v]=inp('Days of voting','3','number');
 head('elections','Elections',el('p',{className:'mu'},`${r.electors} registered electors`),
  r.officer&&!r.items.some(d=>d.status!=='Certified')&&el('details',{className:'item'},el('summary',{},'Call an election'),tl,nl,cl,vl,el('div',{className:'row'},button('Publish notice',()=>vote('call',{title:t.value,nominations:+n.value,campaign:+c.value,voting:+v.value}),'go'))),
  ...(r.items.length?r.items.map(d=>{const code=d.code,statement=el('textarea',{placeholder:'Your statement to voters','aria-label':'Statement',rows:3}),reason=el('textarea',{placeholder:'Reason for challenge','aria-label':'Challenge'}),picks=[];
   const step={Nominations:0,Campaign:1,Voting:2}[d.status],voting=d.status==='Voting'&&r.citizen&&!d.voted;
   return el('div',{className:'item'},el('strong',{},d.title),el('div',{className:'code'},d.status),el('div',{className:'mu'},`${d.seats} seats, ${d.turnout} have voted`+(step!==undefined?`. This stage runs until at least ${day(d.since+d.days[step]*864e5)}`:'')),
    voting&&el('p',{},'Tick everyone you are happy to see elected. You cannot change your vote.'),
    ...d.candidates.map(x=>{const box=voting&&el('input',{type:'checkbox'});if(box)picks.push([x.id,box]);return el('div',{},el('label',{},box,x.name),el('div',{className:'mu'},x.statement))}),
    voting&&el('div',{className:'row'},button('Cast my vote',()=>vote('vote',{code,choices:picks.filter(p=>p[1].checked).map(p=>p[0])}),'go')),
    d.voted&&d.status==='Voting'&&el('p',{},'Your vote has been recorded.'),
    d.status==='Nominations'&&r.citizen&&el('div',{},statement,button(d.standing?'Update my statement':'Stand as a candidate',()=>vote('stand',{code,statement:statement.value}))),
    ...(d.result||[]).map(x=>el('div',{},`${x.name}: ${x.votes} (${x.outcome})`)),
    d.status==='Counting'&&r.citizen&&el('details',{},el('summary',{},'Challenge the count'),reason,button('Lodge challenge',()=>vote('challenge',{code,reason:reason.value}))),
    ...(d.challenges||[]).map((x,index)=>{const a=el('input',{placeholder:'Answer','aria-label':'Answer'});return el('div',{className:'item'},`${x.by}: ${x.reason}`,x.answer?el('div',{},'Answer: '+x.answer):el('div',{},a,button('Answer',()=>vote('resolve',{code,index,answer:a.value}))))}),
    r.officer&&el('div',{className:'row'},step!==undefined&&button(['Open campaign','Open voting','Close voting and count'][step],()=>vote('advance',{code}),'go'),d.status==='Counting'&&button('Certify result',()=>vote('certify',{code}),'go'),d.status==='Certified'&&!d.ranoff&&d.result.some(x=>x.outcome==='Tied')&&button('Call run-off',()=>vote('runoff',{code}))))}):[el('p',{},'No election has been called.')]))};
