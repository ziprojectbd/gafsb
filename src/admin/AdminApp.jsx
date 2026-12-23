import React,{useEffect,useState,useCallback} from 'react';
import { LayoutDashboard, Users, Network, ArrowLeftRight, Percent, Settings, LogOut, Menu, X } from 'lucide-react';
import { Avatar } from './ui.jsx';
import './admin.css';
import Dashboard from './pages/Dashboard';
import UsersPage from './pages/Users';
import NetworksPage from './pages/Networks';
import TransactionsPage from './pages/Transactions';
import FeesPage from './pages/Fees';
import SettingsPage from './pages/Settings';

const PAGES=[
  {key:'overview',label:'Overview',icon:<LayoutDashboard size={18}/>,path:'/admin'},
  {key:'users',label:'Users',icon:<Users size={18}/>,path:'/admin/users'},
  {key:'networks',label:'Networks',icon:<Network size={18}/>,path:'/admin/networks'},
  {key:'transactions',label:'Transactions',icon:<ArrowLeftRight size={18}/>,path:'/admin/transactions'},
  {key:'fees',label:'Fee Management',icon:<Percent size={18}/>,path:'/admin/fees'},
  {key:'settings',label:'Settings',icon:<Settings size={18}/>,path:'/admin/settings'}
];

const titleMap={overview:'Overview',users:'Users',networks:'Networks',transactions:'Transactions',fees:'Fee Management',settings:'Settings'};

export default function AdminApp({user,token,onSignOut}){
  const [path,setPath]=useState(window.location.pathname);
  const [collapsed,setCollapsed]=useState(()=>localStorage.getItem('adm-collapsed')==='1');
  const [drawer,setDrawer]=useState(false);
  useEffect(()=>{localStorage.setItem('adm-collapsed',collapsed?'1':'0')},[collapsed]);
  useEffect(()=>{const h=()=>setPath(window.location.pathname);window.addEventListener('popstate',h);return()=>window.removeEventListener('popstate',h)},[]);
  const navigate=useCallback((p)=>{window.history.pushState({},'',p);setPath(p);setDrawer(false);},[]);
  const routeKey=useCallback((p)=>{const b=p.split('?')[0];for(const pg of PAGES)if(b===pg.path)return pg.key;return 'overview';},[]);
  const key=routeKey(path);
  const Page={overview:Dashboard,users:UsersPage,networks:NetworksPage,transactions:TransactionsPage,fees:FeesPage,settings:SettingsPage}[key];
  const activeCls=useCallback((p)=>key===routeKey(p)?'active':'',[key]);
  useEffect(()=>{document.title='mPLAY Admin · '+titleMap[key]},[key]);
  return (
    <div className="adm-shell">
        <div className={"adm-drawer-overlay"+(drawer?' open':'')} onClick={()=>setDrawer(false)}/>
        <aside className={"adm-sidebar"+(collapsed?' collapsed':'')+(drawer?' open':'')}>
          <div className="adm-logo-row">
            <img src="/asset/mplay-logo.png" alt="mPLAY"/>
            <span className="adm-logo-text">mPLAY Admin</span>
          </div>
          <nav className="adm-nav">
            {PAGES.map(pg=>(<button key={pg.key} className={"adm-item "+activeCls(pg.path)} onClick={()=>navigate(pg.path)} title={collapsed?pg.label:undefined}>{pg.icon}<span>{pg.label}</span></button>))}
          </nav>
          <div className="adm-footer">
            <div className="adm-profile" title={user&&user.name}>
              <Avatar src={user&&user.avatar?user.avatar:undefined} name={user&&user.name||'Admin'}/>
              <div style={{minWidth:0}}>
                <div className="adm-profile-name">{user&&user.name||'Administrator'}</div>
                <div className="adm-profile-email">{user&&user.email||''}</div>
              </div>
            </div>
            <button className="adm-signout" onClick={onSignOut}><LogOut size={16}/><span>Sign Out</span></button>
          </div>
        </aside>
        <div className={"adm-main"+(collapsed?' collapsed':'')}>
          <div className="adm-topbar">
            <button className="adm-hamburger" onClick={()=>setDrawer(!drawer)}><Menu size={18}/></button>
            <div style={{fontSize:17,fontWeight:700,color:'#111827'}}>mPLAY Admin</div>
            <div style={{marginLeft:'auto'}}><button className="adm-icon-btn" onClick={onSignOut} title="Sign out"><X size={16}/></button></div>
          </div>
          <div className="adm-page"><Page user={user} token={token} navigate={navigate} path={path} key={key}/></div>
        </div>
      </div>
    );
}
