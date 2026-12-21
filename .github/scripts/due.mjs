// Which country files are due for a refresh, the oldest first: node due.mjs <folder> <hours>. A file says in "updated" when it was last checked.
import { readFileSync } from 'node:fs';
const [folder, hours] = process.argv.slice(2);
const at = c => { try { return Date.parse(JSON.parse(readFileSync(folder + '/' + c + '.json', 'utf8')).updated) || 0; } catch { return 0; } };
console.log('us ca au sg ko zh ja tr en de es fr it pt nl pl ru ar'.split(' ').map(c => [at(c), c]).filter(x => Date.now() - x[0] > hours * 36e5)
  .sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' '));
