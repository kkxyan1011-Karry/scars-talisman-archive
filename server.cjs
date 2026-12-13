const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
};

const server = http.createServer(async (req, res) => {
  let clean;
  try {
    clean = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const file = path.resolve(root, '.' + clean);
  const target = clean === '/' ? path.join(root, 'index.html') : file;
  const stat = target.startsWith(root + path.sep) && await fs.promises.stat(target).catch(() => null);
  if (!stat?.isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }

  const type = types[path.extname(target).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Content-Length': stat.size };
  let status = 200;
  let options;
  if (type === 'video/mp4') {
    headers['Accept-Ranges'] = 'bytes';
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size }).end();
        return;
      }
      status = 206;
      options = { start, end };
      headers['Content-Length'] = end - start + 1;
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
    }
  }

  res.writeHead(status, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(target, options);
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port ' + port + ' is already in use.' : error);
  process.exitCode = 1;
});
server.listen(port, host, () => console.log('http://' + host + ':' + port + '/'));
