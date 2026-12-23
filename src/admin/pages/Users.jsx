import React,{useState,useEffect,useCallback,useMemo} from 'react';
import { UserPlus, Users, Trash2, Eye, Power, History, Plus, Minus, Percent, Search, RefreshCw } from 'lucide-react';
import { adminApi } from '../api.js';
import { Card, Badge, Modal, ConfirmModal, Avatar, SearchInput, fmtMoney, fmtDate, Skeleton, EmptyState } from '../ui.jsx';
import { showAlert } from '../../alert.jsx';

const KINDS=[
  {kind:'add',label:'Add Balance',color:'green'},
  {kind:'deduct',label:'Deduct Balance',color:'red'},
  {kind:'fee_add',label:'Add Fee',color:'green'},
  {kind:'fee_deduct',label:'Reduce Fee',color:'red'}
];

export default function UsersPage({user,token,navigate,path}){
  const [users,setUsers]=useState([]);
  const [loading,setLoading]=useState(true);
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [sort,setSort]=useState('newest');
  const [sel,setSel]=useState(null);
  const [adjOpen,setAdjOpen]=useState(false);
  const [adjKind,setAdjKind]=useState('add');
  const [adjAmount,setAdjAmount]=useState('');
  const [adjNote,setAdjNote]=useState('');
  const [histOpen,setHistOpen]=useState(false);
  const [histUser,setHistUser]=useState(null);
  const [histTx,setHistTx]=useState([]);
  const [histLoading,setHistLoading]=useState(false);
  const [delOpen,setDelOpen]=useState(false);
  const [delUser,setDelUser]=useState(null);
  const [statOpen,setStatOpen]=useState(false);
  const [statUser,setStatUser]=useState(null);

  const load=useCallback(()=>{
    setLoading(true);
    adminApi('/admin/users',{token}).then(r=>{setUsers(r.users||[]);setLoading(false);}).catch(e=>{setLoading(false);showAlert({title:'Error',message:e.message||'Failed to load users',type:'error'});});
  },[token]);
  useEffect(()=>{load();},[load]);

  const filtered=useMemo(()=>{
    let arr=[...users];
    const qq=q.toLowerCase();
    if(qq)arr=arr.filter(u=>(u.name||'').toLowerCase().includes(qq)||(u.email||'').toLowerCase().includes(qq)||(u.walletId||'').toLowerCase().includes(qq));
    if(status==='active')arr=arr.filter(u=>u.active!==false);
    if(status==='disabled')arr=arr.filter(u=>u.active===false);
    arr.sort((a,b)=>{
      if(sort==='name')return (a.name||'').localeCompare(b.name||'');
      if(sort==='balhi')return Number(b.balance||0)-Number(a.balance||0);
      if(sort==='ballo')return Number(a.balance||0)-Number(b.balance||0);
      if(sort==='oldest')return new Date(a.createdAt||0)-new Date(b.createdAt||0);
      return new Date(b.createdAt||0)-new Date(a.createdAt||0);
    });
    return arr;
  },[users,q,status,sort]);

  const openAdj=(u,kind)=>{setSel(u);setAdjKind(kind);setAdjAmount('');setAdjNote('');setAdjOpen(true);};
  const submitAdj=async()=>{
    const amt=Number(adjAmount);
    if(!amt||amt<=0)return;
    try{
      await adminApi('/admin/adjust',{method:'POST',body:{walletId:sel.walletId,amount:adjAmount,kind:adjKind,note:adjNote},token});
      const updated=await adminApi('/admin/users/'+sel.walletId,{token});
      setUsers(arr=>arr.map(u=>u.walletId===sel.walletId?{...u,balance:updated.user.balance,fee:updated.user.fee}:u));
      setAdjOpen(false);setSel(null);
      showAlert({title:'Adjustment Applied',message:'The balance has been updated successfully.',type:'success',autoClose:true});
    }catch(e){showAlert({title:'Error',message:e.message||'Adjustment failed',type:'error'});}
  };
  const toggleStatus=async(u)=>{
    if(!u.active){try{await adminApi('/api/admin/users/'+u.walletId+'/status',{method:'PATCH',body:{active:true},token});showAlert({title:'Account Activated',message:'The account has been activated.',type:'success',autoClose:true});setUsers(arr=>arr.map(x=>x.walletId===u.walletId?{...x,active:true}:x));}catch(e){showAlert({title:'Error',message:e.message||'Activation failed',type:'error'});}return;}
    setStatUser(u);setStatOpen(true);
  };
  const confirmStat=async()=>{
    try{
      await adminApi('/api/admin/users/'+statUser.walletId+'/status',{method:'PATCH',body:{active:false},token});
      showAlert({title:'Account Deactivated',message:'The account has been deactivated.',type:'success',autoClose:true});setUsers(arr=>arr.map(u=>u.walletId===statUser.walletId?{...u,active:false}:u));setStatOpen(false);setStatUser(null);
    }catch(e){showAlert({title:'Error',message:e.message||'Deactivation failed',type:'error'});}
  };
  const delConfirm=async()=>{
    try{
      await adminApi('/api/admin/users/'+delUser.walletId,{method:'DELETE',token});
      showAlert({title:'User Deleted',message:'The user has been deleted successfully.',type:'success',autoClose:true});setUsers(arr=>arr.filter(u=>u.walletId!==delUser.walletId));setDelOpen(false);setDelUser(null);
    }catch(e){showAlert({title:'Error',message:e.message||'Delete failed',type:'error'});}
  };
  const openHist=async(u)=>{
    setHistUser(u);setHistTx([]);setHistLoading(true);setHistOpen(true);
    try{
      const r=await adminApi('/admin/transactions',{token,method:'GET'});
      const txs=(r.transactions||[]).filter(t=>t.userId===u._id||t.recipientUserId===u._id||t.senderUserId===u._id).sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0)).slice(0,50);
      setHistTx(txs);setHistLoading(false);
    }catch(e){setHistLoading(false);showAlert({title:'Error',message:e.message||'Failed to load history',type:'error'});}
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-page-title">Users</h1>
          <p className="adm-page-sub">Manage registered mPLAY wallet users and account balances.</p>
        </div>
        <div className="adm-actions">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, email or wallet ID"/>
          <select className="adm-select" value={status} onChange={e=>setStatus(e.target.value)} style={{maxWidth:150}}>
            <option value="all">All status</option><option value="active">Active</option><option value="disabled">Disabled</option>
          </select>
          <select className="adm-select" value={sort} onChange={e=>setSort(e.target.value)} style={{maxWidth:160}}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A→Z</option><option value="balhi">Balance high→low</option><option value="ballo">Balance low→high</option>
          </select>
          <button className="adm-btn ghost" onClick={load} title="Refresh"><RefreshCw size={16}/></button>
        </div>
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:16}}>
        <Card>
          <div style={{fontWeight:700,fontSize:15,color:'#111827',marginBottom:12}}>User List ({filtered.length} of {users.length})</div>
            {loading?<div style={{padding:24}}><Skeleton/><Skeleton style={{width:150,display:'inline-block'}}/></div>:filtered.length?(
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr>
                  <th style={{width:170}}>User</th><th>Wallet ID</th><th style={{textAlign:'right',width:110}}>Balance</th><th style={{textAlign:'right',width:90}}>Fee</th><th style={{width:90}}>Status</th><th style={{width:150}}>Registered</th><th style={{width:230,textAlign:'right'}}>Actions</th>
                </tr></thead>
                <tbody>
                  {filtered.map(u=>{
                    const bal=Number(u.balance||0);const fee=Number(u.fee||0);
                    return <tr key={u.walletId}>
                      <td>
                        <div className="adm-user-cell">
                          <Avatar src={u.avatar||undefined} name={u.name||u.email} size={30}/>
                          <div style={{minWidth:0}}>
                            <div style={{fontWeight:600,color:'#111827',fontSize:13.5}}>{u.name}</div>
                            <div style={{fontSize:12,color:'#6b7280'}}>{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="adm-mono">{u.walletId}</span></td>
                      <td style={{textAlign:'right'}}><span style={{fontWeight:600,color:bal<0?'#b91c1c':'#111827'}}>{fmtMoney(bal)}</span></td>
                      <td style={{textAlign:'right'}}>{fmtMoney(fee)}</td>
                      <td><Badge kind={u.active!==false?'ok':'err'}>{u.active!==false?'Active':'Disabled'}</Badge></td>
                      <td style={{fontSize:12,color:'#6b7280'}}>{fmtDate(u.createdAt)}</td>
                      <td style={{textAlign:'right'}}>
                        <div style={{display:'flex',gap:5,justifyContent:'flex-end',flexWrap:'wrap'}}>
                          <IconButton2 icon={<Eye size={16}/>} onClick={()=>{setSel(u);setAdjOpen(false);}} title="View profile"/>
                          <IconButton2 icon={<Plus size={16}/>} onClick={()=>openAdj(u,'add')} title="Add balance"/>
                          <IconButton2 icon={<Minus size={16}/>} onClick={()=>openAdj(u,'deduct')} title="Deduct balance"/>
                          <IconButton2 icon={<Percent size={16}/>} onClick={()=>openAdj(u,'fee_add')} title="Add fee"/>
                          <IconButton2 icon={<History size={16}/>} onClick={()=>openHist(u)} title="Transaction history"/>
                          <IconButton2 icon={<Power size={16}/>} danger onClick={()=>toggleStatus(u)} title={u.active!==false?'Disable account':'Enable account'}/>
                          <IconButton2 icon={<Trash2 size={16}/>} danger onClick={()=>{setDelUser(u);setDelOpen(true);}} title="Delete user"/>
                        </div>
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          ):<EmptyState text="No users match your filters." action={<button className="adm-btn secondary" onClick={()=>{setQ('');setStatus('all');setSort('newest');}}>Clear filters</button>}/>}
        </Card>
      </div>

      <Modal show={adjOpen} onClose={()=>setAdjOpen(false)} title="Adjust Account" subtitle={sel&&(sel.name+' · '+sel.walletId)}>
        <div className="adm-field">
          <label className="adm-label">Action</label>
          <select className="adm-input" value={adjKind} onChange={e=>setAdjKind(e.target.value)}>
            {KINDS.map(k=><option key={k.kind} value={k.kind}>{k.label}</option>)}
          </select>
        </div>
        <div className="adm-field">
          <label className="adm-label">Amount</label>
          <input className="adm-input" type="number" min="0" step="0.01" value={adjAmount} onChange={e=>setAdjAmount(e.target.value)} placeholder="0.00"/>
        </div>
        <div className="adm-field">
          <label className="adm-label">Note / reason (optional)</label>
          <input className="adm-input" value={adjNote} onChange={e=>setAdjNote(e.target.value)} placeholder="e.g. Promotional credit"/>
        </div>
        <div className="adm-modal-foot" style={{justifyContent:'space-between'}}>
          <button className="adm-btn ghost" onClick={()=>setAdjOpen(false)}>Cancel</button>
          <button className="adm-btn" onClick={submitAdj}>Apply</button>
        </div>
      </Modal>

      <Modal show={histOpen} onClose={()=>setHistOpen(false)} title={"Transaction History"+(histUser?" for "+histUser.name:"")} subtitle={histUser&&histUser.walletId}>
          {histLoading?<div style={{padding:20,textAlign:'center'}}><Skeleton style={{width:140,display:'inline-block'}}/></div>:histTx.length?(
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Reference</th><th style={{textAlign:'right'}}>Type</th><th style={{textAlign:'right'}}>Amount</th><th style={{textAlign:'right'}}>Fee</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {histTx.map(t=>(
                  <tr key={t.reference}>
                    <td><span className="adm-mono">{t.reference}</span></td>
                    <td style={{textAlign:'right',fontSize:12,color:'#6b7280'}}>{t.type.replace('_',' ')}</td>
                    <td style={{textAlign:'right',fontWeight:600}}>{fmtMoney(t.amount||0)} {t.token||'USD'}</td>
                    <td style={{textAlign:'right'}}>{fmtMoney(t.fee||0)}</td>
                    <td><Badge kind="ok">Completed</Badge></td>
                    <td style={{fontSize:12,color:'#6b7280'}}>{fmtDate(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ):<EmptyState text="No transactions for this user."/>}
        <div className="adm-modal-foot"><button className="adm-btn" onClick={()=>setHistOpen(false)}>Close</button></div>
      </Modal>

        <ConfirmModal show={delOpen} onConfirm={delConfirm} onCancel={()=>setDelOpen(false)} title="Delete User" message={"Permanently delete "+(delUser&&delUser.name)+" ("+(delUser&&delUser.email)+")? Their transaction records are retained for audit."} danger confirmLabel="Delete User" cancelLabel="Cancel"/>

        <ConfirmModal show={statOpen} onConfirm={confirmStat} onCancel={()=>setStatOpen(false)} title="Disable Account" message={"Disable "+(statUser&&statUser.name)+" ("+(statUser&&statUser.email)+")? They will be unable to sign in or make transfers until reactivated."} danger confirmLabel="Disable Account" cancelLabel="Cancel"/>
    </div>
  );
}

function IconButton2({icon,onClick,danger,title}){return <button className={"adm-icon-btn "+(danger?'danger':'')} title={title} onClick={onClick}>{icon}</button>;}
