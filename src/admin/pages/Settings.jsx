import React,{useState,useEffect,useCallback} from 'react';
import { ShieldCheck, Clock, RefreshCw, LogOut, User, Network, Percent, ArrowLeftRight, Activity } from 'lucide-react';
import { adminApi } from '../api.js';
import { Card, Badge, Avatar, SearchInput, fmtMoney, fmtDate, Skeleton, EmptyState } from '../ui.jsx';
import { showAlert } from '../../alert.jsx';

export default function SettingsPage({user,token,navigate,path,onSignOut}){
  const [logs,setLogs]=useState([]);
  const [logsLoading,setLogsLoading]=useState(false);
  const [sessionInfo,setSessionInfo]=useState(null);

  const decodeSession=useCallback(()=>{
    try{
      const part=token.split('.')[1];
      const pad='='.repeat((4-part.length%4)%4);
      const json=decodeURIComponent(atob(part.replace(/-/g,'+').replace(/_/g,'/')+pad).split('').map(c=>'%'+('00'+c.charCodeAt(0).toString(16)).slice(-2)).join(''));
      const p=JSON.parse(json);
      setSessionInfo({expires:new Date(p.exp*1000).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}),issued:new Date(p.iat*1000).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}),role:p.role});
    }catch{setSessionInfo(null);}
  },[token]);
  useEffect(()=>{decodeSession();},[decodeSession]);

  const loadLogs=useCallback(()=>{
    setLogsLoading(true);
    adminApi('/admin/logs?limit=10',{token}).then(r=>{setLogs(r.logs||[]);setLogsLoading(false);}).catch(e=>{setLogsLoading(false);showAlert({title:'Error',message:e.message||'Failed to load activity log',type:'error'});});
  },[token]);
  useEffect(()=>{loadLogs();},[loadLogs]);

  const signOut=()=>{onSignOut();};

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-page-title">Settings</h1>
          <p className="adm-page-sub">Admin profile, session and security settings.</p>
        </div>
        <div className="adm-actions"><button className="adm-btn ghost" onClick={loadLogs} title="Refresh"><RefreshCw size={16}/></button></div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'260px 1fr',gap:16}}>
        <Card style={{position:'sticky',top:'24px'}}>
          <div style={{fontWeight:700,fontSize:15,color:'#111827',marginBottom:14}}>Admin Profile</div>
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:14}}>
            <Avatar src={user&&user.avatar||undefined} name={user&&user.name||'Admin'} size={44}/>
            <div>
              <div style={{fontWeight:600,color:'#111827',fontSize:15}}>{user&&user.name||'Administrator'}</div>
              <div style={{fontSize:12.5,color:'#6b7280'}}>{user&&user.email||''}</div>
              <Badge kind="ok">Administrator</Badge>
            </div>
          </div>
          <div style={{fontSize:12.5,color:'#374151',marginBottom:10}}>
            <div style={{marginBottom:6}}>Wallet ID: <span className="adm-mono" style={{fontSize:12}}>{user&&user.walletId||'—'}</span></div>
            <div style={{marginBottom:6}}>Registered: {fmtDate(user&&user.createdAt)}</div>
            <div style={{marginBottom:6}}>Last login: {fmtDate(user&&user.lastLoginAt)}</div>
            <div>Auth: {(user&&user.avatar&&user.avatar.includes('googleapis')?'Google':'Password')}</div>
          </div>
        </Card>
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <Card>
            <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Session</div></div>
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:13,color:'#374151'}}><span>Session expires</span><span>{sessionInfo?sessionInfo.expires:'—'}</span></div>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:13,color:'#374151'}}><span>Session issued</span><span>{sessionInfo?sessionInfo.issued:'—'}</span></div>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:13,color:'#374151'}}><span>Token type</span><span>Bearer JWT (7-day expiry)</span></div>
              <div style={{fontSize:12.5,color:'#6b7280',marginTop:6}}>Sessions are verified server-side on every admin API request. Disabled accounts are blocked from signing in and transferring.</div>
              <button className="adm-btn danger" style={{marginTop:10,width:'100%'}} onClick={signOut}><LogOut size={16}/> Sign Out</button>
            </div>
          </Card>
          <Card>
            <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Quick Shortcuts</div></div>
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/users')}><User size={16}/> Manage Users</button>
              <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/networks')}><Network size={16}/> Manage Networks</button>
              <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/fees')}><Percent size={16}/> Fee Management</button>
              <button className="adm-btn secondary" style={{width:'100%',justifyContent:'flex-start'}} onClick={()=>navigate('/admin/transactions')}><ArrowLeftRight size={16}/> All Transactions</button>
            </div>
          </Card>
          <Card>
            <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Security</div></div>
            <div style={{fontSize:12.5,color:'#374151',lineHeight:1.6,marginBottom:10}}>
              <div>• Admin APIs verify administrator role server-side on every request</div>
              <div>• All balance and fee changes are recorded in the admin activity log</div>
              <div>• Confirmation is required before deleting users or networks</div>
              <div>• Admins cannot deactivate or delete their own account</div>
              <div>• Disabled accounts cannot sign in or make transfers</div>
            </div>
            <div style={{fontWeight:600,fontSize:13,color:'#111827',marginBottom:8}}>Recent Admin Activity</div>
            {logsLoading?<div style={{padding:12}}><Skeleton style={{width:200}}/></div>:logs.length?(
              <div style={{display:'flex',flexDirection:'column',gap:6}}>
                {logs.map(l=>{
                  const verb=l.kind==='add'?'adjusted balance':l.kind==='fee_add'?'adjusted fee':l.kind==='fee_deduct'?'reduced fee':l.kind==='user_delete'?'deleted user':l.kind==='user_activate'?'reactivated account':l.kind==='user_deactivate'?'deactivated account':l.kind==='network_add'?'added network':l.kind==='network_edit'?'edited network':l.kind==='network_enable'?'enabled network':l.kind==='network_disable'?'disabled network':'performed action';
                  return <div key={l.createdAt} style={{display:'flex',justifyContent:'space-between',gap:10,padding:'7px 0',borderBottom:'1px solid #f3f4f6',fontSize:12.5}}>
                    <div style={{minWidth:0,color:'#374151'}}>{(l.admin&&l.admin.name)||'Admin'} {verb} {l.targetUser?(l.targetUser.name||l.targetUser.walletId):(l.target||'')}</div>
                    <div style={{fontSize:11,color:'#6b7280',whiteSpace:'nowrap'}}>{fmtDate(l.createdAt)}</div>
                  </div>;
                })}
              </div>
            ):<EmptyState text="No recent admin activity."/>}
          </Card>
          <Card>
            <div className="adm-card-head"><div style={{fontWeight:700,fontSize:15,color:'#111827'}}>Wallet Settings (read-only)</div></div>
            <div style={{fontSize:12.5,color:'#374151',lineHeight:1.6}}>
              <div>• Display currency: USD</div>
              <div>• Transfer model: per-user fixed fee</div>
              <div>• External sends: recorded in mPLAY</div>
              <div>• Internal transfers: between mPLAY wallets</div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
