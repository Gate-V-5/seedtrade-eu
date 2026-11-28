import {useEffect,useState} from 'react'
import {useLanguage,useT} from './i18n/index.jsx'
import {languageHref} from './i18n/languageState.mjs'
import {b2bFetch} from './b2b/apiFetch.mjs'

// Reuse the account's capability-gated, server-verified session lookup.
// Keep only navigation state; never persist a session or credential here.
export default function HeroMemberLink(){
 const {language}=useLanguage(),t=useT(),[member,setMember]=useState(null)
 useEffect(()=>{
  let active=true
  b2bFetch('/api/b2b/v1/status').then(async r=>r.ok?r.json():{}).then(async status=>{
   if(status.memberSignInAvailable!==true)return
   const response=await b2bFetch('/api/b2b/v1/session')
   if(response.ok){const session=await response.json();if(active)setMember(!!session.user)}
   else if(response.status===401&&active)setMember(false)
  }).catch(()=>{})
  return()=>{active=false}
 },[])
 const destination=member===false?'/b2b/register':'/b2b/account'
 const label=member===false?'Join our B2B network — Free registration →':member===true?'Open your member account →':'Member access'
 return <a className="hero-member-link" href={languageHref(destination,language)}>{t(label)}</a>
}
