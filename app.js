'use strict'
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s))
const root=$('#app'),modal=$('#modal'),file=$('#file')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const I=(name,cls='')=>name?'<svg aria-hidden="true" class="ico '+cls+'"><use href="#i'+name+'"/></svg>':''
const B=(a,icon,label,c='mini',id='',aria=label)=>'<button type="button" class="'+c+'" data-a="'+a+'" data-id="'+esc(id)+'" aria-label="'+esc(aria)+'" title="'+esc(aria)+'">'+I(icon)+(label?'<span>'+esc(label)+'</span>':'')+'</button>'
const spin=I('LoaderCircle','spin')
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
const pad=n=>('0'+Math.floor(n)).slice(-2)
const fmt=t=>t>=3600?Math.floor(t/3600)+':'+pad(t/60%60)+':'+pad(t%60):pad(t/60)+':'+pad(t%60)
function day(t,full=false){
 const d=new Date(t),now=new Date(),ds=d.getMonth()+1+'月'+d.getDate()+'日'
 return (d.toDateString()===now.toDateString()&&!full?'今天':(d.getFullYear()===now.getFullYear()&&!full?'':d.getFullYear()+'年')+ds)+' '+pad(d.getHours())+':'+pad(d.getMinutes())
}
let toastTimer
function toast(s){const t=$('#toast');t.textContent=s;t.className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',1900)}
function sheet(title,html){modal.innerHTML='<div class="flex sheethead"><h2>'+esc(title)+'</h2>'+B('close','X','','mini','','关闭')+'</div>'+html;if(!modal.open)modal.showModal();modal.scrollTop=0}
const close=()=>{modal.close();modal.innerHTML=''}
const catDefs=['课程学习','工作会议','灵感想法','生活随记','其他']
const hues=['clay','blue','gold','green','gray']
const icons=['BookOpen','Files','Lightbulb','Feather','Folder']
const tone=c=>hues[catDefs.indexOf(c)]||'green'
const symbol=c=>icons[catDefs.indexOf(c)]||'Folder'
const tag=c=>'<span class="pill '+tone(c)+'">'+esc(c)+'</span>'
let db,records=[],cats=[...catDefs],filter='',search='',screen='home',active='',recording=null,creating=false,openUrl='',view=0,editor=null
const temp={},running={},jobs=[]
const find=id=>records.find(d=>d.id===id)
const openDb=()=>new Promise((ok,no)=>{
 let r=indexedDB.open('tingji-notes-v1',1)
 r.onupgradeneeded=()=>{for(const k of ['notes','audio','prefs','chunks'])r.result.createObjectStore(k)}
 r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('数据库被占用'))
})
function tx(tables,mode,fn){
 return new Promise((ok,no)=>{
  const t=db.transaction(tables,mode),r=fn(name=>t.objectStore(name))
  t.oncomplete=()=>ok(r?.result);t.onabort=t.onerror=()=>no(t.error||new Error('保存失败'))
 })
}
const read=(name,key)=>tx([name],'readonly',table=>key==null?table(name).getAll():table(name).get(key))
const write=(name,key,v)=>tx([name],'readwrite',table=>table(name).put(v,key))
// Safari's private IndexedDB may accept an ArrayBuffer while rejecting a Blob.
// Read both formats so existing notes and interrupted recordings stay playable.
async function pack(blob){
 if(!blob)return null
 return {bytes:await blob.arrayBuffer(),type:blob.type,size:blob.size,name:blob.name||''}
}
function unpack(item){
 if(!item?.bytes||item instanceof Blob)return item
 return item.name?new File([item.bytes],item.name,{type:item.type}):new Blob([item.bytes],{type:item.type})
}
async function save(d,blob){
 try{
  if(!db)throw Error()
  const audio=await pack(blob||temp[d.id])
  await tx(['notes','audio'],'readwrite',table=>{table('notes').put({...d,unsaved:false},d.id);if(audio)table('audio').put(audio,d.id)})
  delete d.unsaved;delete temp[d.id]
 }catch{
  d.unsaved=true;if(blob)temp[d.id]=blob
 }
 const prev=records.findIndex(x=>x.id===d.id)
 if(prev<0)records.unshift(d);else records[prev]=d
 records.sort((a,b)=>b.created-a.created)
}
const getAudio=async id=>temp[id]||(db?unpack(await read('audio',id)):null)
async function init(){
 try{
  await openDb()
  records=(await read('notes')).sort((a,b)=>b.created-a.created)
  cats=await read('prefs','cats')||[...catDefs]
  const parts=await read('chunks'),groups=new Map()
  for(let p of parts){if(!groups.has(p.id))groups.set(p.id,[]);groups.get(p.id).push(p)}
  for(const [id,arr] of groups){
   if(!find(id)){
    arr.sort((a,b)=>a.i-b.i);const p=arr[0]
    const d={id,title:'中断的录音',created:p.created,category:'其他',audio:true,state:'error',error:'上次录音意外中断，已找回现有片段。可尝试转写或导出原声。'}
    await save(d,new Blob(arr.map(p=>unpack(p.blob)),{type:p.mime}))
   }
   if(!find(id).unsaved)await clearParts(id)
  }
 }catch{db=null}
 show('home')
 for(let d of records)if(d.state==='busy')enqueue(d.id)
}
const clearParts=id=>db&&tx(['chunks'],'readwrite',t=>t('chunks').delete(IDBKeyRange.bound(id+':',id+':\uffff')))
function show(page,id=''){
 clearTimeout(toastTimer);$('#toast').className=''
 document.body.classList.remove('searching');close();screen=page;active=id;view++;if(openUrl){URL.revokeObjectURL(openUrl);openUrl=''}
 if(page==='home')home()
 if(page==='detail')detail(find(id))
 if(page==='edit')edit(find(id))
 window.scrollTo(0,0)
}
const localStatus=()=>B('about','HardDrive',db?'本机保存':'临时模式','status')
const head=()=>'<header class="flex"><div class="brand"><img width="36" height="36" src="brand.svg" alt="">听记</div><div class="group">'+localStatus()+B('about','CircleHelp','','mini','','使用说明')+'</div></header>'
const meter=(count=37)=>'<div class="wave" aria-hidden="true">'+Array.from({length:count},(_,i)=>'<i style="height:'+Math.round(8+Math.abs(Math.cos(i*.84)*Math.sin(i*.19))*47)+'px"></i>').join('')+'</div>'
function home(){
 document.body.classList.remove('searching')
 document.body.classList.toggle('collection',!!records.length)
 const dt=new Date()
 root.innerHTML=head()+
 (!db?'<div class="warn">浏览器没有开放本机存储。退出前请导出记录。</div>':'')+
 '<section class="hero"><div class="date">'+(dt.getMonth()+1)+'月'+dt.getDate()+'日<i></i>星期'+'日一二三四五六'[dt.getDay()]+'</div><h1>说下来，记下来。</h1><p>自动转成文字，整理归类。</p>'+
 B('record','Mic','开始录音','primary mic')+'</section>'+
 '<div class="shortcuts">'+B('import','FileAudio','导入音频','quick')+B('new','PencilLine','写笔记','quick')+'</div>'+
 '<section id="asr-pack" data-state="idle" aria-label="本机语音包"><div><span id="asr-status" role="status">普通话 · 约 38 MB</span><progress hidden id="asr-progress" aria-label="语音包进度" max="1" value="0"></progress></div><button type="button" id="prepare-asr">准备语音包</button></section>'+
 '<section class="library"><div class="flex libhead"><h2>我的记录 <small>'+records.length+'</small></h2><div class="group">'+B('filter','Folder',filter||'全部分类','link')+B('search','Search','','mini','','搜索记录')+'</div></div><div id="query"></div><div id="items"></div></section>'
 window.tingjiSpeech.paint()
 if(search)searchBox(false)
 list()
}
function row(d){
 const p=d.state==='busy',bad=d.state==='error'
 let sub=p?running[d.id]?.stage||'等待转写':bad?d.error:(d.summary||d.body||'').replace(/\n/g,' ')
 const keyword=search.trim().toLowerCase()
 if(keyword&&!p&&!bad){
  for(const original of [d.body,d.raw,d.summary]){
   const text=(original||'').replace(/\n/g,' '),i=text.toLowerCase().indexOf(keyword)
   if(i<0)continue
   sub=(i>5?'…':'')+text.slice(Math.max(0,i-5),i+50)
   break
  }
 }
 return '<button class="entry" data-a="open" data-id="'+d.id+'"><span class="tile '+tone(d.category)+'">'+(p?spin:I(bad?'CircleAlert':d.audio?'AudioLines':symbol(d.category)))+'</span><span class="meta"><b>'+esc(d.title)+'</b><span>'+esc(sub)+'</span><span class="info">'+tag(d.category)+'<time>'+day(d.created)+'</time>'+(d.duration?'<span>'+fmt(d.duration)+'</span>':'')+(d.unsaved?'<em>未存盘</em>':'')+'</span></span>'+I('ChevronRight')+'</button>'
}
function list(){
 if(screen!=='home')return
 const s=search.trim().toLowerCase(),data=records.filter(d=>(!filter||filter===d.category)&&(!s||[d.title,d.body,d.raw,d.category,d.summary].join(' ').toLowerCase().includes(s)))
 $('.libhead small').textContent=(filter||s)?data.length+'/'+records.length:data.length
 $('#items').innerHTML=data.length?data.map(row).join(''):
 '<div class="zero">'+(filter||s?I('Search')+'<h3>'+esc(filter?'「'+filter+'」中':'')+'没有找到记录</h3>'+(s&&filter?B('allsearch','Search','搜全部分类','link'):B('reset','','查看全部','link')):
 '<img alt="" class="paper" src="paper.svg"><h3>第一篇听记，从一句话开始</h3><p>普通话转写在本机完成</p>'+'')+'</div>'
}
function searchBox(focus=true){
 document.body.classList.add('searching')
 $('#query').innerHTML='<div class="search">'+I('Search')+'<input type="search" id="q" placeholder="搜索标题、内容或分类" value="'+esc(search)+'">'+B('quitsearch','','取消','link','','退出搜索')+'</div>'
 $('#q').oninput=ev=>{search=ev.target.value;list()};if(focus)$('#q').focus()
}
function about(){
 sheet('使用听记','<h3>先录音，再自动成文</h3><p>请用 Safari 或 Chrome 打开，允许麦克风并保持页面在前台。录音结束后会在这台设备转写普通话，提取要点并匹配分类。识别结果可编辑。</p><h3>录音和文字只在本机</h3><p>'+(window.asrAsset?'已内置普通话语音包。':'可先准备约 38 MB 的普通话语音包，或首次转写时自动下载。下载中断后可继续。待语音包和离线页面就绪，可断网再打开同一网址。')+'录音和笔记不会上传。请在同一设备、同一浏览器打开。无痕模式、清理网站数据或浏览器回收空间会丢失记录，重要内容请及时导出。</p><p>请先征得录音参与者同意。此版本没有单独加密，不建议保存敏感咨询资料。</p>'+B('close','Check','知道了','primary full'))
}
function categorySheet(forEdit=false){
 const cur=forEdit?editor.category:filter,values=forEdit?cats:['',...cats]
 sheet(forEdit?'更改分类':'按分类查看','<div class="optlist">'+values.map(c=>'<button data-a="'+(forEdit?'category':'choose')+'" data-id="'+esc(c)+'" class="option '+tone(c)+' '+(c===cur?'chosen':'')+'">'+I(c?symbol(c):'Layers')+'<span>'+esc(c||'全部记录')+'</span><small>'+records.filter(d=>!c||d.category===c).length+'</small>'+(c===cur?I('Check'):'')+'</button>').join('')+'</div>'+B('addcat','FolderPlus','新建分类','link full',forEdit?'edit':'home'))
}
function addcat(ctx){
 sheet('新建分类','<input id="catname" maxlength="12" placeholder="例如 读书摘记" aria-label="分类名"><p id="caterror">最多 12 个字。可在编辑记录时使用。</p>'+B('createcat','Check','保存分类','primary full',ctx))
 $('#catname').focus()
}
function showError(title,s,allowImport=true){sheet(title,'<p>'+esc(s)+'</p>'+(allowImport?B('import','FileAudio','导入音频','primary full'):B('close','','知道了','primary full')))}
function confirmSheet(title,text,a,label,id){
 sheet(title,'<p>'+esc(text)+'</p><div class="pair">'+B('close','','取消','secondary')+B(a,'',label,'danger',id)+'</div>')
}
function paintRec(){
 root.innerHTML='<header class="flex"><span class="brand"><img width="36" height="36" src="brand.svg" alt="">听记</span>'+B('cancelrec','','放弃','link')+'</header><div class="rec"><div class="recstate"><i></i><span id="stage">正在录音</span></div><div class="timer">00:00</div>'+meter(39)+'<p id="tip">请勿锁屏或离开此页面</p><div class="pair">'+B('pause','Pause','暂停','secondary')+B('done','Square','完成录音','primary')+'</div></div>'
}
function seconds(r){return (r.elapsed+(r.stamp?Date.now()-r.stamp:0))/1000}
async function start(){
 if(creating||recording)return
 creating=true
 const btn=$('[data-a=record]');btn.innerHTML=spin+'申请麦克风…'
 const r={id:uid(),created:Date.now(),elapsed:0,stamp:0,bars:[],writes:Promise.resolve()}
 try{
  r.api=await startCapture({
   onLevel:level=>{if(!r.stamp)return;r.bars.shift();r.bars.push(level);for(let i=0;i<r.bars.length;i++)if(r.nodes[i])r.nodes[i].style.height=(5+Math.round(Math.min(r.bars[i]*1.05,1)*88))+'px'},
   onInterrupt:reason=>{r.reason=reason;if(recording===r&&!r.ending)finish(false)},
   onChunk:(blob,i,mime)=>{if(!db||!blob.size)return;r.writes=r.writes.then(async()=>write('chunks',r.id+':'+i,{blob:await pack(blob),i,mime,id:r.id,created:r.created})).catch(()=>{if($('#tip'))$('#tip').textContent='临时保存失败，请尽快结束并导出'})}
  })
  recording=r;r.stamp=Date.now();screen='rec';paintRec();r.nodes=$$('.wave i');r.bars=r.nodes.map(()=>0)
  r.tick=setInterval(()=>{if($('.timer'))$('.timer').textContent=fmt(seconds(r))},260)
  if(r.reason)finish(false)
 }catch(err){
  btn.innerHTML=I('Mic')+'开始录音'
  showError('无法使用麦克风',location.protocol==='file:'?'文件预览可能限制麦克风，请用手机浏览器打开分享链接。也可以在系统录音后导入。':'请用 Safari 或 Chrome 打开，允许网站使用麦克风，再试一次。也可以用手机自带录音机录好后导入。')
 }finally{creating=false}
}
async function pause(){
 const r=recording;if(!r||r.ending)return
 const pause=!!r.stamp
 if(pause){await r.api.pause();r.elapsed+=Date.now()-r.stamp;r.stamp=0}
 else{await r.api.resume();r.stamp=Date.now()}
 const button=$('[data-a=pause]')
 button.title=pause?'继续':'暂停';button.setAttribute('aria-label',button.title)
 $('.rec').classList.toggle('paused',pause);$('#stage').textContent=pause?'已暂停':'正在录音'
 $('[data-a=pause]').innerHTML=I(pause?'Play':'Pause')+(pause?'继续':'暂停')
}
async function finish(discard=false){
 const r=recording;if(!r||r.ending)return
 r.ending=true;close();clearInterval(r.tick)
 const duration=seconds(r)
 try{
  if(discard){await r.api.discard();await r.writes;await clearParts(r.id);show('home');return}
  $('#stage').textContent='保存原声中'
  const blob=await r.api.stop()
  await r.writes
  if(!blob?.size)throw Error('没有收到声音，请重新录制。')
  await addAudio(blob,'',r.id,duration)
  if(!find(r.id)?.unsaved)await clearParts(r.id)
  if(r.reason)toast('录音已中断，已保留录到的部分')
 }catch(e){show('home');showError('录制已结束',e.message||'音频异常，请刷新页面检查临时录音。',false)}
 finally{recording=null}
}
async function addAudio(blob,name='',id=uid(),duration=0){
 if(!blob?.size)throw Error('这个音频是空的。')
 const d={id,created:Date.now(),title:name.replace(/\.[^./]+$/,'')||'新录音',duration,category:'其他',state:'busy',audio:true,mime:blob.type}
 await save(d,blob);filter=search='';show('detail',id);enqueue(id)
}
function enqueue(id){if(!jobs.includes(id)){jobs.push(id);if(jobs.length===1)work()}}
async function work(){
 while(jobs.length){
  const id=jobs[0],d=find(id)
  const progress=(fraction,stage)=>{
   running[id]={fraction,stage}
   if(screen==='detail'&&active===id&&$('#progress')){
    $('#progress').value=fraction;$('#process').textContent=stage.replace(/ · [0-9]+%$/,'')+' · '+Math.round(fraction*100)+'%'
   }
  }
  if(d)try{
   progress(0,'正在读取录音')
   const pcm=await decodePCM(await getAudio(id))
   d.duration=pcm.length/16000
   const text=(await transcribePCM(pcm,progress))?.trim()
   if(!text||!/[\u4e00-\u9fa5a-z0-9]/i.test(text))throw Error('没听清这段话。可以再试一次，或回听后补写。')
   const note=makeNote(text,cats)
   Object.assign(d,note,{state:'ok',raw:text,error:''})
  }catch(e){d.state='error';d.error=e.message||'转写暂时不可用，请换用最新浏览器重试。'}
  if(d&&find(id)){
   await save(d)
   if(screen==='detail'&&active===id)show('detail',id)
   else if(screen==='home')list()
  }
  delete running[id];jobs.shift()
 }
}
function nav(back,center,end){
 return '<header class="flex subnav">'+B(back,'ChevronLeft','返回','link')+'<b>'+esc(center)+'</b><div class="group">'+end+'</div></header>'
}
async function detail(d){
 if(!d){show('home');return}
 const v=view,p=d.state==='busy',err=d.state==='error',st=running[d.id]||{stage:'等待转写',fraction:0}
 root.innerHTML=nav('back','记录详情',(!p?B('edit','Pencil','编辑','link','','编辑记录'):'')+B('more','Ellipsis','','mini','','更多操作'))+
 '<article>'+(d.unsaved?'<div class="warn">本机空间不足或存储受限，退出前请导出。</div>':'')+
 '<div class="time">'+day(d.created,true)+'</div><h1>'+esc(d.title)+'</h1>'+
 (!p?'<button data-a="move" class="movetag" aria-label="更改分类">'+tag(d.category)+I('ChevronDown')+'</button>':'')+
 (d.audio?'<audio preload="metadata" controls playsinline></audio><div class="listen'+(d.duration&&d.duration<=5?' brief':'')+'">'+B('rewind','RotateCcw','退 5 秒','link')+B('speed','Timer','1× 倍速','link')+B('forward','RotateCw','进 5 秒','link')+'</div>':'')+
 (p?'<div class="progress"><div class="group">'+spin+'<b id="process">'+esc(st.stage)+'</b></div><progress max="1" id="progress" value="'+st.fraction+'"></progress><p>'+(d.unsaved?'请勿关闭网页。':'已保存录音。')+''+(window.asrAsset?'正在使用内置语音包。':'语音包首次使用时下载，已验证的分块可复用。')+'请勿锁屏或离开。</p></div>':
 err?'<div class="problem"><h3>转写未完成</h3><p>'+(d.unsaved?'请先导出原声。':'录音已保存在本机。')+''+esc(d.error)+'</p><div class="pair">'+B('edit','Pencil','手动补写','secondary')+B('retry','RotateCw','重新转写','primary')+'</div>'+B('import','FileAudio','导入其他音频','link full')+'</div>':
 (d.summary&&d.summary.length<d.body.length*.86&&d.body.length>64?'<div class="summary"><h3>'+I('Bookmark')+'原文摘录</h3><div class="prose">'+esc(d.summary)+'</div></div>':'')+
 '<div class="flex titleline"><h2>正文</h2>'+B('copy','Files','复制','link')+'</div><div id="body" class="prose">'+esc(d.body)+'</div>'+
 (d.raw?'<p class="proof">自动转写，专有名词和外语请对照原声校正。</p><details><summary>查看转写原文</summary><div class="prose">'+esc(d.raw)+'</div></details>':''))+'</article>'
 if(d.audio){
  const blob=await getAudio(d.id)
  if(v!==view)return
  if(blob){
   const player=$('audio')
   player.onerror=()=>{if(v===view)$('.listen')?.remove()}
   player.onloadedmetadata=()=>{if(v===view&&player.duration<=5)$('.listen')?.classList.add('brief')}
   openUrl=URL.createObjectURL(blob);player.src=openUrl
  }
  else {$('.listen')?.remove();$('audio').replaceWith('没有可播放的原声')}
 }
}
function edit(d){
 editor=d?{...d}:{id:uid(),title:'',body:'',created:Date.now(),category:'',state:'ok'}
 root.innerHTML=nav('cancelEdit',d?'编辑记录':'写笔记',B('save','','保存','primary small'))+
 '<article class="form">'+(d?.audio?'<audio id="editplayer" controls playsinline></audio>':'')+'<input id="title" aria-label="标题" maxlength="90" placeholder="标题（可留空）" value="'+esc(editor.title)+'">'+B('categorySheet','Folder',editor.category||'自动分类','link')+
 '<textarea id="bodyinput" aria-label="正文" placeholder="写下内容，保存时自动整理分类…">'+esc(editor.body)+'</textarea></article>'
 if(d?.audio){const v=view;Promise.resolve(getAudio(d.id)).then(blob=>{if(v===view&&blob&&$('#editplayer')){openUrl=URL.createObjectURL(blob);$('#editplayer').src=openUrl}})}
 if(!d)$('#bodyinput').focus()
}
async function saveEdit(){
 const body=$('#bodyinput').value.trim()
 if(!body){$('#bodyinput').focus();return toast('请先写一点内容')}
 const auto=makeNote(body,cats),d={...editor,body,title:$('#title').value.trim()||auto.title,summary:auto.summary,category:editor.category||auto.category,tags:auto.tags,state:'ok',error:''}
 await save(d)
 editor=null;filter=search='';show('detail',d.id);if(!d.unsaved)toast('已保存到本机')
}
function more(d){
 sheet('更多操作','<div class="optlist">'+(d.body?B('download','FileText','导出文字','option'):'')+(d.audio?B('audio','Download','导出录音','option'):'')+(d.state!=='busy'?B('remove','Trash2','删除记录','option red'):'')+'</div>')
}
function download(blob,name){
 const u=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=u;a.download=name.replace(/[\\/:*?"<>|]/g,'_');a.target='_blank';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)
}
async function run(a,id,b){
 const d=find(active)
 switch(a){
 case 'record':return start()
 case 'pause':return pause()
 case 'done':return finish()
 case 'cancelrec':confirmSheet('放弃这段录音？','放弃后无法找回这段录音。','discard','放弃录音');break
 case 'discard':return finish(true)
 case 'import':close();file.value='';file.click();break
 case 'new':show('edit');break
 case 'about':about();break
 case 'close':close();break
 case 'search':if($('#q')){$('#q').focus()}else searchBox();break
 case 'allsearch':filter='';home();break
 case 'quitsearch':search='';home();break
 case 'reset':search=filter='';home();break
 case 'filter':categorySheet();break
 case 'choose':filter=id;close();home();break
 case 'move':editor={...d};categorySheet(true);break
 case 'categorySheet':categorySheet(true);break
 case 'category':
  close()
  if(screen==='detail'){d.category=id;await save(d);show('detail',active);if(!d.unsaved)toast('已移至「'+id+'」');if(filter&&filter!==id)filter=''}
  else {editor.category=id;$('[data-a=categorySheet]').innerHTML=I('Folder')+esc(id)}
  break
 case 'addcat':addcat(id);break
 case 'createcat':{
  const c=$('#catname').value.trim()
  if(!c||cats.includes(c)){return $('#caterror').textContent=c?'已存在同名分类':'请填写分类名'}
  const updated=[...cats,c]
  if(db)await write('prefs','cats',updated)
  cats=updated
  if(id==='edit')return run('category',c,b)
  categorySheet(false);break}
 case 'open':show('detail',id);break
 case 'back':show('home');break
 case 'retry':d.state='busy';await save(d);show('detail',d.id);enqueue(d.id);break
 case 'rewind':case 'forward':{
  const a=$('audio');if(a)a.currentTime=Math.max(0,Math.min(a.duration||Infinity,a.currentTime+(b.dataset.a==='rewind'?-5:5)));break}
 case 'speed':{const a=$('audio');if(!a)break
 const rates=[1,1.25,1.5,2,.75];a.playbackRate=rates[(rates.indexOf(a.playbackRate)+1)%rates.length]
 const text=a.playbackRate+'× 倍速';b.title=text;b.setAttribute('aria-label',text);$('span',b).textContent=text;break}
 case 'edit':show('edit',active);break
 case 'cancelEdit':{
  if($('#bodyinput').value!==(d?.body||'')||$('#title').value!==(d?.title||'')||editor.category!==(d?.category||''))return confirmSheet('放弃未保存的更改？','已保存的内容会保留。','abandon','放弃更改')
  return run('abandon','','')}
 case 'abandon':editor=null;show(d?'detail':'home',d?.id||'');break
 case 'save':return saveEdit()
 case 'more':more(d);break
 case 'copy':try{await navigator.clipboard.writeText(d.body);toast('已复制正文')}catch{sheet('长按复制','<textarea readonly>'+esc(d.body)+'</textarea>');$('textarea',modal).select()}break
 case 'download':close();download(new Blob([d.title+'\n'+d.category+' · '+day(d.created,true)+'\n\n'+d.body],{type:'text/plain;charset=utf-8'}),d.title+'.txt');break
 case 'audio':{
  const blob=await getAudio(d.id);if(!blob)throw Error('没有可导出的音频')
  const ext=blob.name?.match(/\.\w{2,5}$/)?.[0]||(/mp4|aac/.test(blob.type)?'.m4a':/ogg/.test(blob.type)?'.ogg':/wav/.test(blob.type)?'.wav':'.webm')
  close();download(blob,d.title+ext);break}
 case 'remove':confirmSheet('删除这条记录？','正文和原声都会从本机删除，无法撤销。','delete','确认删除',d.id);break
 case 'delete':
  if(db)await tx(['notes','audio','chunks'],'readwrite',t=>{t('notes').delete(id);t('audio').delete(id);t('chunks').delete(IDBKeyRange.bound(id+':',id+':\uffff'))})
  delete temp[id];records=records.filter(n=>n.id!==id);show('home');toast('记录已删除');break
 }
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-a]');if(!b||b.dataset.wait)return
 if(creating&&b.dataset.a!=='close')return
 b.dataset.wait='1'
 try{await run(b.dataset.a,b.dataset.id||'',b)}catch(err){showError('操作未完成',err.message||'请再试一次',false)}finally{delete b.dataset.wait}
})
file.onchange=async()=>{const f=file.files[0];if(f)try{await addAudio(f,f.name)}catch(err){showError('导入失败',err.message)}}
window.addEventListener('beforeunload',e=>{if(recording||editor&&screen==='edit'||records.some(d=>d.unsaved)){e.preventDefault();e.returnValue=''}})
init()
