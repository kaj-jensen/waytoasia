// Preserve the supplied photographs and generate lighter Pages-hosted variants.
import sharp from 'sharp';
const photographs=[['vietnam-boat',2448],['thailand-temple',2536]];
for(const [name,originalWidth] of photographs){
 const source=`public/images/destinations/${name}-${originalWidth}.jpg`;
 const {width:sourceWidth}=await sharp(source).metadata();
 if(!sourceWidth)throw new Error(`Missing image width: ${source}`);
 const widths=[...new Set([480,768,1200].filter(width=>width<sourceWidth).concat(sourceWidth))];
 for(const width of widths){
  const info=await sharp(source).rotate().resize({width,withoutEnlargement:true}).webp({quality:72,effort:5}).toFile(`public/images/destinations/${name}-${width}.webp`);
  console.log(`${name} ${info.width}px: ${(info.size/1024).toFixed(1)} KiB`);
 }
}
