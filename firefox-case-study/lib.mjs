import { remote } from 'webdriverio';
export async function connect(extra={}) {
  const u = new URL(process.env.SPAWNDROID_WD_URL);
  return remote({protocol:u.protocol.replace(':',''),hostname:u.hostname,port:Number(u.port)||(u.protocol==='https:'?443:80),path:u.pathname,logLevel:'error',
    capabilities:{platformName:'Android','appium:automationName':'UiAutomator2','appium:udid':process.env.SPAWNDROID_UDID,'appium:appPackage':process.env.SPAWNDROID_APP_PACKAGE,'appium:noReset':true,'appium:newCommandTimeout':240,'appium:autoGrantPermissions':true,...extra}});
}
export async function dump(d,label){
  const x=await d.getPageSource();
  const els=[...x.matchAll(/<[^>]*?(?:text="([^"]*)"|content-desc="([^"]*)")[^>]*?>/g)];
  const out=[];
  for(const m of x.matchAll(/<(\S+) ([^>]*?)\/?>/g)){
    const a=m[2]; const g=k=>(a.match(new RegExp(' ?'+k+'="([^"]*)"'))||[])[1]||'';
    const t=g('text'),c=g('content-desc'),id=g('resource-id').replace(/^.*:id\//,''),cl=g('clickable')==='true';
    if(t||c||id&&cl) out.push(`${cl?'*':' '} ${m[1].split('.').pop()} id=${id} t=${t.slice(0,50)} d=${c}`);
  }
  console.log('--- '+label+' ('+await d.getCurrentActivity()+')\n'+out.join('\n'));
}
