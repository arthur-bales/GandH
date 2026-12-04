const { chromium } = require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage();
 await p.goto('file:///tmp/claude-0/s/697959656245/scratchpad/book/index.html');
 await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(3000);
 await p.pdf({path:'out.pdf',width:'297mm',height:'210mm',printBackground:true,preferCSSPageSize:true});
 await b.close();
})();
