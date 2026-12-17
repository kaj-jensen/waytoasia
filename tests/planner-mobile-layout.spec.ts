import {test,expect,type Page} from '@playwright/test';
import {createServer,request as httpRequest,type ServerResponse} from 'node:http';
import type {AddressInfo} from 'node:net';
import {plannerNames} from '../src/content/plannerCopy';

async function noClippedControls(page:Page,selector:string){
 expect(await page.locator(selector).evaluateAll(elements=>elements.every(element=>{
  const rect=element.getBoundingClientRect(),card=element.closest('.trip-planner,.planner-route-map')!.getBoundingClientRect();
  return rect.width>0&&rect.left>=card.left&&rect.right<=card.right+1&&element.scrollWidth<=element.clientWidth+1;
 }))).toBe(true);
}

for(const [locale,name] of Object.entries(plannerNames))test(`${locale}: narrow phone form uses the new name, circular steps and readable controls`,async({page})=>{
 await page.setViewportSize({width:320,height:844});
 await page.goto(`/${locale}/trip-planner/`);
 await page.locator('[data-analytics-decline]').click();
 await expect(page).toHaveTitle(`${name} — Way to Asia`);
 await page.locator('.header .menu').click();
 await expect(page.locator(`.header nav a[href="/${locale}/trip-planner"]`)).toHaveText(name);
 await page.locator('.header .menu').click();
 await expect(page.locator('.trip-planner .agent-mark').first()).toHaveText(`${name} · Way to Asia`);
 expect(await page.locator('.planner-steps button span').evaluateAll(elements=>elements.every(e=>{
  const rect=e.getBoundingClientRect();return rect.width>=26&&Math.abs(rect.width-rect.height)<1;
 }))).toBe(true);
 expect(await page.locator('.planner-step:not([hidden]) .planner-choices .choice').evaluateAll(elements=>elements.every(e=>e.getBoundingClientRect().height>=44))).toBe(true);
 expect(await page.locator('.planner-step:not([hidden]) .planner-choices input[type=checkbox]').evaluateAll(elements=>elements.every(e=>{
  const rect=e.getBoundingClientRect();return rect.width>=16&&rect.width<=22&&rect.height>=16&&rect.height<=22;
 }))).toBe(true);
 await noClippedControls(page,'.planner-step:not([hidden]) :is(.choice,.planner-starters button)');
 await page.locator('input[name=destinations][value=vietnam]').check();
 await page.locator('.trip-planner button[type=submit]').click();
 await page.locator('input[name=travelStartDate]').fill('2027-03-10');
 await page.locator('input[name=travelEndDate]').fill('2027-03-21');
 expect(await page.locator('.planner-step:not([hidden]) :is(input:not([type=range]),select)').evaluateAll(elements=>elements.every(e=>parseFloat(getComputedStyle(e).fontSize)>=16))).toBe(true);
 await noClippedControls(page,'.planner-step:not([hidden]) :is(input:not([type=range]),select)');
 await page.locator('.trip-planner button[type=submit]').click();
 await noClippedControls(page,'.planner-step:not([hidden]) :is(.choice,select,textarea,input:not([type=checkbox]))');
 expect(await page.locator('.journey-delivery input:not([type=checkbox])').evaluateAll(elements=>elements.every(e=>e.getBoundingClientRect().width>=e.closest('fieldset')!.clientWidth-34))).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

const vietnamRoute=[
 {days:'Dage 1–3',place:'Vietnam: Hanoi',coordinates:[105.8342,21.0278],onwardTravel:'Fly south.',mode:'flight'},
 {days:'Dage 4–5',place:'Vietnam: Hue',coordinates:[107.5909,16.4637],onwardTravel:'Train via Da Nang and local road transfer.',mode:'train'},
 {days:'Dage 6–8',place:'Vietnam: Hoi An',coordinates:[108.338,15.8794],onwardTravel:'Fly south with local transfers.',mode:'flight'},
 {days:'Dage 9–12',place:'Vietnam: Ho Chi Minh City og Mekong-deltaet',coordinates:[106.6297,10.8231],onwardTravel:'',mode:'private_transfer'},
].map((stop,i)=>({...stop,plan:'Explore this overnight base at a balanced pace.',focus:'Local food and history.',highlights:[],transferOptions:i<3?[{id:`leg-${i}`,mode:stop.mode,name:'Onward connection',description:stop.onwardTravel}]:[]}));

test('a genuinely streamed Danish route stays readable while details load, with separate real-map pins',async({page})=>{
 let response:ServerResponse|undefined;
 const server=createServer((request,res)=>{
  if(request.url!=='/api/trip-suggestion'){
   if(!request.url?.startsWith('/')||request.url.startsWith('//')||!['GET','HEAD'].includes(request.method??'')){res.writeHead(404);res.end();return;}
   // Only the path varies. A request can never replace the loopback host or port.
   const upstream=httpRequest({hostname:'127.0.0.1',port:4321,path:request.url,method:request.method},result=>{res.writeHead(result.statusCode??502,result.headers);result.pipe(res)});
   upstream.on('error',()=>{res.writeHead(502);res.end()});upstream.end();return;
  }
  request.resume();response=res;
  res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'});
  res.flushHeaders();
  res.write(JSON.stringify({type:'route',title:'Vietnam med plads til at opleve',route:vietnamRoute})+'\n');
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const port=(server.address() as AddressInfo).port,tiles:string[]=[];
 page.on('response',r=>{if(r.ok()&&/tiles\.openfreemap\.org\/.*(?:pbf|mvt)/.test(r.url()))tiles.push(r.url())});
 try{
  // Use a real same-origin stream: WebKit's request interception buffers open responses.
  await page.setViewportSize({width:390,height:844});
  await page.goto(`http://127.0.0.1:${port}/da/trip-planner/`);await page.locator('[data-analytics-decline]').click();
  await page.locator('input[name=destinations][value=vietnam]').check();await page.locator('.trip-planner button[type=submit]').click();
  await page.locator('input[name=travelStartDate]').fill('2027-03-10');await page.locator('input[name=travelEndDate]').fill('2027-03-21');
  await page.locator('.trip-planner button[type=submit]').click();await page.locator('input[name=interests][value=food]').check();
  await page.locator('.trip-planner button[type=submit]').click();
  const preview=page.locator('.loading-preview'),map=preview.locator('.planner-route-map');
  await expect(preview).toBeVisible();await expect(preview.locator('.loading-route>li')).toHaveCount(4);
  expect(await preview.locator('.loading-route>li>span').evaluateAll(elements=>elements.every(e=>e.getBoundingClientRect().width>=65&&getComputedStyle(e).borderRadius==='0px'))).toBe(true);
  await noClippedControls(page,'.loading-route>li');
  await map.scrollIntoViewIfNeeded();await expect(map).toHaveAttribute('data-status','ready',{timeout:30000});
  await expect.poll(()=>tiles.length,{timeout:15000}).toBeGreaterThan(0);
  await expect(map.locator('.planner-map-marker')).toHaveCount(4);
  const readablePins=()=>map.locator('.planner-map-canvas').evaluate(element=>{
   const canvas=element.getBoundingClientRect(),pins=[...element.querySelectorAll('.planner-map-marker')].map(e=>e.getBoundingClientRect());
   return pins.every((pin,i)=>pin.left>=canvas.left&&pin.right<=canvas.right&&pin.top>=canvas.top&&pin.bottom<=canvas.bottom&&pins.slice(i+1).every(other=>pin.right<=other.left||pin.left>=other.right||pin.bottom<=other.top||pin.top>=other.bottom));
  });
  await expect.poll(readablePins).toBe(true);
  await noClippedControls(page,'.loading-preview :is(.planner-map-stops button,.planner-map-note)');
  expect(await map.locator('.planner-map-note').evaluate(e=>({color:getComputedStyle(e).color,size:parseFloat(getComputedStyle(e).fontSize)}))).toEqual({color:'rgb(82, 99, 90)',size:13});
  await page.screenshot({path:'/tmp/wta-mobile-loading-da.png',fullPage:true});
  await page.setViewportSize({width:320,height:844});await expect.poll(readablePins).toBe(true);
  await noClippedControls(page,'.loading-preview :is(.planner-map-stops button,.planner-map-note)');
  await map.locator('.planner-map-stops button').nth(2).click();await expect(map.locator('.planner-map-stops button').nth(2)).toHaveAttribute('aria-pressed','true');
  await map.locator('.planner-map-stops button').first().click();await expect.poll(readablePins).toBe(true);
  await page.setViewportSize({width:900,height:800});await expect.poll(readablePins).toBe(true);
 }finally{
  response?.end();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));
 }
});
