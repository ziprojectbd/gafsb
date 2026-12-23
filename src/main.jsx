import React,{useEffect,useState} from 'react';
import {validateAddress} from '../shared/addressValidation.js';
import {createRoot} from 'react-dom/client';
import {QRCodeSVG} from 'qrcode.react';
import {Html5QrcodeScanner} from 'html5-qrcode';
import './style.css';
import {Copy,Check} from 'lucide-react';
import AdminApp from './admin/AdminApp';
import { showAlert } from './alert.jsx';

const api=async(path,body,token)=>{const r=await fetch('/api'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d};
const internalPayload=id=>`mplay://user/${id}`;
const externalPayload=(network,token,address)=>JSON.stringify({type:'mplay-external',network,token,address});
function parseQr(raw){const value=String(raw||'').trim();if(value.startsWith('mplay://user/'))return {kind:'internal',walletId:decodeURIComponent(value.slice('mplay://user/'.length))};try{const j=JSON.parse(value);if(j.type==='mplay-external'&&j.address)return {kind:'external',address:j.address,network:j.network,token:j.token};if(j.walletId)return {kind:'internal',walletId:j.walletId};if(j.address)return {kind:'external',address:j.address,network:j.network,token:j.token};}catch{}if(/^ethereum:/i.test(value)){const body=value.replace(/^ethereum:/i,'').split('@')[0].split('?')[0];return {kind:'external',address:body};}return {kind:'external',address:value};}
function Scanner({onResult,onClose}){useEffect(()=>{const scanner=new Html5QrcodeScanner('mplay-qr-reader',{fps:10,qrbox:{width:230,height:230},rememberLastUsedCamera:true},false);scanner.render(text=>{scanner.clear().catch(()=>{});onResult(text);},()=>{});return()=>{scanner.clear().catch(()=>{});};},[]);return <div className="modal-backdrop"><div className="scanner-modal"><div className="modal-head"><div><b>Scan QR Code</b><small>Internal mPLAY or external wallet QR</small></div><button onClick={onClose}>✕</button></div><div id="mplay-qr-reader"/></div></div>}
function UserIcon(){return <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>}
function MailIcon(){return <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>}
function LockIcon(){return <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>}
function EyeIcon(){return <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
function EyeOffIcon(){return <svg className="input-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.49 18.49 0 0 1-2.16 3.83m-5.84-5.84a3 3 0 1 0-4.24 4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>}
const TOKEN_DATA={
  USDT:{name:'Tether USD',logo:'usdt.svg',color:'#24B47E'},
  USDC:{name:'USD Coin',logo:'usdc.svg',color:'#2775CA'},
  ETH:{name:'Ethereum',logo:'eth.svg',color:'#1A1A1A'},
  BNB:{name:'BNB Smart Chain',logo:'bnb.svg',color:'#F0B90B'},
  POL:{name:'Polygon',logo:'pol.svg',color:'#8247E5'},
  TRX:{name:'TRON',logo:'trx.svg',color:'#000000'},
  XRP:{name:'XRP',logo:'xrp.svg',color:'#1A2A6C'}
};

const usd=n=>Number(n||0).toLocaleString('en-US',{style:'currency',currency:'USD'});
function assetCards(list){const items=(list&&list.length?list:Object.keys(TOKEN_DATA).map(s=>({symbol:s,balance:0}))).filter(a=>TOKEN_DATA[a.symbol]).map(a=>{const t=TOKEN_DATA[a.symbol];return <div className="asset" key={a.symbol}><span className="coin" style={{background:t.color+'1E'}}><img src={"/asset/"+t.logo} alt={t.name} width="22" height="22"/></span><div><b>{a.symbol}</b><small>{t.name}</small></div><strong>{usd(a.balance)}</strong></div>});return items}
function App(){
  const path=window.location.pathname;
  const [route,setRoute]=useState(path);
  const isAdminLogin=route==='/login/admin';
  const isAdminRoute=/^\/admin(\/|$)/.test(route);
  const[token,setToken]=useState(localStorage.token||''),[user,setUser]=useState(null),[tab,setTab]=useState(route==='/admin'?'admin':'home'),[tx,setTx]=useState([]),[form,setForm]=useState({sendMode:'internal',network:'Ethereum',token:'USDT',email:'',password:'',name:'',showPassword:false}),[authMode,setAuthMode]=useState('login'),[authLoading,setAuthLoading]=useState(false),[sending,setSending]=useState(false),[scanner,setScanner]=useState(false),[showExternalQr,setShowExternalQr]=useState(false),[isMobile,setIsMobile]=useState(window.matchMedia('(max-width:700px)').matches),[netNames,setNetNames]=useState([]),[assets,setAssets]=useState([]);
  useEffect(()=>{if(window.location.pathname!==route){setRoute(window.location.pathname);}});
  useEffect(()=>{if(!token&&isAdminRoute){window.history.replaceState({},'','/login/admin');setRoute('/login/admin');return;}if(token&&user&&user.role!=='admin'&&isAdminRoute){window.history.replaceState({},'','/');setRoute('/');}},[token,user,route,isAdminRoute]);
  useEffect(()=>{const mq=window.matchMedia('(max-width:700px)');const h=()=>setIsMobile(mq.matches);mq.addEventListener('change',h);return()=>mq.removeEventListener('change',h)},[]);
  const update=k=>e=>setForm(v=>({...v,[k]:e.target.value}));
  const refresh=async()=>{if(!token)return;try{const [m,t,a]=await Promise.all([api('/me',null,token),api('/transactions',null,token),api('/assets',null,token)]);setUser(m.user);setTx(t.transactions);setAssets(a.assets||[]);}catch(e){showAlert({title:'Error',message:e.message,type:'error'})}};
  useEffect(()=>{refresh()},[token]);
  const run=async(fn)=>{try{await fn();await refresh()}catch(e){showAlert({title:'Error',message:e.message,type:'error'})}};
  const authDone=d=>{localStorage.token=d.token;setToken(d.token);setUser(d.user);const p=d.user.role==='admin'?'/admin':'/';window.history.replaceState({},'',p);setRoute(p);setTab('home')};
  const googleLogin=async credential=>{try{authDone(await api('/auth/google',{credential,portal:isAdminLogin?'admin':'user'}))}catch(e){showAlert({title:'Error',message:e.message,type:'error'})}};
  const manualRegister=async ()=>{if(!form.email||!form.password||String(form.password).length<8){showAlert({title:'Missing info',message:'Enter a valid email and a password of at least 8 characters.',type:'warning'});return;}setAuthLoading(true);try{const d=await api('/auth/register',{name:String(form.name||'').trim(),email:String(form.email||'').trim(),password:String(form.password||'')});authDone(d)}catch(e){showAlert({title:'Registration failed',message:e.message,type:'error'})}finally{setAuthLoading(false)}};
  const emailLogin=async ()=>{if(!form.email||!form.password){showAlert({title:'Missing info',message:'Enter your email and password to sign in.',type:'warning'});return;}setAuthLoading(true);try{const d=await api('/auth/login',{email:String(form.email||'').trim(),password:String(form.password||'')});authDone(d)}catch(e){showAlert({title:'Login failed',message:e.message,type:'error'})}finally{setAuthLoading(false)}};
  useEffect(()=>{const clientId=import.meta.env.VITE_GOOGLE_CLIENT_ID;if(!clientId)return;let timer;const init=()=>{if(!window.google?.accounts?.id){timer=setTimeout(init,150);return;}window.google.accounts.id.initialize({client_id:clientId,callback:response=>googleLogin(response.credential),auto_select:false,use_fedcm_for_prompt:true});const el=document.getElementById('google-signin-button');if(el){el.innerHTML='';window.google.accounts.id.renderButton(el,{theme:'outline',size:'large',shape:'pill',text:'continue_with',logo_alignment:'left'});}};init();return()=>clearTimeout(timer)},[]);
  const logout=()=>{localStorage.removeItem('token');setToken('');setUser(null);window.history.replaceState({},'', '/login')};
  const adminSignOut=()=>{localStorage.removeItem('token');setToken('');setUser(null);window.history.replaceState({},'','/login/admin');setRoute('/login/admin');};
  const [copied,setCopied]=useState(false);
  const copyText=async(t)=>{try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}try{const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand('copy');document.body.removeChild(ta);return ok}catch(e){return false}};
  const copyWalletAddress=async()=>{const ok=await copyText(user.walletId||'');if(ok){setCopied(true);setTimeout(()=>setCopied(false),2000)}else showAlert({title:'Copy failed',message:'Unable to copy address.',type:'error'})};
  const totalUsd=assets.reduce((s,a)=>TOKEN_DATA[a.symbol]?s+(Number(a.balance)||0):s,0);
  const available=Math.max(0,Number(user?.balance||0)-Number(user?.fee||0));
  const CHAIN_MAP = {Ethereum:'EVM', 'BNB Smart Chain':'EVM', Polygon:'EVM', Arbitrum:'EVM', Optimism:'EVM', Base:'EVM', Solana:'Solana', Tron:'Tron', Other:'Other'};
  const isExt = form.sendMode === 'external';
  const netChain = CHAIN_MAP[form.network] || 'Other';
  const addrCheck = isExt ? validateAddress(form.address, form.network, netChain) : {valid:true, empty:false, message:''};
  const amountOk = Number.isFinite(Number(form.amount)) && Number(form.amount)>0 && Number(form.amount)<=100000000 && Number(form.amount)<=available;
  const recipientOk = isExt ? (addrCheck.valid && !!form.token) : (!!form.recipientWalletId && String(form.recipientWalletId).trim()!=='');
  const canSend = !sending && recipientOk && amountOk;
  const setMaxAmount=()=>setForm(v=>({...v,amount:available}));
  const send=async()=>{if(sending)return;setSending(true);try{const isExt=form.sendMode==='external';const amount=Number(form.amount);if(!(Number.isFinite(amount)&&amount>0&&amount<=100000000)){showAlert({title:'Invalid amount',message:'Enter an amount greater than 0.',type:'warning'});return;}if(isExt){const netChain = CHAIN_MAP[form.network] || 'Other';const check = validateAddress(form.address, form.network, netChain);if(!check.valid){if(check.empty) showAlert({title:'Missing fields',message:'Enter a recipient wallet address.'});else showAlert({title:'Invalid address',message:'Enter a valid wallet address for the selected network.'});return;}}else if(!form.recipientWalletId||String(form.recipientWalletId).trim()===''){showAlert({title:'Missing fields',message:'Enter the recipient Wallet ID.',type:'warning'});return;}const idem='idem-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);const payload=isExt?{address: String(form.address||'').trim(),network:form.network,token:form.token,amount,idempotencyKey:idem}:{recipientWalletId:String(form.recipientWalletId).trim(),amount,idempotencyKey:idem};const d=await api(isExt?'/transfers/external':'/transfers/internal',payload,token);showAlert({title:'Success',message:d.message+' · '+d.reference,type:'success',autoClose:true});setForm(v=>({...v,amount:'',address:'',recipientWalletId:''}));setShowExternalQr(false);await refresh();}catch(e){showAlert({title:'Error',message:e.message,type:'error'})}finally{setSending(false)}};
  const navigateAdmin=p=>{window.history.pushState({},'',p);setRoute(p);};
  const startEdit=()=>{};const cancelEdit=()=>{};const deleteUser=()=>{};const addNetwork=()=>{};const adjust=()=>{};
  const scanned=raw=>{const p=parseQr(raw);if(p.kind==='internal'){setForm(v=>({...v,sendMode:'internal',recipientWalletId:p.walletId}));showAlert({title:'QR Detected',message:'mPLAY user QR detected. Confirm the wallet ID before sending.',type:'info'})}else{setForm(v=>({...v,sendMode:'external',address:p.address,network:p.network||v.network,token:p.token||v.token}));showAlert({title:'QR Detected',message:'External address QR detected.',type:'info'})}setScanner(false);setTab('send')};
  useEffect(()=>{if(!token)return;api('/networks',null,token).then(d=>setNetNames((d.networks||[]).map(n=>n.name))).catch(()=>setNetNames([]))},[token]);
  const NETWORK_FALLBACK=['Ethereum','BNB Smart Chain','Polygon','Arbitrum','Optimism','Base','Solana','Tron','Other'];
  const networkOptions=netNames&&netNames.length?netNames:NETWORK_FALLBACK;
  useEffect(()=>{if(netNames.length&&form.network&&!netNames.includes(form.network))setForm(v=>({...v,network:netNames[0]}));},[netNames]);
  if(!token||!user){
    const isReg=authMode==='register';
    return (
      <main className="auth">
        <div className="auth-decor" aria-hidden="true">
          <div className="shape shape-tl"></div>
          <div className="shape shape-br"></div>
          <div className="auth-dots"></div>
        </div>
        <div className="auth-card">
          <div className="auth-card-inner">
            <Logo />
            <div className="auth-head">
              <div className="auth-head-text">
                {isReg ? (
                  <>
                    <h1 className="auth-heading">Welcome to mPLAY</h1>
                    <p className="auth-subtitle">Sign in securely with your Google account to access your wallet.</p>
                  </>
                ) : (
                  <>
                    <h1 className="auth-heading">Welcome Back</h1>
                    <p className="auth-subtitle">Sign in to securely access your mPLAY Wallet.</p>
                  </>
                )}
              </div>
              <div className="auth-body">
                {isReg ? (
                  <>
                    <div className="form-field">
                      <label className="input-label">Name</label>
                      <div className="input-wrap"><UserIcon /><input type="text" value={form.name || ''} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} placeholder="Full name" autoComplete="name" /></div>
                    </div>
                    <div className="form-field">
                      <label className="input-label">Email</label>
                      <div className="input-wrap"><MailIcon /><input type="email" value={form.email || ''} onChange={e => setForm(v => ({ ...v, email: e.target.value }))} placeholder="name@gmail.com" autoComplete="email" /></div>
                    </div>
                    <div className="form-field">
                      <label className="input-label">Password</label>
                      <div className="input-wrap"><LockIcon /><input type="password" value={form.password || ''} onChange={e => setForm(v => ({ ...v, password: e.target.value }))} placeholder="At least 8 characters" autoComplete="new-password" /></div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="form-field">
                      <label className="input-label">Email</label>
                      <div className="input-wrap"><MailIcon /><input type="email" value={form.email || ''} onChange={e => setForm(v => ({ ...v, email: e.target.value }))} placeholder="name@gmail.com" autoComplete="email" /></div>
                    </div>
                    <div className="form-field">
                      <label className="input-label">Password</label>
                      <div className="input-wrap"><LockIcon /><input type={form.showPassword ? 'text' : 'password'} value={form.password || ''} onChange={e => setForm(v => ({ ...v, password: e.target.value }))} placeholder="Enter your password" autoComplete="current-password" /><button type="button" className="password-toggle" onClick={() => setForm(v => ({ ...v, showPassword: !v.showPassword }))}>{form.showPassword ? <EyeOffIcon /> : <EyeIcon />}</button></div>
                    </div>
                    
                  </>
                )}
              </div>
              <div className="auth-actions">
                <button className="btn-primary" onClick={isReg ? manualRegister : emailLogin} disabled={authLoading}>{authLoading ? (isReg ? 'Registering...' : 'Signing in...') : (isReg ? 'Register' : 'Login')}</button>
                <div className="auth-divider"><span>or</span></div>
                <div id="google-signin-button" className="google-wrap">{!import.meta.env.VITE_GOOGLE_CLIENT_ID && !isAdminLogin && <div className="warning">Google Sign-In is not configured yet.</div>}</div>
              </div>
            </div>
            <div className="auth-footer">
              {isReg ? (
                <>Already have an account? <a className="auth-footer-link" onClick={() => setAuthMode('login')}>Sign in</a></>
              ) : (
                <>"Don't have an account? <a className="auth-footer-link" onClick={() => setAuthMode('register')}>Register</a></>
              )}
            </div>
          </div>
        </div>
      </main>
    );
  }
  if(user.role==='admin'&&isAdminRoute)return <AdminApp user={user} token={token} onSignOut={adminSignOut}/>;
  return <div className="layout"><aside><Logo/><nav>{[['home','⌂','Overview'],['send','↗','Send'],['receive','↓','Receive'],['history','◷','Activity']].map(x=><button key={x[0]} className={tab===x[0]?'active':''} onClick={()=>setTab(x[0])}><span className="nav-icon">{x[1]}</span><span className="nav-label">{x[2]}</span></button>)}</nav>{user.role==='admin'&&<button className="admin-link" onClick={()=>navigateAdmin('/admin')}>🛡 Admin Panel</button>}<button className="logout" onClick={logout}>↪　Sign out</button></aside><main className="content"><header><div className="logo-side"><Logo/></div></header>
  {tab==='home'&&<><section className="hero"><div><span>Total balance</span><h1>{usd(totalUsd)} <small>USD</small></h1><div className="wallet-address-row" role="button" tabIndex={0} aria-label="Copy wallet address" onClick={copyWalletAddress} onKeyDown={(e)=>e.key==='Enter'&&copyWalletAddress()}><span>Wallet Address</span>{copied?(<span className="wallet-copied"><Check size={14} color="#FFFFFF" strokeWidth={2.5}/> Copied!</span>):(<Copy size={14} color="#FFFFFF" strokeWidth={2}/>)}</div></div><div className="hero-mark">m</div></section><div className="actions"><button onClick={()=>setTab('send')}>↗ Send</button><button onClick={()=>setTab('receive')}>↓ Receive</button><button onClick={()=>setTab('history')}>◷ Activity</button></div><h3>Assets</h3><div className="asset-list">{assetCards(assets)}</div></>}
  {tab==='send'&&<section className="panel"><div className="switch"><button className={form.sendMode!=='external'?'selected':''} onClick={()=>setForm(v=>({...v,sendMode:'internal'}))}>mPLAY user</button><button className={form.sendMode==='external'?'selected':''} onClick={()=>setForm(v=>({...v,sendMode:'external'}))}>External address</button></div><button className="scan-button" onClick={()=>setScanner(true)}>▦　Scan QR Code</button>{form.sendMode==='external'?<><label>Network</label><select value={form.network||'Ethereum'} onChange={update('network')}><option>Ethereum</option>{networkOptions.map(n=>n!=='Ethereum'?<option key={n}>{n}</option>:null)}</select><label>Recipient address</label><input value={form.address||''} placeholder="Paste or scan a wallet address" onChange={e=>setForm(v=>({...v,address:e.target.value.trim()}))}/>{addrCheck&&<div className={`addr-msg ${addrCheck.valid?'valid':!addrCheck.empty?'invalid':''}`}>{addrCheck.empty?'Please enter a recipient wallet address':addrCheck.valid?'✓ Valid wallet address':'Invalid address for selected network'}</div>}<label>Token</label><select value={form.token||'USDT'} onChange={update('token')}><option>USDT</option><option>USDC</option><option>ETH</option><option>BNB</option><option>Other</option></select>{form.address&&addrCheck?.valid&&<div className="qr-card"><QRCodeSVG value={externalPayload(form.network,form.token,form.address)} size={190} level="M" includeMargin/><b>External send QR</b><small>Scan with mPLAY to prefill this transfer.</small></div>}</>:<><label>mPLAY recipient Wallet ID</label><input value={form.recipientWalletId||''} placeholder="Scan QR or enter mplay_..." onChange={update('recipientWalletId')}/><p className="muted">Only registered mPLAY users can receive internal transfers.</p></>}<div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'2px'}}><label>Amount</label><button className="subtle-button" onClick={setMaxAmount} disabled={available<=0}>Max</button></div><input type="number" min="0" value={form.amount||''} placeholder="0.00" onChange={update('amount')}/><p className="muted">Fee: {Number(user.fee||0).toFixed(4)}</p><p className="muted">Available: $ <span>{Number(user.balance||0).toFixed(2)}</span></p><button className="primary" disabled={!canSend} onClick={send}>Confirm {form.sendMode==='external'?'Send':'internal transfer'}</button></section>}
  {tab==='receive'&&<section className="panel center receive-panel"><div className="qr-card"><QRCodeSVG value={internalPayload(user.walletId)} size={220} level="H" includeMargin/><b>mPLAY Receive QR</b><small>Scan with mPLAY Wallet to send an internal transfer.</small></div><h3>Your mPLAY Wallet ID</h3><code>{user.walletId}</code><div className="receive-actions"><button onClick={()=>navigator.clipboard?.writeText(user.walletId).then(()=>showAlert({title:'Copied',message:'Wallet ID copied to clipboard.',type:'success',autoClose:true}))}>Copy Wallet ID</button><button onClick={()=>{const svg=document.querySelector('.qr-card svg');if(!svg)return;const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='mplay-receive-qr.svg';a.click();URL.revokeObjectURL(url)}}>Download QR</button></div><p className="muted">This QR is for internal mPLAY transfers only.</p></section>}
  {tab==='history'&&<section className="panel">{tx.length?tx.map(t=><div className="tx" key={t.reference}><div><b>{t.type.replaceAll('_',' ')}</b><small>{new Date(t.createdAt).toLocaleString()} · {modeLabel(t.mode)}</small><small>{t.reference}</small>{t.network&&<small>{t.network} · {t.address}</small>}</div><strong>{t.amount} {t.token||'USD'}</strong><em>{t.status}</em></div>):<p className="muted">No transactions yet.</p>}</section>}
  </main>{scanner&&<Scanner onResult={scanned} onClose={()=>setScanner(false)}/>}</div>
}
function Logo(){return <div className="logo"><img src="/asset/mplay-logo.png" alt="mPLAY Wallet"/></div>}
function modeLabel(m){return m==='internal'?'Internal transfer':'External transfer'}
createRoot(document.getElementById('root')).render(<App/>);
