import {useEffect,useRef,useState} from 'react'
import {useLanguage} from '../i18n/index.jsx'
import {languageHref} from '../i18n/languageState.mjs'
import {consentCopy} from './consentCopy.mjs'
import {initializeConsent,getConsent,subscribeConsent,saveConsent,setAnalyticsPage} from './analyticsPolicy.mjs'
import './analyticsConsent.css'

export function CookiePreferencesLink(){
 const {language}=useLanguage(),copy=consentCopy[language]||consentCopy.EN
 return <button type="button" className="cookie-preferences-link" onClick={event=>window.dispatchEvent(new CustomEvent('seedtrade-cookie-preferences',{detail:{trigger:event.currentTarget}}))}>{copy.title}</button>
}
export default function AnalyticsConsent({registration=false}){
 const {language}=useLanguage(),copy=consentCopy[language]||consentCopy.EN,[open,setOpen]=useState(false),heading=useRef(null),trigger=useRef(null)
 useEffect(()=>{
  const unsubscribe=subscribeConsent(p=>setOpen(!p));initializeConsent();setOpen(!getConsent())
  const show=event=>{trigger.current=event.detail?.trigger;setOpen(true);requestAnimationFrame(()=>heading.current?.focus())}
  window.addEventListener('seedtrade-cookie-preferences',show)
  return()=>{unsubscribe();window.removeEventListener('seedtrade-cookie-preferences',show)}
 },[])
 useEffect(()=>{if(registration)setAnalyticsPage('/b2b/register',language,true)},[registration,language])
 function choose(choice){saveConsent(choice);setOpen(false);trigger.current?.focus();trigger.current=null}
 if(!open)return null
 return <section className="analytics-consent" id="cookie-preferences" role="region" aria-labelledby="cookie-preferences-title">
  <div className="analytics-consent-copy"><h2 id="cookie-preferences-title" ref={heading} tabIndex={-1}>{copy.title}</h2><p>{copy.body}</p><a href={languageHref('/privacy#analytics-cookies',language)}>{copy.privacy}</a></div>
  <div className="analytics-consent-actions"><button type="button" onClick={()=>choose('denied')}>{copy.reject}</button><button type="button" onClick={()=>choose('granted')}>{copy.accept}</button></div>
 </section>
}
export function AnalyticsPrivacyDisclosure(){
 const {language}=useLanguage(),copy=consentCopy[language]||consentCopy.EN
 return <div className="analytics-privacy-update" lang={language.toLowerCase()}><p><strong>{copy.update}</strong></p>{copy.paragraphs.map((text,index)=><p key={index}>{text}</p>)}<p><a href="https://policies.google.com/privacy" rel="noreferrer">Google — Privacy</a> · <a href="https://privacy.google.com/businesses/processorterms/" rel="noreferrer">Google — Data processing terms</a></p><CookiePreferencesLink/></div>
}
