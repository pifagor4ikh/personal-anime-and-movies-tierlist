from pathlib import Path
import base64,re,sys

def uri(path, mime):
    return 'data:'+mime+';base64,'+base64.b64encode(Path(path).read_bytes()).decode()

s=Path('index.html').read_text(encoding='utf8')
css=Path('board.css').read_text(encoding='utf8').replace('./fonts/manrope.ttf',uri('fonts/manrope.ttf','font/ttf'))
css='/* '+Path('fonts/OFL.txt').read_text(encoding='utf8')+' */\n'+css
s=re.sub(r'<link rel="stylesheet" href="./board.css[^"]*">',lambda m:'<style>'+css+'</style>',s)
s=re.sub(r'src="./(art/\w+.svg)"',lambda m:'src="'+uri(m[1],'image/svg+xml')+'"',s)
s=re.sub(r'<script src="./(\w+.js)[^"]*"></script>',lambda m:'<script>\n'+Path(m[1]).read_text(encoding='utf8')+'\n</script>',s)
s=re.sub(r'<script type="module" src="./account.js[^"]*"></script>','',s)
s=s.replace('</header>','</header><p style="text-align:center;font-size:13px">Локальная версия · Перед переносом файла сохрани резервную копию. <a style="color:#ceffa1" href="https://pmtier.web.app/" target="_blank" rel="noopener noreferrer">Открыть сайт с облаком ↗</a></p>')
assert 'src="./' not in s
Path(sys.argv[1]).write_text(s,encoding='utf8')
