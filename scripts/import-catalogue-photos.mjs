// Import the previously downloaded, source-attributed catalogue assets into free Pages hosting.
// Usage: node scripts/import-catalogue-photos.mjs /path/to/waytoasia-r2-photos
import {readFile,writeFile,mkdir,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
const sourceDirectory=process.argv[2];
if(!sourceDirectory)throw new Error('Provide the directory containing meta.json and orig/*.jpg.');
const sourceMeta=JSON.parse(await readFile(path.join(sourceDirectory,'meta.json'),'utf8'));
const sourceFiles=['src/content/data.ts','src/content/tourPhotos.ts','src/layouts/BaseLayout.astro','src/pages/[locale]/about.astro','src/pages/[locale]/index.astro'];
const contents=await Promise.all(sourceFiles.map(file=>readFile(file,'utf8')));
const pattern=/https:\/\/images\.unsplash\.com\/(photo-[\w-]+)(?:\?[^\s"'`<>)]*)?/g;
let ids=[...new Set(contents.flatMap(content=>[...content.matchAll(pattern)].map(match=>match[1])))].sort();
if(!ids.length){const existing=JSON.parse(await readFile('src/content/catalogueImageVariants.json','utf8'));ids=[...new Set(Object.values(existing).map(image=>image.assetId))].sort();}
if(ids.length!==143)throw new Error(`Expected 143 source assets, received ${ids.length}. Check the source download inventory.`);
const destination='public/images/catalogue';await mkdir(destination,{recursive:true});
const images={};let complete=0;
for(const id of ids){
 const original=path.join(sourceDirectory,'orig',id+'.jpg');
 const metadata=await sharp(original).rotate().metadata();
 if(metadata.width<2200)throw new Error(`${id} requires an original at least 2200 pixels wide for the catalogue variant contract.`);
 const widths=[240,480,768,1200,1600,2200].filter(width=>width<metadata.width);
 widths.push(Math.min(metadata.width,2200));
 const variants=[];
 for(const width of [...new Set(widths)].sort((a,b)=>a-b)){
  const filename=`${id}-${width}.webp`;
  const info=await sharp(original).rotate().resize({width,withoutEnlargement:true}).webp({quality:78,effort:4}).toFile(path.join(destination,filename));
  variants.push({src:'/images/catalogue/'+filename,width:info.width,height:info.height});
 }
 const primary=variants.at(-1).src;
 images[primary]={assetId:id,source:sourceMeta[id]?.source||`https://images.unsplash.com/${id}`,variants};
 complete++;if(complete%25===0)console.log(`Optimized ${complete}/${ids.length}`);
}
for(const [index,file] of sourceFiles.entries())await writeFile(file,contents[index].replace(pattern,(_,id)=>Object.keys(images).find(src=>images[src].assetId===id)));
await writeFile('src/content/catalogueImageVariants.json',JSON.stringify(images,null,2)+'\n');
const files=await readdir(destination);const bytes=(await Promise.all(files.map(file=>stat(path.join(destination,file))))).reduce((sum,file)=>sum+file.size,0);
console.log(`Imported ${ids.length} photographs as ${files.length} WebP variants (${(bytes/1e6).toFixed(1)} MB).`);
