require('./driver.cjs')(async(p,shot,url)=>{
 await p.goto(new URL('build/debug.html',url).href)
 await p.click('#drive');await p.keyboard.down('w')
 console.log(await p.evaluate(async()=>{
 const history=[],{game,renderer}=test
 let start=performance.now(),last=start
 do{await new Promise(r=>requestAnimationFrame(r));history.push(performance.now()-last);last=performance.now()}while(last-start<4000)
 return [history.length/(last-start)*1000,history.slice(-5),renderer.info.render,game.car.position]
 }))
})
