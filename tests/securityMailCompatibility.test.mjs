import test from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import {createRuntimeMail} from '../server/runtimeMail.mjs';
import {createB2bRegistrationMail,createB2bVerificationMailer} from '../server/b2b/verificationMailer.mjs';
import {companyDecisionEmail} from '../server/b2b/companyDecisionNotifications.mjs';
import {listingEmail} from '../server/b2b/listingNotifications.mjs';
import {validateRegistration} from '../server/networkInterest.mjs';

test('real patched Nodemailer compiles verification, reset, approval, rejection and listing mail in all five languages without SMTP',async()=>{
 const real=nodemailer.createTransport({streamTransport:true,buffer:true,disableFileAccess:true,disableUrlAccess:true});
 const compiled=[];
 const transport={async sendMail(message){
  assert.equal(message.disableFileAccess,true);assert.equal(message.disableUrlAccess,true);
  const result=await real.sendMail(message);compiled.push(result.message);
  assert.deepEqual(result.envelope.to,['synthetic@example.invalid']);
  return {accepted:result.envelope.to,rejected:[],pending:[]};
 }};
 const mailer=createB2bVerificationMailer({transport,from:'network@seedtrade.eu',origin:'https://seedtrade.eu'});
 for(const language of ['EN','DE','FR','ES','IT']){
  for(const method of ['sendVerification','sendPasswordReset'])await mailer[method]({email:'synthetic@example.invalid',token:'a'.repeat(64),userId:1,uiLanguage:language});
  for(const decision of ['VERIFIED','REJECTED'])await transport.sendMail(companyDecisionEmail({email:'synthetic@example.invalid',language,decision},{origin:'https://seedtrade.eu',from:'network@seedtrade.eu'}));
  for(const direction of ['OFFER','BUY_REQUEST'])await transport.sendMail(listingEmail({email:'synthetic@example.invalid',language,direction,offerId:1,product:'Synthetic seed',quantity:100,unit:'kg',simpleWorkflow:true},{origin:'https://seedtrade.eu',from:'network@seedtrade.eu'}));
 }
 assert.equal(compiled.length,30);for(const message of compiled)assert(message.length>100);real.close();
});
test('real patched Nodemailer rejects file/URL attachment and raw-message access in isolated compilation',async()=>{
 const transport=nodemailer.createTransport({streamTransport:true,buffer:true,disableFileAccess:true,disableUrlAccess:true});
 for(const options of [{attachments:[{path:'synthetic-do-not-open.txt'}]},{attachments:[{href:'http://127.0.0.1:9/synthetic'}]},{raw:{path:'synthetic-do-not-open.txt'}},{raw:{href:'http://127.0.0.1:9/synthetic'}}]){
  await assert.rejects(transport.sendMail({from:'synthetic@example.invalid',to:'receiver@example.invalid',text:'Synthetic test',...options}),/access|disabled|allowed/i);
 }
 transport.close();
});
test('SMTP authentication, TLS and timeout controls survive transport construction',()=>{
 const env={SEEDTRADE_RUNTIME_ENV:'production',SEEDTRADE_PUBLIC_ORIGIN:'https://seedtrade.eu',SEEDTRADE_MAIL_TRANSPORT:'smtp',B2B_PRODUCTION_RELEASE_APPROVED:'true',B2B_REGISTRATION_MAIL_TRANSPORT:'smtp',SMTP_HOST:'smtp.hostinger.com',SMTP_PORT:'465',SMTP_USER:'synthetic',SMTP_PASS:'synthetic-fixture',SMTP_FROM:'network@seedtrade.eu'};
 let options;createB2bRegistrationMail(env,o=>(options=o,{}));
 assert.equal(options.auth.user,'synthetic');assert.equal(options.secure,true);assert.equal(options.requireTLS,true);assert.equal(options.tls.rejectUnauthorized,true);assert.equal(options.tls.minVersion,'TLSv1.2');assert.equal(options.socketTimeout,5000);assert.equal(options.disableFileAccess,true);assert.equal(options.disableUrlAccess,true);
 createRuntimeMail({...env,SMTP_PORT:'587'},o=>(options=o,{}));assert.equal(options.secure,false);assert.equal(options.auth.pass,'synthetic-fixture');assert.equal(options.disableFileAccess,true);
});
test('untrusted form input cannot supply raw options, attachments, headers or nested recipients',()=>{
 const base={company:'Synthetic Company',email:'synthetic@example.invalid',role:'Buyer',country:'Lithuania'};
 assert(validateRegistration(base));
 for(const key of ['raw','attachments','headers','to'])assert.equal(validateRegistration({...base,[key]:'synthetic'}),null);
 assert.equal(validateRegistration({...base,email:['synthetic@example.invalid']}),null);
 assert.equal(validateRegistration({...base,email:'synthetic@example.invalid\r\nBcc:other@example.invalid'}),null);
 assert.equal(validateRegistration({...base,email:'a'.repeat(300)+'@example.invalid'}),null);
});
