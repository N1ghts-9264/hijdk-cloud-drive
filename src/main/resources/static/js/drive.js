'use strict'
const $ = s => document.querySelector(s)
let timer
function notify(text) {
  const toast = $('#notice')
  toast.textContent = text
  toast.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => toast.hidden = true, 3800)
}
async function api(path,method='GET',body) {
  const headers = {}
  if (body && !(body instanceof FormData || body instanceof URLSearchParams)) {
    headers['Content-Type']='application/json'
    body=JSON.stringify(body)
  }
  const response = await fetch('/api/'+path,{method,headers,body,cache:'no-store'})
  if (response.status===401) { location.replace('/login');throw Error('请重新登录') }
  if (!response.ok) throw Error(({400:'文件名无效或文件为空',404:'文件已不存在，请刷新',413:'文件超过 32 MB',507:'空间不足，请清理回收站'})[response.status] || '操作失败，请稍后再试')
  const text = await response.text()
  const result = text && JSON.parse(text)
  if (result?.code && result.code!==200) throw Error(result.msg)
  return result?.data ?? result
}
function bind(id,fn){
  const form = $('#'+id)
  if (!form) return
  form.onsubmit = async e => {
    e.preventDefault()
    const button=form.querySelector('.primary')
    button.disabled=true
    try { await fn(new FormData(form)) }
    catch(error){notify(error.message);$('#refresh')?.click()}
    finally {button.disabled=false}
  }
}
if ($('#refresh')) $('#refresh').onclick=()=>{
  $('#refresh img').src='/api/user/captcha?t='+Date.now()
  $('input[name=captcha]').value=''
}
for (const name of ['register','login','password','nickname']) bind(name,async data=>{
  const edit=['password','nickname'].includes(name)
  await api('user/'+name,'POST',edit?new URLSearchParams(data):Object.fromEntries(data))
  if (name==='nickname') return notify('昵称已更新')
  location.replace(name==='login'?'/':'/login?from='+name)
})
if ($('#login') && location.search) notify(location.search==='?from=register'?'注册成功，请登录':'请重新登录')
if ($('#nickname')) api('user/info').then(user=>$('[name=nickname]').value=user.nickname).catch(e=>notify(e.message))

let files=[],view='all',busy=false
const labels={all:'全部文件',star:'我的收藏',trash:'回收站'}
const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':n<1073741824?(n/1048576).toFixed(1)+' MB':(n/1073741824).toFixed(1)+' GB'
function node(tag,cls='',text=''){
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}
function icon(name){
  const img=node('img',name)
  img.src='/images/'+name+'.svg'
  img.alt=''
  return img
}
function fileType(name){
  return ({png:'Image',jpg:'Image',jpeg:'Image',webp:'Image',mp4:'Film',zip:'Archive',rar:'Archive',xlsx:'FileSpreadsheet',csv:'FileSpreadsheet'})[name.split('.').pop().toLowerCase()]||'FileText'
}
function row(f){
  const el=node('div','row'),file=node('div','file'),ops=node('div','ops')
  file.title=f.name
  file.append(icon(fileType(f.name)),node('span','',f.name))
  function action(label,glyph,key){
    const button=node(key==='download'?'a':'button')
    button.setAttribute('aria-label',label)
    button.title=label
    button.append(icon(glyph))
    if(key==='download') button.href='/api/files/'+f.id
    else button.onclick=()=>act(f,key)
    if(key==='star') button.classList.toggle('starred',f.starred)
    ops.append(button)
  }
  if(f.trashed){
    action('恢复','RotateCcw','restore')
    action('永久删除','Trash2','purge')
  }else{
    action(f.starred?'取消收藏':'收藏','Star','star')
    action('下载','Download','download')
    action('重命名','Pencil','rename')
    action('移到回收站','Trash2','trash')
  }
  el.append(file,node('span','',f.created.slice(0,16).replace('T',' ')),node('span','',size(f.size)),ops)
  return el
}
function render(){
  const term=$('#search').value.toLowerCase().trim()
  const subset=files.filter(f=>(view==='trash'?f.trashed:!f.trashed&&(view!=='star'||f.starred))&&f.name.toLowerCase().includes(term))
  if($('#order').value==='size') subset.sort((a,b)=>b.size-a.size)
  if($('#order').value==='name') subset.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
  $('#title').textContent=labels[view]
  $('#count').textContent=subset.length+' 个文件'
  $('#list').replaceChildren(...subset.map(row))
  $('#empty').hidden=!!subset.length
  $('#empty h2').textContent=term?'没有匹配的文件':({all:'上传第一个文件',star:'还没有收藏',trash:'回收站是空的'})[view]
  $('#empty p').textContent=term?'换个关键词试试':({all:'选择文件或将文件拖到这里',star:'点击文件旁的星标，方便下次查找',trash:'删除的文件可以在这里恢复'})[view]
  $('#upload').hidden=view==='trash'
  $('#hint').textContent=view==='trash'?'回收站内的文件仍占用空间。永久删除后无法恢复。':'拖放文件到这里上传，单个文件最大 32 MB。'
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view))
}
async function refresh(){
  const data=await api('files')
  files=data.files
  $('#meter').max=data.total
  $('#meter').value=data.used
  $('#capacity').textContent=size(data.used)+' / '+size(data.total)
  render()
}
async function act(f,action){
  const dialog=$('dialog'), input=$('[name=filename]')
  const rename=action==='rename'
  if(rename || action==='purge'){
    $('#edit h2').textContent=rename?'重命名':'永久删除此文件？'
    $('#edit p').textContent=rename?'请输入新文件名':f.name+' 将无法恢复。'
    input.disabled=input.hidden=!rename
    input.value=f.name
    dialog.showModal()
    if(rename)input.select()
    const confirmed=await new Promise(resolve=>{
      $('#edit').onsubmit=e=>{ e.preventDefault();dialog.close('ok') }
      $('#cancel').onclick=()=>dialog.close('cancel')
      dialog.returnValue=''
      dialog.onclose=()=>resolve(dialog.returnValue==='ok')
    })
    if(!confirmed)return
  }
  try{
    if(action==='purge') await api('files/'+f.id,'DELETE')
    else await api('files/'+f.id,'PATCH',{action,name:input.value})
    await refresh()
    notify(({trash:'已移到回收站',restore:'文件已恢复',purge:'文件已永久删除',star:f.starred?'已取消收藏':'已收藏',rename:'已重命名'})[action])
  }catch(e){notify(e.message)}
}
async function upload(batch){
  if(!batch.length||busy)return
  busy=true
  let count=0
  try{
    for(const f of batch){
      if(!f.size||f.size>33554432)throw Error(f.name+' 为空或超过 32 MB')
      const form=new FormData()
      form.append('file',f)
      notify('上传中 '+(count+1)+' / '+batch.length)
      await api('files','POST',form)
      count++
    }
    notify('已上传 '+count+' 个文件')
  }catch(e){notify('已完成 '+count+' 个，'+e.message)}
  finally{
    busy=false
    $('#picker').value=''
    view='all'
    $('#search').value=''
    await refresh()
  }
}
async function start(){
  const user=await api('user/info')
  $('#nick').textContent=user.nickname
  $('#avatar').textContent=Array.from(user.nickname)[0]
  $('#logout').onclick=async()=>{await api('user/logout','POST');location.replace('/login')}
  document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{view=b.dataset.view;$('#search').value='';render()})
  $('#search').oninput=render
  $('#order').onchange=render
  $('#upload').onclick=()=>$('#picker').click()
  $('#picker').onchange=e=>upload([...e.target.files])
  document.ondragover=e=>{e.preventDefault();$('#drop').classList.add('drag')}
  document.ondragleave=()=>$('#drop').classList.remove('drag')
  document.ondrop=e=>{e.preventDefault();$('#drop').classList.remove('drag');upload([...e.dataTransfer.files])}
  await refresh()
}
if($('#list')) start().catch(e=>notify(e.message))
