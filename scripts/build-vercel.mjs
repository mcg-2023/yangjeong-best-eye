import {mkdir,cp,readFile,writeFile} from 'node:fs/promises';
import {buildEditorAssets} from './build-editor.mjs';

await buildEditorAssets();

await mkdir('dist/vercel',{recursive:true});
await cp('public/assets','dist/vercel/assets',{recursive:true});
const fonts='node_modules/pretendard/dist/web/variable';
await cp(fonts+'/woff2-dynamic-subset','dist/vercel/assets/pretendard-1.3.9',{recursive:true});
const subsets=(await readFile(fonts+'/pretendardvariable-dynamic-subset.css','utf8'))
  .replaceAll('./woff2-dynamic-subset/','/assets/pretendard-1.3.9/');
const style=await readFile('src/style.css','utf8');
await writeFile('dist/vercel/style.css',style.replace(/@font-face\s*\{[^}]*\}/,()=>subsets));
await cp('src/client.js','dist/vercel/client.js');
await cp('packages/page-manager/src/admin.css','dist/vercel/admin.css');
await cp('packages/page-manager/src/admin-client.js','dist/vercel/admin.js');
await cp('.generated/editor-assets/editor.js','dist/vercel/rich-editor.js');
await cp('.generated/editor-assets/editor.css','dist/vercel/rich-editor.css');
console.log('Vercel assets ready. Dynamic pages use api/index.js; posts use Supabase.');

await cp('.generated/editor-assets','dist/vercel/page-manager',{recursive:true});
