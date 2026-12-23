export async function adminApi(path,{method='GET',body,token}={}){
  const headers={'Content-Type':'application/json'};
  if(token) headers.Authorization='Bearer '+token;
  const res=await fetch('/api'+path,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});
  let data=null;try{data=await res.json();}catch{}
  if(!res.ok){const e=new Error(data&&data.error?data.error:'Request failed');e.status=res.status;throw e;}
  return data;
}
