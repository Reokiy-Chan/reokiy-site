// bakes the world dot map (Natural Earth 50m countries, world-atlas) to SVG, one path per country
// run: node scripts/bake-map.mjs   (writes public/admin/map-*.svg + app/(console)/admin/lib/map-proj.json)
import fs from 'fs'
import { geoNaturalEarth1, geoContains, geoBounds, geoPath, geoGraticule } from 'd3-geo'
import { feature, mesh } from 'topojson-client'

const OUT = 'public/admin'
const PROJ_OUT = 'app/(console)/admin/lib/map-proj.json'
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'))

// ISO 3166-1 numeric -> alpha-2, for every id in countries-50m.json (ids missing from the atlas are skipped)
const ISO = Object.fromEntries(`004 af,008 al,010 aq,012 dz,016 as,020 ad,024 ao,028 ag,031 az,032 ar,036 au,040 at,044 bs,048 bh,050 bd,051 am,052 bb,056 be,060 bm,064 bt,068 bo,070 ba,072 bw,076 br,084 bz,086 io,090 sb,092 vg,096 bn,100 bg,104 mm,108 bi,112 by,116 kh,120 cm,124 ca,132 cv,136 ky,140 cf,144 lk,148 td,152 cl,156 cn,158 tw,170 co,174 km,178 cg,180 cd,184 ck,188 cr,191 hr,192 cu,196 cy,203 cz,204 bj,208 dk,212 dm,214 do,218 ec,222 sv,226 gq,231 et,232 er,233 ee,234 fo,238 fk,239 gs,242 fj,246 fi,248 ax,250 fr,258 pf,260 tf,262 dj,266 ga,268 ge,270 gm,275 ps,276 de,288 gh,296 ki,300 gr,304 gl,308 gd,316 gu,320 gt,324 gn,328 gy,332 ht,334 hm,336 va,340 hn,344 hk,348 hu,352 is,356 in,360 id,364 ir,368 iq,372 ie,376 il,380 it,384 ci,388 jm,392 jp,398 kz,400 jo,404 ke,408 kp,410 kr,414 kw,417 kg,418 la,422 lb,426 ls,428 lv,430 lr,434 ly,438 li,440 lt,442 lu,446 mo,450 mg,454 mw,458 my,462 mv,466 ml,470 mt,478 mr,480 mu,484 mx,492 mc,496 mn,498 md,499 me,500 ms,504 ma,508 mz,512 om,516 na,520 nr,524 np,528 nl,531 cw,533 aw,534 sx,540 nc,548 vu,554 nz,558 ni,562 ne,566 ng,570 nu,574 nf,578 no,580 mp,583 fm,584 mh,585 pw,586 pk,591 pa,598 pg,600 py,604 pe,608 ph,612 pn,616 pl,620 pt,624 gw,626 tl,630 pr,634 qa,642 ro,643 ru,646 rw,652 bl,654 sh,659 kn,660 ai,662 lc,663 mf,666 pm,670 vc,674 sm,678 st,682 sa,686 sn,688 rs,690 sc,694 sl,702 sg,703 sk,704 vn,705 si,706 so,710 za,716 zw,724 es,728 ss,729 sd,732 eh,740 sr,748 sz,752 se,756 ch,760 sy,762 tj,764 th,768 tg,776 to,780 tt,784 ae,788 tn,792 tr,795 tm,796 tc,800 ug,804 ua,807 mk,818 eg,826 gb,831 gg,832 je,833 im,834 tz,840 us,850 vi,854 bf,858 uy,860 uz,862 ve,876 wf,882 ws,887 ye,894 zm`.split(',').map(s => s.trim().split(' ')))

const countries = feature(topo, topo.objects.countries).features
countries.forEach(f => { f.bb = geoBounds(f) })
const coast = mesh(topo, topo.objects.countries, (a, b) => a === b)
const inBox = (bb, [lon, lat]) => lat >= bb[0][1] && lat <= bb[1][1] && (bb[0][0] <= bb[1][0] ? lon >= bb[0][0] && lon <= bb[1][0] : lon >= bb[0][0] || lon <= bb[1][0])

function bake(name, W, H, cx, latTop, yTop, s, gap, r) {
  const p = geoNaturalEarth1().scale(1).translate([0, 0])
  const y1 = p([0, latTop])[1]
  if (!s) { const y2 = p([0, -56])[1]; s = (H - 2 * yTop) / (y2 - y1) }
  const translate = [cx, yTop - s * y1]
  p.scale(s).translate(translate)
  const byCc = {}
  const rowH = gap * Math.sqrt(3) / 2
  for (let row = 0, y = yTop; y < H; row++, y = yTop + row * rowH) {
    for (let x = (row % 2) * gap / 2; x < W; x += gap) {
      const ll = p.invert([x, y]); if (!ll || Math.abs(ll[0]) > 180 || ll[1] < -57) continue
      const back = p(ll); if (Math.hypot(back[0] - x, back[1] - y) > 0.5) continue
      const c = countries.find(f => inBox(f.bb, ll) && geoContains(f, ll)); if (!c) continue
      const cc = ISO[c.id]; if (!cc) continue
      byCc[cc] = (byCc[cc] || '') + `M${x.toFixed(1)} ${y.toFixed(1)}h0`
    }
  }
  const path = geoPath(p).digits(name === 'map-desk' ? 1 : 0)
  const grat = path(geoGraticule().step([30, 30]).extentMinor([[-180, -56], [180, 84]])())
  const sw = `stroke-width="${2 * r}" stroke-linecap="round"`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<path class="gr" d="${grat}" fill="none" stroke-width=".6"/>` +
    Object.keys(byCc).sort().map(cc => `<path data-cc="${cc}" d="${byCc[cc]}" ${sw}/>`).join('') +
    (name === 'map-desk' ? `<path class="coast" d="${path(coast)}" fill="none" stroke-width=".7"/>` : '') + '</svg>'
  fs.writeFileSync(`${OUT}/${name}.svg`, svg)
  console.log(name, (svg.length / 1024).toFixed(0) + 'KB', Object.keys(byCc).length + ' countries', 'scale', s.toFixed(1))
  return { w: W, h: H, scale: s, translate }
}
const desk = bake('map-desk', 1396, 440, 590, 83, 10, 0, 4.6, 1.25)
const phone = bake('map-phone', 366, 200, 183, 83, 6, (366 - 12) / (2 * Math.PI * 0.8707), 3.2, 0.95)
fs.writeFileSync(PROJ_OUT, JSON.stringify({ desk, phone }, null, 2) + '\n')
