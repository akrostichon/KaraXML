import { relative } from 'node:path';

export default async function* coverage(events) {
  for await (const { type, data } of events) {
    if (type !== 'test:coverage') continue;
    const groups = new Map();
    for (const file of data.summary.files) {
      const component = relative(process.cwd(), file.path).split(/[\\/]/).slice(0, 2).join('/');
      for (const name of [component, 'Total']) {
        if (!groups.has(name)) groups.set(name, {});
        const counts = groups.get(name);
        for (const key of [
          'totalLineCount',
          'coveredLineCount',
          'totalBranchCount',
          'coveredBranchCount',
          'totalFunctionCount',
          'coveredFunctionCount',
        ])
          counts[key] = (counts[key] ?? 0) + file[key];
      }
    }
    yield '## Node coverage (%)\n\n| Component | Lines | Branches | Functions |\n| --- | ---: | ---: | ---: |\n';
    for (const [name, counts] of [...groups].sort(
      ([a], [b]) => Number(a === 'Total') - Number(b === 'Total'),
    )) {
      const values = ['Line', 'Branch', 'Function'].map((metric) => {
        const total = counts['total' + metric + 'Count'];
        return total ? ((100 * counts['covered' + metric + 'Count']) / total).toFixed(2) : '—';
      });
      yield '| ' + name + ' | ' + values.join(' | ') + ' |\n';
    }
  }
}
