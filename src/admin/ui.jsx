import React,{useEffect} from 'react';
export function Modal({show,onClose,children,title,subtitle,wide}){
  useEffect(()=>{document.body.style.overflow=show?'hidden':'';return()=>{document.body.style.overflow='';};},[show]);
  if(!show)return null;
  return <div className="adm-modal" onClick={e=>e.target===e.currentTarget&&onClose()}>
    <div className={"adm-modal card"+(wide?' wide':'')} onClick={e=>e.stopPropagation()}>
      <div className="adm-modal-head"><div>{title&&<h3>{title}</h3>}{subtitle&&<div className="adm-modal-sub">{subtitle}</div>}</div><button className="adm-icon-btn" onClick={onClose} aria-label="Close"><svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>
      <div className="adm-modal-body">{children}</div>
    </div>
  </div>;
}
export function ConfirmModal({show,onConfirm,onCancel,title,message,danger,confirmLabel,cancelLabel}){
  return <Modal show={show} onClose={onCancel} title={title}>
    <div style={{color:'#374151',fontSize:14}}>{message}</div>
    <div className="adm-modal-foot" style={{justifyContent:'space-between'}}>
      <button className="adm-btn ghost" onClick={onCancel}>{cancelLabel||'Cancel'}</button>
      <button className={"adm-btn "+(danger?'danger':'') } onClick={onConfirm}>{confirmLabel||(danger?'Delete':'Confirm')}</button>
    </div>
  </Modal>;
}
export function StatCard({label,value,icon,color='blue'}){
  return <div className="adm-stat"><div className="adm-stat-label">{label}</div><div style={{display:'flex',alignItems:'center',gap:10}}><span className="adm-stat-value">{value}</span><div className="adm-stat-icon" style={{background:bg(color),color:fg(color)}}>{icon}</div></div></div>;
}
export function Card({children,head}){
  return <div className="adm-card">{head&&<div className="adm-card-head">{head}</div>}{children}</div>;
}
export function Badge({kind,children}){return <span className={"adm-badge "+kind}>{children}</span>;}
export function Skeleton(){return <div className="adm-skeleton"/>;}
export function EmptyState({text,action,icon}){
  return <div className="adm-empty">{icon&&<div className="adm-empty-icon">{icon}</div>}<div style={{fontSize:14,color:'#4b5563'}}>{text||'No data available.'}</div>{action&&<div style={{marginTop:10}}>{action}</div>}</div>;
}
export function Pagination({page,total,limit,onChange}){
  const pages=Math.ceil(total/limit);
  if(pages<=1)return null;
  return <div className="adm-pager"><div style={{fontSize:12.5,color:'#6b7280'}}>Page {page} of {pages} · {total} items</div><div style={{display:'flex',gap:6}}><button className="adm-btn ghost" disabled={page<=1} onClick={()=>onChange(page-1)}>← Prev</button><button className="adm-btn" disabled={page>=pages} onClick={()=>onChange(page+1)}>Next →</button></div></div>;
}
export function SearchInput({value,onChange,placeholder='Search...'}){
  return <input className="adm-input" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>;
}
export function Avatar({src,name,size=32}){
  const initials=name?name.split(' ').map(p=>p[0]).join('').toUpperCase().slice(0,2):'?';
  return <div className="adm-avatar" style={{width:size,height:size}}>{src?<img src={src} alt="" style={{width:'100%',height:'100%'}}/>:initials}</div>;
}
export function IconButton({icon,onClick,danger,title}){return <button className={"adm-icon-btn "+(danger?'danger':'')} title={title} onClick={onClick}>{icon}</button>;}
export function fmtMoney(n){return Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});}
export function fmtDate(d){return d?new Date(d).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}):'-';}
function bg(c){return c==='blue'?'#eff6ff':c==='green'?'#ecfdf5':c==='violet'?'#f5f3ff':c==='amber'?'#fffbeb':c==='red'?'#fef2f2':'#f9fafb';}
function fg(c){return c==='blue'?'#2563eb':c==='green'?'#059669':c==='violet'?'#7c3aed':c==='amber'?'#d97706':c==='red'?'#b91c1c':'#6b7280';}
