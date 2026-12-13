import { execFileSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { build } from 'esbuild';

const output = '_site';
const version = (process.env.CF_PAGES_COMMIT_SHA ||
  execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim()).slice(0, 12);
await mkdir(output, {recursive: true});
const entryPoints = (await readdir('.', {withFileTypes: true}))
  .filter(file => file.isFile() && /\.(?:css|js)$/.test(file.name))
  .map(file => './' + file.name);
await build({entryPoints, outdir: output, minifyWhitespace: true});
await cp('assets', output + '/assets', {
  recursive: true,
  filter: source => !/\.(?:mp4|mov|webm)$/i.test(source),
});
const html = await readFile('index.html', 'utf8');
await writeFile(output + '/index.html', html.replace(/((?:src|href)="[a-z0-9.-]+\.(?:css|js))"/gi,
  (_, resource) => resource + '?v=' + version + '"'));
for (const file of await readdir(output, {recursive: true, withFileTypes: true})) {
  if (file.isFile() && (await stat(file.parentPath + '/' + file.name)).size > 25 * 1024 * 1024) {
    throw new Error('Cloudflare Pages asset exceeds 25 MiB: ' + file.name);
  }
}
