// token-contrast.mjs <base> : resolve design tokens to sRGB via canvas and print contrast pairs used by Tenables 016.
import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage(); await p.goto(process.argv[2] + '/tenables');
const r = await p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (c, under) => { cv.clearRect(0,0,1,1); if (under) { cv.fillStyle = under; cv.fillRect(0,0,1,1); } cv.fillStyle = c; cv.fillRect(0,0,1,1); return [...cv.getImageData(0,0,1,1).data].slice(0,3); };
  const lum = a => { const f = c => { c /= 255; return c <= .03928 ? c/12.92 : ((c+.055)/1.055)**2.4; }; return .2126*f(a[0])+.7152*f(a[1])+.0722*f(a[2]); };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return ((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2); };
  const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const paper = rgb(v('--color-paper')), p2 = rgb(v('--color-paper-2'), v('--color-paper')), found = rgb('rgb(255 255 255 / 0)', `color-mix(in oklab, ${v('--color-success')} 14%, ${v('--color-paper-2')})`);
  const fg = n => rgb(v(n), v('--color-paper'));
  return {
    'muted/paper': cr(fg('--color-muted'), paper), 'muted/paper-2': cr(fg('--color-muted'), p2),
    'ink-2/paper': cr(fg('--color-ink-2'), paper), 'success/paper-2': cr(fg('--color-success'), p2), 'success/found-row': cr(fg('--color-success'), found),
    'paper/accent-2 (Guess, Share label)': cr(paper, fg('--color-accent-2')),
  };
});
console.log(r); await b.close();
