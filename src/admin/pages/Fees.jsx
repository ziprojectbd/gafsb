import React,{useState,useEffect,useCallback} from 'react';
import { Percent, Wallet, History, RefreshCw, ChevronUp, ChevronDown } from 'lucide-react';
import { adminApi } from '../api.js';
import { Card, Badge, Avatar, SearchInput, fmtMoney, fmtDate, Skeleton, EmptyState } from '../ui.jsx';
import { showAlert } from '../../alert.jsx';

export default function FeesPage({user,token,navigate,path}){
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const [users,setUsers]=useState([]);
  const [feeOpen,setFeeOpen]=useState(false);
  const [feeUser,setFeeUser]=useState(null);
  const [feeKind,setFeeKind]=useState('fee_add');
  const [feeAmount,setFeeAmount]=useState('');
  const [feeNote,setFeeNote]=useState('');

  const load=useCallback(()=>{
    setLoading(true);
    Promise.all([adminApi('/admin/fees',{token}),adminApi('/admin/users',{token})]).then(([fees,users])=>{
      setData(fees);setUsers(users.users||[]);setLoading(false);
    }).catch(e=>{setLoading(false);showAlert({title:'Error',message:e.message||'Failed to load fees',type:'error'});});
  },[token]);
  useEffect(()=>{load();},[load]);

  const submitFee=async()=>{
    const amt=Number(feeAmount);
    if(!amt||amt<=0){showAlert({title:'Invalid Amount',message:'Enter a valid amount',type:'error'});return;}
    try{
      await adminApi('/admin/adjust',{method:'POST',body:{walletId:feeUser.walletId,amount:feeAmount,kind:feeKind,note:feeNote},token});
      showAlert({title:'Fee Adjusted',message:'The fee has been updated successfully.',type:'success',autoClose:true});setFeeOpen(false);setFeeUser(null);setFeeAmount('');setFeeNote('');load();
    }catch(e){showAlert({title:'Error',message:e.message||'Fee adjustment failed',type:'error'});}
  };

  const t=data||{};
  const totals=t.totals||{};
  const byNetwork=t.byNetwork||[];
  const recent=t.recent||[];
  const adjustments=t.adjustments||[];

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-page-title">Fee Management</h1>
          <p className="adm-page-sub">Configure transfer fees and review collected fees.</p>
        </div>
        <div className="adm-actions">
          <button className="adm-btn ghost" onClick={load} title="Refresh"><RefreshCw size={16}/></button>
        </div>
      </div>
      <div className="adm-stats">
        <StatCard2 label="Total Fees Collected" value={('$'+fmtMoney(totals.collected))} icon={<Wallet size={18}/>} color="green"/>
        <StatCard2 label="Last 30 Days" value={('$'+fmtMoney(totals.last30))} icon={<History size={18}/>} color="blue"/>
        <StatCard2 label="Fee Transactions" value={totals.transactions} icon={<Percent size={18}/>} color="violet"/>
        <StatCard2 label="Avg Fee / Tx" value={('$'+fmtMoney(totals.average))} icon={<ChevronUp size={18}/>} color="amber"/>
        <StatCard2 label="Fee Adjustments" value={totals.adjustments} icon={<History size={18}/>} color="red"/>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Collected by Network</div></div>
          {loading?<div style={{padding:16}}><Skeleton/><Skeleton style={{width:100}}/></div>:byNetwork.length?(
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Network</th><th style={{textAlign:'right'}}>Transactions</th><th style={{textAlign:'right'}}>Collected</th></tr></thead>
                <tbody>
                  {byNetwork.map(n=>(<tr key={n.network}><td>{n.network}</td><td style={{textAlign:'right'}}>{n.transactions}</td><td style={{textAlign:'right',fontWeight:600}}>{'$'+fmtMoney(n.collected)}</td></tr>))}
                </tbody>
              </table>
            </div>
          ):<EmptyState text="No fee data yet."/>}
        </Card>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Recent Fee-Bearing Transactions</div></div>
          {loading?<div style={{padding:16}}><Skeleton style={{width:140}}/></div>:recent.length?(
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th style={{width:150}}>Reference</th><th>User</th><th style={{textAlign:'right',width:100}}>Amount</th><th style={{textAlign:'right',width:90}}>Fee</th><th style={{width:130}}>Date</th></tr></thead>
                <tbody>
                  {recent.map(t=>(<tr key={t.reference}><td><span className="adm-mono">{t.reference}</span></td><td style={{fontSize:12.5,color:'#374151'}}>{t.sender?(t.sender.name||t.sender.walletId):'—'}</td><td style={{textAlign:'right'}}>{fmtMoney(t.amount||0)}</td><td style={{textAlign:'right'}}>{fmtMoney(t.fee||0)}</td><td style={{fontSize:12,color:'#6b7280'}}>{fmtDate(t.createdAt)}</td></tr>))}
                </tbody>
              </table>
            </div>
          ):<EmptyState text="No fee-bearing transactions."/>}
        </Card>
      </div>
      <div style={{marginTop:16}}>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Adjust User Fee</div><p style={{fontSize:12.5,color:'#6b7280',marginTop:4}}>Add or reduce a user-specific transfer fee.</p></div>
          <div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center'}}>
            <div className="adm-field" style={{minWidth:220,marginBottom:0}}>
              <label className="adm-label">User</label>
              <select className="adm-input" value={feeUser?feeUser.walletId:''} onChange={e=>setFeeUser(users.find(u=>u.walletId===e.target.value)||null)}>
                <option value="">Select user</option>
                {users.map(u=><option key={u.walletId} value={u.walletId}>{u.name} ({u.walletId})</option>)}
              </select>
            </div>
            <div className="adm-field" style={{minWidth:150,marginBottom:0,display:'flex',alignItems:'center',gap:8}}>
              <label className="adm-label" style={{marginBottom:0,fontSize:13}}>Mode</label>
              <label style={{display:'flex',alignItems:'center',gap:6,cursor:'pointer',fontSize:13,color:'#374151'}}><input type="radio" name="feemode" checked={feeKind==='fee_add'} onChange={()=>setFeeKind('fee_add')}/>Add fee</label>
              <label style={{display:'flex',alignItems:'center',gap:6,cursor:'pointer',fontSize:13,color:'#374151'}}><input type="radio" name="feemode" checked={feeKind==='fee_deduct'} onChange={()=>setFeeKind('fee_deduct')}/>Reduce fee</label>
            </div>
            <div className="adm-field" style={{minWidth:140,marginBottom:0}}>
              <label className="adm-label">Amount</label>
              <input className="adm-input" type="number" min="0" step="0.01" value={feeAmount} onChange={e=>setFeeAmount(e.target.value)} placeholder="0.00"/>
            </div>
            <div className="adm-field" style={{minWidth:200,marginBottom:0}}>
              <label className="adm-label">Note (optional)</label>
              <input className="adm-input" value={feeNote} onChange={e=>setFeeNote(e.target.value)} placeholder="Reason"/>
            </div>
            <button className="adm-btn" disabled={!feeUser||!feeAmount||Number(feeAmount)<=0} onClick={submitFee}>Apply</button>
          </div>
        </Card>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Fee Adjustment History</div></div>
          {adjustments.length?(
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th style={{width:140}}>Date</th><th>Admin</th><th>User</th><th style={{textAlign:'right',width:100}}>Amount</th><th>Note</th></tr></thead>
                <tbody>
                  {adjustments.map(a=>(<tr key={a.createdAt+a.kind}>
                    <td style={{fontSize:12,color:'#6b7280'}}>{fmtDate(a.createdAt)}</td>
                    <td style={{fontSize:12.5,color:'#374151'}}>{a.admin?(a.admin.name||a.admin.email):'—'}</td>
                    <td style={{fontSize:12.5,color:'#374151'}}>{a.targetUser?(a.targetUser.name||a.targetUser.walletId):(a.walletId||'—')}</td>
                    <td style={{textAlign:'right',fontWeight:600,color:a.kind==='fee_add'?'#059669':'#b91c1c'}}>{(a.kind==='fee_add'+''?'':a.kind==='fee_add'?'+':'-')+fmtMoney(a.amount||0)}</td>
                    <td style={{fontSize:12,color:'#6b7280'}}>{a.note||'—'}</td>
                  </tr>))}
                </tbody>
              </table>
            </div>
          ):<EmptyState text="No fee adjustments recorded yet."/>}
        </Card>
      </div>
    </div>
  );
}

function StatCard2({label,value,icon,color='blue'}){
  const bg=c=>c==='blue'?'#eff6ff':c==='green'?'#ecfdf5':c==='violet'?'#f5f3ff':c==='amber'?'#fffbeb':c==='red'?'#fef2f2':'#f9fafb';
  const fg=c=>c==='blue'?'#2563eb':c==='green'?'#059669':c==='violet'?'#7c3aed':c==='amber'?'#d97706':c==='red'?'#b91c1c':'#6b7280';
  return <div className="adm-stat"><div className="adm-stat-label">{label}</div><div style={{display:'flex',alignItems:'center',gap:10,justifyContent:'space-between'}}><span className="adm-stat-value">{value}</span><div className="adm-stat-icon" style={{background:bg(color),color:fg(color)}}>{icon}</div></div></div>;
}
