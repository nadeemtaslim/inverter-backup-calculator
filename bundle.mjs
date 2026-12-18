// Optional single-file edition for use on a phone or USB drive.
import { readFileSync, writeFileSync } from 'node:fs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const page = read('index.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + read('styles.css') + '</style>')
  .replace('<script src="calculator.js"></script>', () => '<script>\n' + read('calculator.js') + '</script>')
  .replace('<script src="app.js"></script>', () => '<script>\n' + read('app.js') + '</script>');
writeFileSync('Backup-Planner.html', page + '\n<!--\n' + read('LICENSE') + '-->\n');
