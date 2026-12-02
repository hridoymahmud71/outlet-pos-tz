// tsc does not copy non-TS files; the API docs are YAML next to each module.
const fs = require('fs');
const path = require('path');

const from = path.resolve(__dirname, '..', 'src', 'modules');
const to = path.resolve(__dirname, '..', 'dist', 'modules');

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });

let copied = 0;
for (const file of walk(from).filter((f) => f.endsWith('.swagger.yaml'))) {
  const target = path.join(to, path.relative(from, file));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(file, target);
  copied += 1;
}
console.log(`Copied ${copied} swagger file(s) to dist/modules`);
