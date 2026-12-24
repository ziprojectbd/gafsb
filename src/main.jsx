import React,{useEffect,useState,useRef,useCallback} from 'react';
import {validateAddress} from '../shared/addressValidation.js';
import {createRoot} from 'react-dom/client';
import {QRCodeSVG} from 'qrcode.react';
import {Html5Qrcode} from 'html5-qrcode';
import './style.css';
import {Copy,Check,User,Globe,Camera,CameraOff,Flashlight,RotateCcw,Image,Upload,Loader2,X,CheckCircle,AlertCircle,ChevronDown,Zap,MoreHorizontal} from 'lucide-react';
import AdminApp from './admin/AdminApp';
import { showAlert, showConfirm } from './alert.jsx';

const api=async(path,body,token)=>{const r=await fetch('/api'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d};
const internalPayload=id=>`mplay://user/${id}`;
const externalPayload=(network,token,address)=>JSON.stringify({type:'mplay-external',network,token,address});
function parseQr(raw){const value=String(raw||'').trim();if(value.startsWith('mplay://user/'))return {kind:'internal',walletId:decodeURIComponent(value.slice('mplay://user/'.length))};try{const j=JSON.parse(value);if(j.type==='mplay-external'&&j.address)return {kind:'external',address:j.address,network:j.network,token:j.token};if(j.walletId)return {kind:'internal',walletId:j.walletId};if(j.address)return {kind:'external',address:j.address,network:j.network,token:j.token};}catch{}if(/^ethereum:/i.test(value)){const body=value.replace(/^ethereum:/i,'').split('@')[0].split('?')[0];return {kind:'external',address:body};}return {kind:'external',address:value};}

function Scanner({onResult,onClose,selectedNetwork,selectedToken}){
  const [tab,setTab]=useState('scan');
  const [status,setStatus]=useState('loading');
  const [error,setError]=useState('');
  const [qrError,setQrError]=useState('');
  const [cameras,setCameras]=useState([]);
  const [cameraIndex,setCameraIndex]=useState(0);
  const [torchSupported,setTorchSupported]=useState(false);
  const [torchOn,setTorchOn]=useState(false);
  const [uploadFile,setUploadFile]=useState(null);
  const [uploadError,setUploadError]=useState('');
  const scannerRef=useRef(null);
  const containerId='mplay-qr-scanner';
  const scannedRef=useRef(false);

  const CHAIN_MAP = {Ethereum:'EVM', 'BNB Smart Chain':'EVM', Polygon:'EVM', Arbitrum:'EVM', Optimism:'EVM', Base:'EVM', Solana:'Solana', Tron:'Tron', Other:'Other'};

  const validateAndEmit=useCallback((raw)=>{
    if(scannedRef.current) return;
    const p=parseQr(raw);
    if(p.kind==='external'){
      const netChain=CHAIN_MAP[p.network||selectedNetwork]||'Other';
      const check=validateAddress(p.address,p.network||selectedNetwork,netChain);
      if(!check.valid){
        setQrError(check.empty?'QR contains no wallet address':`Invalid address for ${p.network||selectedNetwork}`);
        return;
      }
    }
    scannedRef.current=true;
    setQrError('');
    setStatus('success');
    onResult({kind:p.kind,address:p.address,network:p.network,token:p.token,walletId:p.walletId,raw});
  },[onResult,selectedNetwork,selectedToken]);

  const handleQrSuccess=useCallback((text)=>{
    validateAndEmit(text);
  },[validateAndEmit]);

  const handleQrError=useCallback(()=>{},[]);

  const startCamera=useCallback(async(constraints)=>{
    if(scannerRef.current){try{await scannerRef.current.clear();}catch(e){}}
    const html5Qrcode=new Html5Qrcode(containerId);
    scannerRef.current=html5Qrcode;
    await html5Qrcode.start(constraints,{fps:10,qrbox:{width:320,height:320}},handleQrSuccess,handleQrError);
    try{setTorchSupported(!!html5Qrcode.getRunningTrackCapabilities().torch);}catch(e){}
    setStatus('scanning');
    setError('');
  },[handleQrSuccess,handleQrError]);

  const stopCamera=useCallback(async()=>{
    if(scannerRef.current){
      try{await scannerRef.current.stop();}catch(e){}
      try{await scannerRef.current.clear();}catch(e){}
      scannerRef.current=null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  },[]);

  const initCamera=useCallback(async()=>{
    setStatus('loading');
    setError('');
    setQrError('');
    try{
      const devices=await Html5Qrcode.getCameras();
      setCameras(devices);
      if(!devices||devices.length===0){
        setStatus('error');
        setError('No cameras found on this device.');
        return;
      }
      let backIndex=devices.findIndex(d=>/back|rear|environment|wide/i.test(d.label));
      if(backIndex===-1) backIndex=0;
      setCameraIndex(backIndex);
      try{
        await startCamera({facingMode:{ideal:'environment'}});
      }catch(e){
        await startCamera(devices[backIndex].id);
      }
    }catch(err){
      setStatus('error');
      setError('Camera permission is required. Please allow camera access in your browser settings and try again.');
    }
  },[startCamera]);

  const switchCamera=useCallback(async()=>{
    if(cameras.length<=1) return;
    const nextIndex=(cameraIndex+1)%cameras.length;
    setCameraIndex(nextIndex);
    setStatus('loading');
    try{
      await stopCamera();
      await startCamera(cameras[nextIndex].id);
    }catch(e){
      setStatus('error');
      setError('Unable to switch camera. Please try again.');
    }
  },[cameras,cameraIndex,startCamera,stopCamera]);

  const toggleTorch=useCallback(async()=>{
    if(!scannerRef.current||!torchSupported) return;
    try{
      await scannerRef.current.applyVideoConstraints({advanced:[{torch:!torchOn}]});
      setTorchOn(!torchOn);
    }catch(e){}
  },[torchOn,torchSupported]);

  useEffect(()=>{
    scannedRef.current=false;
    scannerRef.current=null;
    initCamera();
    return()=>{stopCamera();};
  },[initCamera,stopCamera]);

  const handleFileChange=async(e)=>{
    const file=e.target.files?.[0];
    if(!file) return;
    setUploadFile(file);
    setUploadError('');
    try{
      const html5Qrcode=new Html5Qrcode(containerId+'-upload');
      const result=await html5Qrcode.scanFile(file,true);
      html5Qrcode.clear();
      validateAndEmit(result);
    }catch(err){
      setUploadError('Could not decode a QR code from this image. Try a clearer photo.');
      setUploadFile(null);
    }
  };

  const handleTabChange=async(t)=>{
    if(t===tab) return;
    setTab(t);
    setQrError('');
    setUploadError('');
    setUploadFile(null);
    scannedRef.current=false;
    if(t==='scan'){
      setStatus('loading');
      const cam=cameras[cameraIndex];
      try{
        await stopCamera();
        if(cam) await startCamera(cam.id);
        else await initCamera();
      }catch(e){
        await initCamera();
      }
    }else{
      await stopCamera();
    }
  };

  const renderScannerTab=()=>{
    if(status==='loading'){
      return (
        <div className="scanner-loading">
          <Loader2 className="spin" size={40} color="#5b35ed"/>
          <p>Starting camera...</p>
          <small>Allow camera access when prompted</small>
        </div>
      );
    }
    if(status==='error'){
      return (
        <div className="scanner-error">
          <CameraOff size={48} color="#ef4444"/>
          <p>{error}</p>
          <button className="retry-btn" onClick={initCamera}>Try Again</button>
        </div>
      );
    }
    if(status==='success'){
      return (
        <div className="scanner-success">
          <CheckCircle size={48} color="#24B47E"/>
          <p>QR code detected</p>
        </div>
      );
    }
    return (
      <div className="scanner-camera-wrapper">
        <div id={containerId} className="scanner-canvas"/>
        <div className="scanner-overlay">
          <div className="corner top-left"/>
          <div className="corner top-right"/>
          <div className="corner bottom-left"/>
          <div className="corner bottom-right"/>
          <div className="scanning-line"/>
        </div>
        {qrError&&<div className="qr-error-banner"><AlertCircle size={18} color="#ef4444"/><span>{qrError}</span></div>}
        <div className="scanner-instruction-row">
          <p className="scanner-instruction">Position QR code inside the frame</p>
          <div className="scanner-controls">
            <button className={'control-btn'+(torchOn?' active':'')} onClick={toggleTorch} disabled={!torchSupported} aria-label={torchOn?'Turn off flashlight':'Turn on flashlight'}>
              <Flashlight size={20}/>
              <span>{torchOn?'On':'Off'}</span>
            </button>
            <button className="control-btn" onClick={switchCamera} disabled={cameras.length<=1} aria-label="Switch camera">
              <RotateCcw size={20}/>
              <span>Switch</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderUploadTab=()=>(
    <div className="upload-tab">
      <div className="upload-dropzone" onClick={()=>document.getElementById('qr-file-input')?.click()}>
        <input id="qr-file-input" type="file" accept="image/*" onChange={handleFileChange} style={{display:'none'}}/>
        <Upload size={48} color="#5b35ed"/>
        <p>Upload QR Code Image</p>
        <small>PNG, JPG up to 10MB</small>
        {uploadFile&&<p className="upload-filename">{uploadFile.name}</p>}
        {uploadError&&<p className="upload-error">{uploadError}</p>}
      </div>
    </div>
  );

  return(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="scanner-modal" onClick={e=>e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>Scan QR Code</h2>
            <p className="modal-subtitle">Scan an internal mPLAY or external wallet QR code</p>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close scanner">
            <X size={24} color="#777A9A"/>
          </button>
        </div>
        <div className="scanner-tabs">
          <button className={tab==='scan'?'active':''} onClick={()=>handleTabChange('scan')}>
            <Camera size={18} color={tab==='scan'?'#fff':'#777A9A'}/>
            <span>Scan QR</span>
          </button>
          <button className={tab==='upload'?'active':''} onClick={()=>handleTabChange('upload')}>
            <Image size={18} color={tab==='upload'?'#fff':'#777A9A'}/>
            <span>Upload Image</span>
          </button>
        </div>
        <div className="scanner-content">
          {tab==='scan'?renderScannerTab():renderUploadTab()}
        </div>
      </div>
    </div>
  );
}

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
const copyText=async(t)=>{try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}try{const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand('copy');document.body.removeChild(ta);return ok}catch(e){return false}};
const NETWORK_DATA={'Ethereum':{logo:'eth.svg',color:'#627EEA'},'BNB Smart Chain':{logo:'bnb.svg',color:'#F0B90B'},'Polygon':{logo:'pol.svg',color:'#8247E5'},'Arbitrum':{logo:'arbitrum.svg',color:'#12AAFF'},'Optimism':{logo:'optimism.svg',color:'#FF0420'},'Base':{logo:'base.svg',color:'#0052FF'},'Solana':{logo:'sol.svg',color:'#9945FF'},'Tron':{logo:'trx.svg',color:'#EC0928'}};
const NETWORK_LIST=['Ethereum','Arbitrum','BNB Smart Chain','Base','Optimism','Polygon','Solana','Tron'];

function NetworkList({value,onChange}){return <div className="network-list">{NETWORK_LIST.map(n=><button key={n} type="button" className={'network-row'+(value===n?' selected':'')} onClick={()=>onChange(n)}><img src={"/asset/"+NETWORK_DATA[n].logo} alt={n} width="24" height="24"/><span className="network-row-name">{n}</span>{value===n&&<Check size={16} color="#5129e8" strokeWidth={2.5}/>}</button>)}</div>}

function TxCard({t}){const [copiedField,setCopiedField]=useState('');
  const copyVal=async(v,f)=>{const ok=await copyText(v);if(ok){setCopiedField(f);setTimeout(()=>setCopiedField(''),2000)}};
  const isExt=t.mode==='external';const net=isExt?NETWORK_DATA[t.network]:null;
  const isRecv=t.type==='internal_received';
  const title=isExt?'External':(isRecv?'Internal Received':'Internal Sent');
  const status=String(t.status||'completed');
  const doneField=f=>copiedField===f;
  const copyBtn=(value,field,label)=><button className="tx-copy" aria-label={label} onClick={()=>copyVal(value,field)}>{doneField(field)?<Check size={13} color="#24B47E" strokeWidth={2.5}/>:<Copy size={13} color="#777A9A" strokeWidth={2}/>}</button>;
  return <div className="tx-card">
   <div className="tx-head">
    <div className="tx-title">
     {isExt?(net?<span className="tx-net-logo" style={{background:net.color+'1E'}}><img src={"/asset/"+net.logo} alt={t.network} width="18" height="18" loading="lazy"/></span>:<span className="tx-net-logo generic"><Globe size={16} color="#6b698a"/></span>):<span className="tx-arrow" aria-hidden="true">{isRecv?'↓':'↗'}</span>}
     <div><b>{title}</b><small>{isExt&&t.network?t.network+' · ':''}{new Date(t.createdAt).toLocaleString()}</small></div>
    </div>
    <div className="tx-right"><strong className={isRecv?'pos':''}>{isRecv?'+':'−'}{usd(t.amount)}<small>{t.token||'USD'}</small></strong><span className={'tx-badge '+(status==='completed'?'ok':'warn')}>{status==='completed'?'✓ Completed':status.replace(/^\w/,c=>c.toUpperCase())}</span></div>
   </div>
   {isExt?(t.address&&<div className="tx-field"><small>Recipient Wallet Address</small><div className="tx-val"><code>{t.address}</code>{copyBtn(t.address,'addr','Copy recipient address')}{copiedField==='addr'&&<em className="tx-copied">Copied!</em>}</div></div>):(t.reference&&<div className="tx-field"><small>Transaction ID</small><div className="tx-val"><code>{t.reference}</code>{copyBtn(t.reference,'ref','Copy transaction ID')}{copiedField==='ref'&&<em className="tx-copied">Copied!</em>}</div></div>)}
  </div>}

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
  const menuRef=useRef(null);const [profileMenu,setProfileMenu]=useState(false);
  useEffect(()=>{if(!profileMenu)return;const h=e=>{if(menuRef.current&&!menuRef.current.contains(e.target))setProfileMenu(false)};document.addEventListener('mousedown',h);document.addEventListener('touchstart',h);return()=>{document.removeEventListener('mousedown',h);document.removeEventListener('touchstart',h)}},[profileMenu]);
  useEffect(()=>{setProfileMenu(false)},[tab]);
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
  const goProfile=()=>{setProfileMenu(false);setTab('profile')};
  const confirmSignOut=async()=>{setProfileMenu(false);let ok=true;try{ok=await showConfirm({title:'Sign out?',message:'Are you sure you want to sign out of your wallet?',confirmText:'Sign Out',cancelText:'Cancel'})}catch(e){}if(ok)logout()};
  const adminSignOut=()=>{localStorage.removeItem('token');setToken('');setUser(null);window.history.replaceState({},'','/login/admin');setRoute('/login/admin');};
  const copyProfileId=async()=>{const ok=await copyText(user.walletId||'');if(ok){setCopiedId(true);setTimeout(()=>setCopiedId(false),2000)}};
  const [copied,setCopied]=useState(false);
  const [copiedId,setCopiedId]=useState(false);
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

  const scanned=(parsed)=>{
    if(parsed.kind==='internal'){
      setForm(v=>({...v,sendMode:'internal',recipientWalletId:parsed.walletId}));
      showAlert({title:'QR Detected',message:'mPLAY user QR detected. Confirm the wallet ID before sending.',type:'info'});
    }else{
      setForm(v=>({...v,sendMode:'external',address:parsed.address,network:parsed.network||v.network,token:parsed.token||v.token}));
      showAlert({title:'QR Detected',message:'External address QR detected.',type:'info'});
    }
    setScanner(false);
    setTab('send');
  };

  useEffect(()=>{if(!token)return;api('/networks',null,token).then(d=>setNetNames((d.networks||[]).map(n=>n.name))).catch(()=>setNetNames([]))},[token]);
  const NETWORK_FALLBACK=['Ethereum','Arbitrum','BNB Smart Chain','Base','Optimism','Polygon','Solana','Tron'];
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
  return <div className="layout"><aside><Logo/><nav>{[['home','⌂','Overview'],['send','↗','Send'],['receive','↓','Receive'],['history','◷','Activity']].map(x=><button key={x[0]} className={tab===x[0]?'active':''} onClick={()=>setTab(x[0])}><span className="nav-icon">{x[1]}</span><span className="nav-label">{x[2]}</span></button>)}</nav>{user.role==='admin'&&<button className="admin-link" onClick={()=>navigateAdmin('/admin')}>🛡 Admin Panel</button>}<button className="logout" onClick={logout}>↪　Sign out</button></aside><main className="content"><header><div className="logo-side"><Logo/></div>{tab==='home'&&<div className="profile-menu" ref={menuRef}><button className="profile-icon-btn" aria-label="Profile menu" aria-haspopup="menu" aria-expanded={profileMenu} onClick={()=>setProfileMenu(v=>!v)}><User size={24}/></button>{profileMenu&&<div className="profile-dropdown" role="menu"><button role="menuitem" onClick={goProfile}>Profile</button><button role="menuitem" onClick={confirmSignOut}>Sign Out</button></div>}</div>}</header>
  {tab==='home'&&<><section className="hero"><div><span>Total balance</span><h1>{usd(totalUsd)} <small>USD</small></h1><div className="wallet-address-row" role="button" tabIndex={0} aria-label="Copy wallet address" onClick={copyWalletAddress} onKeyDown={(e)=>e.key==='Enter'&&copyWalletAddress()}><span>Wallet Address</span>{copied?(<span className="wallet-copied"><Check size={14} color="#FFFFFF" strokeWidth={2.5}/> Copied!</span>):(<Copy size={14} color="#FFFFFF" strokeWidth={2}/>)}</div></div><div className="hero-mark">m</div></section><div className="actions"><button onClick={()=>setTab('send')}>↗ Send</button><button onClick={()=>setTab('receive')}>↓ Receive</button><button onClick={()=>setTab('history')}>◷ Activity</button></div><h3>Assets</h3><div className="asset-list">{assetCards(assets)}</div></>}
  {tab==='send'&&<section className="panel"><div className="switch"><button className={form.sendMode!=='external'?'selected':''} onClick={()=>setForm(v=>({...v,sendMode:'internal'}))}>mPLAY user</button><button className={form.sendMode==='external'?'selected':''} onClick={()=>setForm(v=>({...v,sendMode:'external'}))}>External address</button></div><button className="scan-button" onClick={()=>setScanner(true)}>▦　Scan QR Code</button>{form.sendMode==='external'?<><label>Network</label><NetworkList value={form.network} onChange={n=>setForm(v=>({...v,network:n}))}/><label>Recipient address</label><input value={form.address||''} placeholder="Paste or scan a wallet address" onChange={e=>setForm(v=>({...v,address:e.target.value.trim()}))}/>{addrCheck&&<div className={`addr-msg ${addrCheck.valid?'valid':!addrCheck.empty?'invalid':''}`}>{addrCheck.empty?'Please enter a recipient wallet address':addrCheck.valid?'✓ Valid wallet address':'Invalid address for selected network'}</div>}<label>Token</label><select value={form.token||'USDT'} onChange={update('token')}><option>USDT</option><option>USDC</option><option>ETH</option><option>BNB</option><option>Other</option></select>{form.address&&addrCheck?.valid&&<div className="qr-card"><QRCodeSVG value={externalPayload(form.network,form.token,form.address)} size={190} level="M" includeMargin/><b>External send QR</b><small>Scan with mPLAY to prefill this transfer.</small></div>}</>:<><label>mPLAY recipient Wallet ID</label><input value={form.recipientWalletId||''} placeholder="Scan QR or enter mplay_..." onChange={update('recipientWalletId')}/><p className="muted">Only registered mPLAY users can receive internal transfers.</p></>}<div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'2px'}}><label>Amount</label><button className="subtle-button" onClick={setMaxAmount} disabled={available<=0}>Max</button></div><input type="number" min="0" value={form.amount||''} placeholder="0.00" onChange={update('amount')}/><div style={{marginTop:'8px'}}><button className="primary" onClick={send} disabled={!canSend}>{sending?'Sending...':'Send'}</button></div></section>}
  {tab==='receive'&&<section className="panel center receive-panel"><div className="qr-card"><QRCodeSVG value={internalPayload(user.walletId)} size={220} level="H" includeMargin/><b>mPLAY Receive QR</b><small>Scan with mPLAY Wallet to send an internal transfer.</small></div><h3>Your mPLAY Wallet ID</h3><code>{user.walletId}</code><div className="receive-actions"><button onClick={()=>navigator.clipboard?.writeText(user.walletId).then(()=>showAlert({title:'Copied',message:'Wallet ID copied to clipboard.',type:'success',autoClose:true}))}>Copy Wallet ID</button><button onClick={()=>{const svg=document.querySelector('.qr-card svg');if(!svg)return;const blob=new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='mplay-receive-qr.svg';a.click();URL.revokeObjectURL(url)}}>Download QR</button></div><p className="muted">This QR is for internal mPLAY transfers only.</p></section>}
  {tab==='history'&&<section className="panel history-panel"><h3>Transaction History</h3><div className="tx-list">{tx.length?tx.map(t=><TxCard key={t.reference} t={t}/>):<p className="muted">No transactions yet.</p>}</div></section>}
  {tab==='profile'&&<section className="panel profile-page"><h3>Profile</h3><div className="profile-row"><span>Name</span><b>{user.name||'—'}</b></div><div className="profile-row"><span>Email</span><b>{user.email||'—'}</b></div><div className="profile-row"><span>Wallet ID</span><b>{user.walletId||'—'}</b>{user.walletId&&<button className="profile-id-copy" aria-label="Copy Wallet ID" onClick={copyProfileId}>{copiedId?<span className="profile-copied"><Check size={14} color="#24B47E" strokeWidth={2.5}/> Copied!</span>:<Copy size={14} color="#777A9A" strokeWidth={2}/>}</button>}</div></section>}
  </main>{scanner&&<Scanner onResult={scanned} onClose={()=>setScanner(false)} selectedNetwork={form.network} selectedToken={form.token}/>}</div>
}

function Logo(){return <div className="logo"><img src="/asset/mplay-logo.png" alt="mPLAY Wallet"/></div>}
function modeLabel(m){return m==='internal'?'Internal transfer':'External transfer'}
createRoot(document.getElementById('root')).render(<App/>);