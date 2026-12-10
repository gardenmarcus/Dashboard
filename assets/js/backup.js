document.getElementById('bkOut').onclick=async()=>{
  try{
    const txt=await Promise.resolve(window.__mtExport());
    const b=new Blob([txt],{type:'application/json'});
    const a=document.createElement('a');
    const d=new Date();
    a.href=URL.createObjectURL(b);
    a.download='Marcus Today backup '+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }catch(err){
    document.getElementById('status').textContent='Could not export backup right now.';
  }
};

document.getElementById('bkIn').onchange=async e=>{
  const f=e.target.files[0];
  if(!f)return;
  try{
    await Promise.resolve(window.__mtImport(await f.text()));
    document.getElementById('status').textContent='Backup restored.';
  }catch(err){
    document.getElementById('status').textContent='That file isn’t a Marcus Today backup.';
  }
  e.target.value='';
};
