import React,{useState,useEffect,useCallback,useMemo,useRef} from 'react';
import { ArrowLeftRight, Search, Filter, Download, FileText, RefreshCw, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { adminApi } from '../api.js';
import { Card, Badge, Modal, ConfirmModal, Avatar, SearchInput, fmtMoney, fmtDate, Skeleton, EmptyState, Pagination } from '../ui.jsx';
import { showAlert } from '../../alert.jsx';

export default function TransactionsPage({user,token,navigate,path}){
  const [data,setData]=useState({transactions:[],total:0,page:1,limit:20,pages:0});
  const [loading,setLoading]=useState(true);
  const [q,setQ]=useState('');
  const [type,setType]=useState('all');
  const [status,setStatus]=useState('all');
  const [network,setNetwork]=useState('all');
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
  const [networks,setNetworks]=useState([]);
  const [detail,setDetail]=useState(null);
  const [detailOpen,setDetailOpen]=useState(false);
  const [csvLoading,setCsvLoading]=useState(false);

  const loadNetworks=useCallback(()=>{
    adminApi('/admin/networks',{token}).then(r=>setNetworks(r.networks||[])).catch(()=>{});
  },[token]);
  useEffect(()=>{loadNetworks();},[loadNetworks]);

  const qs=useMemo(()=>{
    const p=new URLSearchParams();
    if(q)p.set('q',q);
    if(type!=='all')p.set('type',type);
    if(status!=='all')p.set('status',status);
    if(network!=='all')p.set('network',network);
    if(from)p.set('from',from);
    if(to)p.set('to',to);
    return p.toString();
  },[q,type,status,network,from,to]);

  const load=useCallback(()=>{
    setLoading(true);
    adminApi('/admin/transactions?'+qs+'&page='+data.page+'&limit='+data.limit,{token}).then(r=>{setData(r);setLoading(false);}).catch(e=>{setLoading(false);showAlert({title:'Error',message:e.message||'Failed to load transactions',type:'error'});});
  },[qs,data.page,data.limit,token]);
  useEffect(()=>{load();},[load]);

  const deb=useRef(null);
  useEffect(()=>{
    if(deb.current)clearTimeout(deb.current);
    deb.current=setTimeout(()=>{setData(d=>({...d,page:1}));},300);
    return()=>{};
  },[q]);

  const viewTx=async(t)=>{
    setDetail(t);setDetailOpen(true);
  };

  const exportCsv=async()=>{
    setCsvLoading(true);
    try{
      const r=await adminApi('/admin/transactions?'+qs+'&page=1&limit=1000',{token});
      const rows=r.transactions||[];
      const header='reference,type,from,to,amount,fee,token,network,status,createdAt\n';
      const lines=rows.map(t=>{
        const esc=s=>'"'+String(s==null?'':s).replace(/"/g,'""')+'"';
        return [esc(t.reference),esc(t.type),esc(t.sender? (t.sender.name||t.sender.walletId):'—'),esc(t.recipient?(t.recipient.name||t.recipient.walletId):(t.address||'—')),esc(t.amount),esc(t.fee),esc(t.token||''),esc(t.network||''),esc(t.status),esc(t.createdAt)].join(',');
      });
      const blob=new Blob([header+lines.join('\n')],{type:'text/csv'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download='mplay-transactions-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);
      showAlert({title:'Export Complete',message:'Exported '+rows.length+' transactions to CSV.',type:'success',autoClose:true});
    }catch(e){showAlert({title:'Error',message:e.message||'Export failed',type:'error'});}finally{setCsvLoading(false);}
  };

  return (
    <div>
      <div className="adm-page-head">
        <div>
          <h1 className="adm-page-title">Transactions</h1>
          <p className="adm-page-sub">View, search and export all mPLAY wallet transactions.</p>
        </div>
        <div className="adm-actions">
          <button className="adm-btn ghost" disabled={csvLoading} onClick={exportCsv}>{csvLoading?'Exporting...':<><FileText size={14}/> Export CSV</>}</button>
          <button className="adm-btn ghost" onClick={()=>{setData(d=>({...d,page:1}));}} title="Refresh"><RefreshCw size={16}/></button>
        </div>
      </div>
      <Card>
        <div className="adm-field" style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center'}}>
          <SearchInput value={q} onChange={setQ} placeholder="Search reference, sender or receiver"/>
          <select className="adm-select" value={type} onChange={e=>{setType(e.target.value);setData(d=>({...d,page:1}));}} style={{maxWidth:150}}>
            <option value="all">All types</option><option value="internal_sent">Internal Sent</option><option value="internal_received">Internal Received</option><option value="external">External Transfer</option>
          </select>
          <select className="adm-select" value={status} onChange={e=>{setStatus(e.target.value);setData(d=>({...d,page:1}));}} style={{maxWidth:140}}>
            <option value="all">All status</option><option value="completed">Completed</option>
          </select>
          <select className="adm-select" value={network} onChange={e=>{setNetwork(e.target.value);setData(d=>({...d,page:1}));}} style={{maxWidth:160}}>
            <option value="all">All networks</option>{networks.map(n=><option key={n.id} value={n.name}>{n.name}</option>)}
          </select>
          <input className="adm-input" type="date" value={from} onChange={e=>{setFrom(e.target.value);setData(d=>({...d,page:1}));}} style={{maxWidth:150,padding:'8px 12px'}}/>
          <input className="adm-input" type="date" value={to} onChange={e=>{setTo(e.target.value);setData(d=>({...d,page:1}));}} style={{maxWidth:150,padding:'8px 12px'}}/>
          <button className="adm-btn ghost" onClick={()=>{setQ('');setType('all');setStatus('all');setNetwork('all');setFrom('');setTo('');setData(d=>({...d,page:1}));}}>Clear filters</button>
        </div>
      </Card>
      <div style={{marginTop:16}}>
        <Card>
          <div style={{fontWeight:700,fontSize:15,color:'#111827',marginBottom:12}}>Transactions ({data.total} total)</div>
          {loading?<div style={{padding:24}}><Skeleton/><Skeleton style={{width:120}}/></div>:data.transactions.length?(
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr>
                  <th style={{width:150}}>Reference</th><th style={{width:110}}>Type</th><th style={{width:150}}>From</th><th style={{width:150}}>To</th><th style={{textAlign:'right',width:100}}>Amount</th><th style={{textAlign:'right',width:90}}>Fee</th><th style={{width:110}}>Network</th><th style={{width:110}}>Status</th><th style={{width:140}}>Date</th><th style={{width:80,textAlign:'center'}}>View</th>
                </tr></thead>
                <tbody>
                  {data.transactions.map(t=>{
                    const fromLabel=t.type==='internal_received'?(t.senderUserId?'sender':'—'):(t.sender?(t.sender.name||t.sender.walletId):'—');
                    const toLabel=t.type==='internal_received'?(t.recipient?(t.recipient.name||t.recipient.walletId):'—'):(t.recipient?(t.recipient.name||t.recipient.walletId):(t.address||'—'));
                    return <tr key={t.reference} onClick={()=>viewTx(t)} style={{cursor:'pointer'}}>
                      <td><span className="adm-mono">{t.reference}</span></td>
                      <td><span style={{fontSize:12,color:'#6b7280'}}>{t.type.replace('_',' ')}</span></td>
                      <td><div style={{minWidth:0}}><div style={{fontSize:12.5,color:'#111827',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{fromLabel}</div></div></td>
                      <td><div style={{minWidth:0}}><div style={{fontSize:12.5,color:'#111827',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{toLabel}</div></div></td>
                      <td style={{textAlign:'right'}}><span style={{fontWeight:600,color:'#111827'}}>{fmtMoney(t.amount||0)}</span><div style={{fontSize:11.5,color:'#6b7280'}}><small>{t.token||'USD'}</small></div></td>
                      <td style={{textAlign:'right'}}>{fmtMoney(t.fee||0)}</td>
                      <td style={{fontSize:12,color:'#6b7280'}}>{t.network||'—'}</td>
                      <td><Badge kind="ok">Completed</Badge></td>
                      <td style={{fontSize:12,color:'#6b7280'}}>{fmtDate(t.createdAt)}</td>
                      <td style={{textAlign:'center'}}><button className="adm-icon-btn" onClick={(e)=>{e.stopPropagation();viewTx(t);}} title="View details"><Eye size={14}/></button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          ):<EmptyState text="No transactions match your filters." action={<button className="adm-btn secondary" onClick={()=>{setQ('');setType('all');setStatus('all');setNetwork('all');setFrom('');setTo('');setData(d=>({...d,page:1}));}}>Clear filters</button>}/>}
          <Pagination page={data.page} total={data.total} limit={data.limit} onChange={p=>setData(d=>({...d,page:p}))}/>
        </Card>
      </div>

      <Modal show={detailOpen} onClose={()=>setDetailOpen(false)} title="Transaction Details" subtitle={detail&&detail.reference} wide>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
          <div className="adm-field"><label className="adm-label">Reference</label><div style={{fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace',fontSize:13,color:'#374151'}}>{detail&&detail.reference}</div></div>
          <div className="adm-field"><label className="adm-label">Type</label><div style={{fontSize:13,color:'#374151'}}>{detail&&detail.type.replace('_',' ')}</div></div>
          <div className="adm-field"><label className="adm-label">Status</label><Badge kind="ok">Complete</Badge></div>
          <div className="adm-field"><label className="adm-label">Mode</label><div style={{fontSize:13,color:'#374151'}}>{detail&&modeLabel(detail.mode)}</div></div>
          <div className="adm-field"><label className="adm-label">Amount</label><div style={{fontSize:17,fontWeight:700,color:'#111827'}}>{detail&&fmtMoney(detail.amount||0)} {detail&&detail.token||'USD'}</div></div>
          <div className="adm-field"><label className="adm-label">Fee</label><div style={{fontSize:13,color:'#374151'}}>{detail&&fmtMoney(detail.fee||0)}</div></div>
          <div className="adm-field"><label className="adm-label">Network</label><div style={{fontSize:13,color:'#374151'}}>{detail&&detail.network||'—'}</div></div>
          <div className="adm-field"><label className="adm-label">Address</label><div style={{fontFamily:'ui-monospace,SFMono-Regular,Menlo,monospace',fontSize:12,color:'#374151',wordBreak:'break-all'}}>{detail&&detail.address||'—'}</div></div>
          <div className="adm-field"><label className="adm-label">From</label><div style={{fontSize:13,color:'#374151'}}>{detail&&detail.sender?(detail.sender.name||detail.sender.walletId):'—'}</div></div>
          <div className="adm-field"><label className="adm-label">To</label><div style={{fontSize:13,color:'#374151'}}>{detail&&detail.recipient?(detail.recipient.name||detail.recipient.walletId):(detail&&detail.address||'—')}</div></div>
          <div className="adm-field"><label className="adm-label">Date</label><div style={{fontSize:13,color:'#374151'}}>{detail&&fmtDate(detail.createdAt)}</div></div>
          {detail&&!detail.blockchainBroadcast&&<div className="adm-field"><label className="adm-label">Blockchain</label><Badge kind="warn">Transfer recorded</Badge></div>}
        </div>
        <div className="adm-modal-foot"><button className="adm-btn" onClick={()=>setDetailOpen(false)}>Close</button></div>
      </Modal>
    </div>
      );
}

function modeLabel(m){return m==='internal'?'Internal transfer':'External transfer'}
