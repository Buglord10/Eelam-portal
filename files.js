const MAX=10*1024*1024;
export async function upload({q,u,env,send}){
 const name=String(u.searchParams.get('name')||'').replace(/[^\w .()-]/g,'_').slice(-100),ext=name.split('.').pop().toLowerCase();
 if(Number(q.headers.get('content-length'))>MAX)throw Error('Files can be up to 10 MB');
 const data=await q.arrayBuffer(),h=new Uint8Array(data,0,Math.min(4,data.byteLength)),head=String.fromCharCode(...h);
 if(data.byteLength>MAX)throw Error('Files can be up to 10 MB');
 if(!(ext==='pdf'&&head==='%PDF')&&!(ext==='docx'&&head.startsWith('PK')))throw Error('Upload a PDF or Word (.docx) file');
 const id=crypto.randomUUID();await env.FILES.put(id,data,{metadata:{name,ext}});return send(200,{id,name})}
export async function download(env,id){
 const{value,metadata}=await env.FILES.getWithMetadata(id,{type:'stream'});if(!value)return new Response('File not found',{status:404});
 const pdf=metadata.ext==='pdf';
 return new Response(value,{headers:{'Content-Type':pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':`${pdf?'inline':'attachment'}; filename="${metadata.name}"`,'X-Content-Type-Options':'nosniff'}})}
// the file and link someone attached to a Bill, decree or announcement
export async function attachment(env,b){
 const out={};const link=String(b.link||'').trim();
 if(link){if(!/^https:\/\/\S{4,400}$/.test(link))throw Error('A link must start with https://');out.link=link}
 if(b.file){const{value,metadata}=await env.FILES.getWithMetadata(String(b.file),{type:'stream'});if(!value)throw Error('Upload the file again');await value.cancel();out.file=String(b.file);out.name=metadata.name}
 return out}
