import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const loaderCode = `
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const rootDir = ${JSON.stringify(process.cwd())};

export async function resolve(specifier, context, nextResolve) {
  let targetPath = null;

  if (specifier.startsWith('@/')) {
    targetPath = path.join(rootDir, 'src', specifier.slice(2));
  } else if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL &&
    !specifier.endsWith('.js') &&
    !specifier.endsWith('.mjs') &&
    !specifier.endsWith('.ts')
  ) {
    const parentPath = fileURLToPath(context.parentURL);
    targetPath = path.resolve(path.dirname(parentPath), specifier);
  }

  if (targetPath) {
    for (const candidate of [targetPath + '.ts', targetPath + '.tsx', path.join(targetPath, 'index.ts'), targetPath]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
  }

  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString('base64')}`, pathToFileURL('./'));
