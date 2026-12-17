import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>readFileSync('dist/'+path,'utf8')
const html=read('index.html')
 .replace(/<link rel="stylesheet"[^>]+href="\/([^"]+)">/,(_,path)=>'<style>'+read(path)+'</style>')
 .replace(/<script type="module"[^>]+src="\/([^"]+)"><\/script>/,(_,path)=>'<script type="module">'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>')
if(html.includes('src="/assets/')||!html.includes('<style>'))throw Error('Missing inline assets')
writeFileSync('activation.html',html)
