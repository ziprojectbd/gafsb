import React,{useState,useEffect,useCallback} from 'react';
import { LayoutDashboard, Users, ArrowLeftRight, Network, Percent, ShieldCheck, RefreshCw } from 'lucide-react';
import { adminApi } from '../api.js';
import { Card, StatCard, Badge, EmptyState, Avatar, fmtMoney, fmtDate, Skeleton } from '../ui.jsx';

export default function Dashboard({user,token,navigate,path}){
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const load=useCallback(()=>{
    setLoading(true);
    adminApi('/admin/stats',{token}).then(setData).catch(()=>setData(null)).finally(()=>setLoading(false));
  },[token]);
  useEffect(()=>{load();},[load]);
  const stats=data&&data.stats;
  const recentTx=data&&data.recentTransactions||[];
  const recentUsers=data&&data.recentUsers||[];
  const recentLogs=data&&data.recentActivities||[];
  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-page-title">Overview</h1>
          <p className="adm-page-sub">Welcome back{user&&user.name?', '+user.name:'.'}. Here is a snapshot of your mPLAY wallet administration.</p>
        </div>
        <div className="adm-actions">
          <button className="adm-btn ghost" onClick={load} title="Refresh"><RefreshCw size={16}/></button>
        </div>
      </div>
      <div className="adm-stats">
        <StatCard label="Total Users" value={stats?stats.totalUsers:'--'} icon={<Users size={18}/>} color="blue"/>
        <StatCard label="Total Balance" value={stats?'$'+fmtMoney(stats.totalBalance):'--'} icon={<ShieldCheck size={18}/>} color="green"/>
        <StatCard label="Total Transactions" value={stats?stats.totalTransactions:'--'} icon={<ArrowLeftRight size={18}/>} color="violet"/>
        <StatCard label="Active Networks" value={stats?stats.activeNetworks+' / '+stats.totalNetworks:'--'} icon={<Network size={18}/>} color="amber"/>
        <StatCard label="Fees Collected" value={stats?('$'+fmtMoney(stats.feesCollected)):'--'} icon={<Percent size={18}/>} color="red"/>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Recent Transactions</div><button className="adm-btn ghost" style={{fontSize:12,padding:'4px 8px'}} onClick={()=>navigate('/admin/transactions')}><ArrowLeftRight size={14}/> View all</button></div>
          {loading?<div style={{display:'flex',gap:12,padding:20}}><Skeleton/><Skeleton style={{width:120}}/></div>:recentTx.length?(
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {recentTx.map(t=>(
                <div key={t.reference} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,padding:'8px 0',borderBottom:t!==recentTx[recentTx.length-1]?'1px solid #f3f4f6':'0'}}>
                  <div style={{display:'flex',flexDirection:'column',gap:2,minWidth:0}}>
                    <div style={{fontSize:12.5,color:'#6b7280',fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace'}}>{t.reference}</div>
                    <div style={{fontSize:13,color:'#111827'}}>{(t.sender?.name||t.sender?.walletId||'—')+' → '+(t.recipient?.name||t.recipient?.walletId||'—')}</div>
                  </div>
                  <div style={{textAlign:'right'}}>
                    <div style={{fontSize:13,fontWeight:600,color:'#111827'}}>{t.amount!=null?fmtMoney(t.amount)+' '+(t.token||'USD'):'—'}</div>
                    <Badge kind="ok">Completed</Badge>
                  </div>
                </div>
              ))}
            </div>
          ):<EmptyState text="No recent transactions."/>}
        </Card>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Recent User Registrations</div><button className="adm-btn ghost" style={{fontSize:12,padding:'4px 8px'}} onClick={()=>navigate('/admin/users')}><Users size={14}/> View all</button></div>
          {loading?<div style={{display:'flex',gap:12,padding:20}}><Skeleton/><Skeleton style={{width:120}}/></div>:recentUsers.length?(
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {recentUsers.map(u=>(
                <div key={u.walletId} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,padding:'8px 0',borderBottom:u!==recentUsers[recentUsers.length-1]?'1px solid #f3f4f6':'0'}}>
                  <div style={{display:'flex',flexDirection:'column',gap:2,minWidth:0}}>
                    <Avatar src={u.avatar||undefined} name={u.name||u.email} size={26}/>
                    <div style={{fontSize:13,color:'#111827',fontWeight:600}}>{u.name}</div>
                    <div style={{fontSize:12,color:'#6b7280'}}>{u.email}</div>
                  </div>
                  <div style={{textAlign:'right'}}>
                    <div style={{fontSize:12.5,fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace',color:'#4b5563'}}>{u.walletId}</div>
                    <Badge kind={u.active!==false?'ok':'err'}>{u.active!==false?'Active':'Disabled'}</Badge>
                  </div>
                </div>
              ))}
            </div>
          ):<EmptyState text="No recent users."/>}
        </Card>
      </div>
      <div style={{marginTop:16,display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Recent Admin Activities</div></div>
          {loading?<div style={{padding:20}}><Skeleton style={{width:200}}/></div>:recentLogs.length?(
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {recentLogs.map(l=>{
                const verb=l.kind==='add'?'added balance to':l.kind==='deduct'?'deducted balance from':l.kind==='fee_add'?'added fee for':l.kind==='fee_deduct'?'reduced fee for':l.kind==='user_delete'?'deleted':l.kind==='user_activate'?'reactivated':l.kind==='user_deactivate'?'deactivated':l.kind==='network_add'?'added network':l.kind==='network_edit'?'updated network':l.kind==='network_enable'?'enabled network':l.kind==='network_disable'?'disabled network':l.kind==='network_delete'?'deleted network':'performed action on';
                const target=l.targetUser? (l.targetUser.name||l.targetUser.walletId):(l.target||'');
                const admin=l.admin? (l.admin.name||l.admin.email):'Admin';
                return <div key={l.createdAt+l.kind} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,padding:'8px 0',borderBottom:l!==recentLogs[recentLogs.length-1]?'1px solid #f3f4f6':'0'}}>
                  <div style={{display:'flex',flexDirection:'column',gap:2,minWidth:0}}>
                    <div style={{fontSize:13,color:'#111827',fontWeight:600}}>{admin} {verb} {target}</div>
                    <div style={{fontSize:11.5,color:'#6b7280'}}>{fmtDate(l.createdAt)}</div>
                  </div>
                  <span style={{fontSize:11.5,color:'#6b7280',fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace'}}>{l.kind.replace('_',' ')}</span>
                </div>;
              })}
            </div>
          ):<EmptyState text="No admin activity yet."/>}
        </Card>
        <Card>
          <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Quick Actions</div></div>
          <div style={{display:'flex',flexDirection:'column',gap:10}}>
            <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/users')}><Users size={16}/> Manage Users</button>
            <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/networks')}><Network size={16}/> Manage Networks</button>
            <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/transactions')}><ArrowLeftRight size={16}/> View Transactions</button>
            <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/fees')}><Percent size={16}/> Fee Management</button>
          </div>
        </Card>
      </div>
    </div>
  );
}
