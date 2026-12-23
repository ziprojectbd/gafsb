import React,{useState,useEffect,useCallback} from 'react';
import { Network, Plus, Edit2, Trash2, Power, RefreshCw } from 'lucide-react';
import { adminApi } from '../api.js';
import { Card, Badge, Modal, ConfirmModal, Avatar, SearchInput, fmtMoney, fmtDate, Skeleton, EmptyState } from '../ui.jsx';
import { showAlert } from '../../alert.jsx';

export default function NetworksPage({user,token,navigate,path}){
  const [networks,setNetworks]=useState([]);
  const [loading,setLoading]=useState(true);
  const [addOpen,setAddOpen]=useState(false);
  const [addName,setAddName]=useState('');
  const [addSymbol,setAddSymbol]=useState('');
  const [addChain,setAddChain]=useState('');
  const [addEnabled,setAddEnabled]=useState(true);
  const [editOpen,setEditOpen]=useState(false);
  const [editId,setEditId]=useState(null);
  const [editName,setEditName]=useState('');
  const [editSymbol,setEditSymbol]=useState('');
  const [editChain,setEditChain]=useState('');
  const [editEnabled,setEditEnabled]=useState(false);
  const [delOpen,setDelOpen]=useState(false);
  const [delId,setDelId]=useState(null);
  const [delName,setDelName]=useState(null);

  const load=useCallback(()=>{
    setLoading(true);
    adminApi('/admin/networks',{token}).then(r=>{setNetworks(r.networks||[]);setLoading(false);}).catch(e=>{setLoading(false);showAlert({title:'Error',message:e.message||'Failed to load networks',type:'error'});});
  },[token]);
  useEffect(()=>{load();},[load]);

  const submitAdd=async()=>{
    const name=addName.trim();
    if(name.length<2){showAlert({title:'Invalid Name',message:'Network name must be at least 2 characters',type:'error'});return;}
    try{
      await adminApi('/admin/networks',{method:'POST',body:{name,symbol:addSymbol.trim(),chain:addChain.trim(),enabled:addEnabled},token});
      showAlert({title:'Network Added',message:'The network has been added successfully.',type:'success',autoClose:true});setAddOpen(false);setAddName('');setAddSymbol('');setAddChain('');setAddEnabled(true);load();
    }catch(e){showAlert({title:'Error',message:e.message||'Add network failed',type:'error'});}
  };
  const submitEdit=async()=>{
    const name=editName.trim();
    if(name.length<2){showAlert({title:'Invalid Name',message:'Network name must be at least 2 characters',type:'error'});return;}
    try{
      await adminApi('/admin/networks/'+editId,{method:'PUT',body:{name,symbol:editSymbol.trim(),chain:editChain.trim(),enabled:editEnabled},token});
      showAlert({title:'Network Updated',message:'The network has been updated successfully.',type:'success',autoClose:true});setEditOpen(false);load();
    }catch(e){showAlert({title:'Error',message:e.message||'Update failed',type:'error'});}
  };
  const toggle=async(n)=>{
    try{
      await adminApi('/admin/networks/'+n.id+'/toggle',{method:'PATCH',token});
      showAlert({title:'Network '+ (n.enabled?'Disabled':'Enabled'),message:'The network has been '+ (n.enabled?'disabled':'enabled') +'.',type:'success',autoClose:true});load();
    }catch(e){showAlert({title:'Error',message:e.message||'Toggle failed',type:'error'});}
  };
  const delConfirm=async()=>{
    try{
      await adminApi('/admin/networks/'+delId,{method:'DELETE',token});
      showAlert({title:'Network Deleted',message:'The network has been deleted successfully.',type:'success',autoClose:true});setDelOpen(false);setDelId(null);setDelName(null);load();
    }catch(e){showAlert({title:'Error',message:e.message||'Delete failed',type:'error'});}
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-page-title">Networks</h1>
          <p className="adm-page-sub">Configure and manage supported blockchain networks.</p>
        </div>
        <div className="adm-actions">
          <button className="adm-btn" onClick={()=>{setAddOpen(true);}}>+ Add Network</button>
          <button className="adm-btn ghost" onClick={load} title="Refresh"><RefreshCw size={16}/></button>
        </div>
      </div>
      <Card>
        <div style={{fontWeight:700,fontSize:15,color:'#111827',marginBottom:12}}>Supported Networks</div>
        {loading?<div style={{padding:24}}><Skeleton/><Skeleton style={{width:120}}/></div>:networks.length?(
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th style={{width:160}}>Network</th><th style={{width:90}}>Symbol</th><th>Chain</th><th style={{width:110}}>Status</th><th style={{width:150}}>Created</th><th style={{width:200,textAlign:'right'}}>Actions</th></tr></thead>
              <tbody>
                {networks.map(n=>(
                  <tr key={n.id}>
                    <td>
                      <div style={{display:'flex',alignItems:'center',gap:9}}>
                        <div style={{width:28,height:28,borderRadius:7,background:'#eff6ff',color:'#2563eb',display:'grid',placeItems:'center',fontWeight:700,fontSize:13}}>{n.name[0]||'N'}</div>
                        <div><div style={{fontWeight:600,color:'#111827',fontSize:13.5}}>{n.name}</div><div style={{fontSize:12,color:'#6b7280'}}>{n.chain||'—'}</div></div>
                      </div>
                    </td>
                    <td><span className="adm-mono">{n.symbol||'—'}</span></td>
                    <td>{n.chain||'—'}</td>
                    <td><Badge kind={n.enabled?'ok':'muted'}>{n.enabled?'Enabled':'Disabled'}</Badge></td>
                    <td style={{fontSize:12,color:'#6b7280'}}>{fmtDate(n.createdAt)}</td>
                    <td style={{textAlign:'right'}}>
                      <div style={{display:'flex',gap:5,justifyContent:'flex-end',flexWrap:'wrap'}}>
                        <button className="adm-icon-btn" onClick={()=>{setEditId(n.id);setEditName(n.name);setEditSymbol(n.symbol||'');setEditChain(n.chain||'');setEditEnabled(n.enabled!==false);setEditOpen(true);}} title="Edit"><Edit2 size={16}/></button>
                        <button className={"adm-icon-btn "+(n.enabled?'':'danger')} onClick={()=>toggle(n)} title={n.enabled?'Disable network':'Enable network'}><Power size={16}/></button>
                        <button className="adm-icon-btn danger" onClick={()=>{setDelId(n.id);setDelName(n.name);setDelOpen(true);}} title="Delete network"><Trash2 size={16}/></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ):<EmptyState text="No networks configured yet." action={<button className="adm-btn" onClick={()=>setAddOpen(true)}>Add your first network</button>}/>}
      </Card>

      <Modal show={addOpen} onClose={()=>setAddOpen(false)} title="Add Network" subtitle="A new supported network for mPLAY wallet transfers.">
        <div className="adm-field"><label className="adm-label">Network name</label><input className="adm-input" value={addName} onChange={e=>setAddName(e.target.value)} placeholder="e.g. Ethereum"/></div>
        <div className="adm-field"><label className="adm-label">Symbol</label><input className="adm-input" value={addSymbol} onChange={e=>setAddSymbol(e.target.value)} placeholder="e.g. ETH"/></div>
        <div className="adm-field"><label className="adm-label">Chain</label><input className="adm-input" value={addChain} onChange={e=>setAddChain(e.target.value)} placeholder="e.g. EVM"/></div>
        <div className="adm-field" style={{display:'flex',alignItems:'center',gap:10,marginBottom:0}}><input type="checkbox" defaultChecked={addEnabled} onChange={e=>setAddEnabled(e.target.checked)}/><label className="adm-label" style={{margin:0,fontSize:13}}>Enabled by default</label></div>
        <div className="adm-modal-foot" style={{justifyContent:'space-between'}}>
          <button className="adm-btn ghost" onClick={()=>setAddOpen(false)}>Cancel</button>
          <button className="adm-btn" onClick={submitAdd}>Add Network</button>
        </div>
      </Modal>

      <Modal show={editOpen} onClose={()=>setEditOpen(false)} title="Edit Network" subtitle={editId&&editName}>
        <div className="adm-field"><label className="adm-label">Network name</label><input className="adm-input" value={editName} onChange={e=>setEditName(e.target.value)} placeholder="e.g. Ethereum"/></div>
        <div className="adm-field"><label className="adm-label">Symbol</label><input className="adm-input" value={editSymbol} onChange={e=>setEditSymbol(e.target.value)} placeholder="e.g. ETH"/></div>
        <div className="adm-field"><label className="adm-label">Chain</label><input className="adm-input" value={editChain} onChange={e=>setEditChain(e.target.value)} placeholder="e.g. EVM"/></div>
        <div className="adm-field" style={{display:'flex',alignItems:'center',gap:10,marginBottom:0}}><input type="checkbox" defaultChecked={editEnabled} onChange={e=>setEditEnabled(e.target.checked)}/><label className="adm-label" style={{margin:0,fontSize:13}}>Enabled</label></div>
        <div className="adm-modal-foot" style={{justifyContent:'space-between'}}>
          <button className="adm-btn ghost" onClick={()=>setEditOpen(false)}>Cancel</button>
          <button className="adm-btn" onClick={submitEdit}>Save changes</button>
        </div>
      </Modal>

        <ConfirmModal show={delOpen} onConfirm={delConfirm} onCancel={()=>setDelOpen(false)} title="Delete Network" message={"Delete "+(delName||'this network')+"? This cannot be undone."} danger confirmLabel="Delete Network" cancelLabel="Cancel"/>
    </div>
  );
}
