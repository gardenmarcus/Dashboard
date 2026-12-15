const initBackup = () => {
  const bkOut = document.getElementById('bkOut');
  const bkIn = document.getElementById('bkIn');
  
  if (!bkOut || !bkIn) {
    console.error('Backup elements not found');
    return;
  }

  bkOut.onclick=async()=>{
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
      console.error('Export error:', err);
      document.getElementById('status').textContent='Could not export backup right now.';
    }
  };

  bkIn.onchange=async e=>{
    const f=e.target.files[0];
    if(!f)return;
    try{
      if(!window.__mtImport){
        throw new Error('Import not ready');
      }
      console.log('Importing backup file:', f.name);
      const txt = await f.text();
      console.log('File content length:', txt.length);
      await Promise.resolve(window.__mtImport(txt));
      document.getElementById('status').textContent='Backup restored.';
    }catch(err){
      console.error('Import error:', err);
      document.getElementById('status').textContent='That file isn\'t a Marcus Today backup.';
    }
    e.target.value='';
  };
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBackup);
} else {
  initBackup();
}
