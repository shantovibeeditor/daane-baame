// Makes the picture that shows up when the link is shared. Usage: node test/share.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }), p = await b.newPage();
await p.setViewport({ width: 1200, height: 630 }); await p.goto('http://localhost:5200/?debug'); await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => { document.querySelector('.panel').style.display = 'none'; const l = document.querySelector('.logo'); l.style.top = '18px'; const st = db.stage, f = st.frame.bind(st); st.frame = dt => { st.dist = 6.6; f(dt); }; }); await new Promise(r => setTimeout(r, 2600)); await p.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 84 }); await b.close();
