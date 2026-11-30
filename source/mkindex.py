import sys
mods=sys.argv[1].split(',')
html=f'''<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Критични контроли ЗБР</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<header class="top"><b>Холсим България · ЗБР</b><span class="sub" id="crumb">Критични контроли</span><span class="sp"></span><button id="home" type="button">Всички теми</button></header>
<div class="bar"><i id="prog" style="width:0"></i></div>
<div id="app"></div>
<div class="foot" id="foot" hidden></div>
<script src="config.js"></script>
{chr(10).join(f'<script src="modules/{m}.js"></script>' for m in mods)}
<script src="app.js"></script>
</body>
</html>
'''
open('index.html','w').write(html)
