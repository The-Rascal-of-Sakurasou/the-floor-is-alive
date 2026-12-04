const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = process.cwd();
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8' };
const server = http.createServer((req,res)=>{
  const requested = decodeURIComponent(new URL(req.url,'http://localhost').pathname);\n  const pathname = requested === '/' ? '/index.html' : requested;
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep) && file !== path.join(root,'index.html')) { res.writeHead(403).end(); return; }
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404).end('Not found');return;}
    res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(data);
  });
});

(async()=>{
  let browser;
  try {
    await new Promise(resolve=>server.listen(4173,'127.0.0.1',resolve));
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const pageErrors=[];
    page.on('pageerror',e=>pageErrors.push(e.message));
    await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
    const colors=await page.evaluate(()=>({
      background:getComputedStyle(document.body).backgroundColor,
      title:getComputedStyle(document.querySelector('h1')).color,
      canvas:!!document.querySelector('#game-canvas')?.getContext('2d')
    }));
    if(colors.background!=='rgb(5, 7, 11)')throw new Error('Expected black page background; got '+colors.background);
    if(colors.title!=='rgb(29, 161, 242)')throw new Error('Expected Twitter-blue title; got '+colors.title);
    if(!colors.canvas)throw new Error('Canvas context was not created');
    await page.locator('#start-button').click();
    if(await page.locator('#start-screen').isVisible())throw new Error('Start screen did not close');
    await page.waitForTimeout(1400);
    const distance=await page.locator('#distance').innerText();
    if(!/^[1-9]\d*m$/.test(distance))throw new Error('Distance did not advance after starting: '+distance);
    await page.locator('#pause-button').click();
    if(!(await page.locator('#pause-screen').isVisible()))throw new Error('Pause screen did not open');
    await page.locator('#resume-button').click();
    if(await page.locator('#pause-screen').isVisible())throw new Error('Resume did not close pause screen');
    if(pageErrors.length)throw new Error('Browser runtime errors: '+pageErrors.join(' | '));

    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await mobile.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
    await mobile.locator('#start-button').click();
    if(!(await mobile.locator('#left-button').isVisible())||!(await mobile.locator('#jump-button').isVisible()))throw new Error('Mobile touch controls are not visible');
    await mobile.locator('#jump-button').tap();
    console.log('PASS: black/Twitter-blue theme, canvas initialization, start, distance progression, pause/resume, mobile controls, jump input.');
  } catch(error) {
    console.error('FAIL:',error);
    process.exitCode=1;
  } finally {
    if(browser)await browser.close();
    server.close();
  }
})();
