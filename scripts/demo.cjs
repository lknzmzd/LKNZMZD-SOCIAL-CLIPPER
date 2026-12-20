const fs = require('node:fs');
const out = process.argv[2] || 'demo.html';
const src = 'extensions/chrome/';
const read = (f) => fs.readFileSync(src + f, 'utf8');
let html = read('index.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>' + read('styles.css') + '</style>')
  .replace('<script src="app.js">', '<script src="demo-data.js"></script><script src="app.js">')
  .replace(
    /<script src="(.*?)"><\/script>/g,
    (_, name) =>
      '<script>\n' +
      (name === 'demo-data.js'
        ? fs.readFileSync('scripts/' + name, 'utf8')
        : ['capture.js', 'manager.js'].includes(name)
          ? ''
          : read(name)
      ).replace(/<\/script/gi, '<\\/script') +
      '\n</script>',
  )
  .replace(
    /assets\/[a-zA-Z0-9]+\.(webp|png|woff2)/g,
    (file, ext) =>
      'data:' +
      (ext === 'woff2' ? 'font/' : 'image/') +
      ext +
      ';base64,' +
      fs.readFileSync(src + file).toString('base64'),
  )
  .replace('<title>Social Clipper', '<title>Demo · Social Clipper');
html = html.replace(
  '</head>',
  '<!--\n' +
    ['Inter', 'Lucide'].map((k) => read('assets/' + k + '-LICENSE.txt').replaceAll('--', '—')).join('\n') +
    '\n--></head>',
);
fs.writeFileSync(out, html);
