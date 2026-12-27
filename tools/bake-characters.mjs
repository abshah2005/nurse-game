// Usage: node tools/bake-characters.mjs [name ...]
import fs from 'node:fs';
const all = ['matron', 'intern', 'grandpa', 'kid', 'bob', 'ivlady', 'frank'];
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
const { bakeCharacter } = await import('./bake.mjs');
for (const n of names) {
  const def = (await import(`./characters/${n}.mjs`)).default();
  const { glb, tris, ms } = await bakeCharacter(def);
  fs.writeFileSync(`assets/models/${n}.glb`, glb);
  console.log(`${n}: ${tris | 0} tris, ${(glb.length / 1024).toFixed(0)} KB, ${ms} ms`);
}
