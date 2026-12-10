document.getElementById('bkOut').onclick=()=>{
  const b=new Blob([window.__mtExport()],{type:'application/json'});
  const a=document.createElement('a');
  const d=new Date();
  a.href=URL.createObjectURL(b);
  a.download='Marcus Today backup '+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
};

document.getElementById('bkIn').onchange=async e=>{
  const f=e.target.files[0];
  if(!f)return;
  try{
    window.__mtImport(await f.text());
    document.getElementById('status').textContent='Backup restored.';
  }catch(err){
    document.getElementById('status').textContent='That file isn’t a Marcus Today backup.';
  }
  e.target.value='';
};
