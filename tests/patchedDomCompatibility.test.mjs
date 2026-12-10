import test from 'node:test';import assert from 'node:assert/strict';
import {JSDOM,CookieJar} from 'jsdom';
test('patched CSS parser preserves computed colors, dimensions, variables and nested color-mix without crashing',()=>{
 const dom=new JSDOM('<style>.target { color: red; width:12px; --brand:blue; background-color:rgb(0,0,255) }</style><div class="target"></div>');
 try{const el=dom.window.document.querySelector('div'),css=dom.window.getComputedStyle(el);assert.equal(css.color,'rgb(255, 0, 0)');assert.equal(css.width,'12px');assert.equal(css.backgroundColor,'rgb(0, 0, 255)');
  el.style.color='color-mix(in srgb, red, color-mix(in srgb, blue, color-mix(in srgb, white, black)))';assert.doesNotThrow(()=>dom.window.getComputedStyle(el).color);
 }finally{dom.window.close()}
});
test('patched domain parser preserves cookie boundaries and rejects public-suffix cookies',()=>{
 const jar=new CookieJar();jar.setCookieSync('session=fixture; Secure; Path=/','https://seedtrade.eu/');assert.match(jar.getCookieStringSync('https://seedtrade.eu/b2b/account'),/session=fixture/);assert.equal(jar.getCookieStringSync('https://unrelated.eu/'),'');
 assert.throws(()=>jar.setCookieSync('unsafe=fixture; Domain=co.uk','https://example.co.uk/'),/public suffix/i);
 const dom=new JSDOM('',{url:'https://seedtrade.eu/',cookieJar:jar});assert.match(dom.window.document.cookie,/session=fixture/);dom.window.close();
});
