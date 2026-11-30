// Operator-only maintenance notification using the existing SMTP identity.
import {createRequire} from 'node:module';
const require=createRequire('/opt/seedtrade-production/current/api/package.json');
const nodemailer=require('nodemailer');
let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>100000)throw Error('ALERT_TOO_LARGE')}
const {text}=JSON.parse(input);
if(typeof text!=='string'||text.length>64000)throw Error('INVALID_ALERT');
const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASS,SMTP_FROM}=process.env;
if(![SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASS,SMTP_FROM].every(Boolean)||!['465','587'].includes(SMTP_PORT))throw Error('SMTP_CONFIGURATION_REQUIRED');
const transport=nodemailer.createTransport({host:SMTP_HOST,port:Number(SMTP_PORT),secure:SMTP_PORT==='465',requireTLS:true,
 auth:{user:SMTP_USER,pass:SMTP_PASS},tls:{minVersion:'TLSv1.2',servername:SMTP_HOST,rejectUnauthorized:true},
 connectionTimeout:3000,greetingTimeout:3000,socketTimeout:8000,disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false});
let phase='VERIFY';
try{
 await transport.verify();phase='SEND';
 const result=await transport.sendMail({from:SMTP_FROM,to:'info@seedtrade.eu',subject:'SEEDTRADE.EU dependency security maintenance',text,disableFileAccess:true,disableUrlAccess:true});
 if(result.accepted?.length!==1||result.accepted[0].toLowerCase()!=='info@seedtrade.eu'||result.rejected?.length||result.pending?.length)throw Error('SMTP_OUTCOME_UNKNOWN');
 console.log('OPERATOR_ALERT_ACCEPTED');
}catch(error){console.error(JSON.stringify({status:phase==='VERIFY'?'OPERATOR_ALERT_NOT_SUBMITTED':'OPERATOR_ALERT_OUTCOME_UNKNOWN',phase,code:error.code??'UNKNOWN',responseCode:Number.isInteger(error.responseCode)?error.responseCode:null}));process.exitCode=1}finally{transport.close()}
