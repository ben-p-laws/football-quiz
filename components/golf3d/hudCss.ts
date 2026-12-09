// HUD layout for the 3D mode (ui-reviewer 021, game-designer 015). The panels inside are the 2D
// game's (HudParts.tsx, PICK_CSS, RESULT_CSS); this file only places them over the canvas and puts
// them on one glass surface. Phone layout below 960 px, desktop from 960.
export const HUD_CSS = `
.g3d{position:fixed;inset:0;background:var(--color-paper);overflow:hidden;color:var(--color-ink);font-family:var(--font-inter),Inter,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;overscroll-behavior:none;--ease:cubic-bezier(.22,1,.36,1)}
.g3d canvas{touch-action:none}
.g3d .hud{position:fixed;inset:0;pointer-events:none;z-index:10}
.g3d .hud > *{pointer-events:auto}
.g3d .glass{background:var(--hud-glass,rgb(10 15 30 / .90));backdrop-filter:blur(16px) saturate(1.15);-webkit-backdrop-filter:blur(16px) saturate(1.15);border:1px solid rgb(255 255 255 / .12);box-shadow:0 24px 50px -16px rgb(0 0 0 / .6)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.g3d .glass{background:rgb(10 15 30 / .96)}}
/* Low tier, or after the quality monitor steps down: no blur, a little more solid (015 point 1) */
.g3d.noblur .glass{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgb(10 15 30 / .96)}
.g3d .lbl{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--color-muted)}
.g3d button:focus-visible,.g3d a:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}

/* top bar: Leave, 2D scorecard, Overall + ? */
.g3d .top{position:fixed;top:calc(8px + env(safe-area-inset-top));left:calc(8px + env(safe-area-inset-left));right:calc(8px + env(safe-area-inset-right));height:88px;box-sizing:border-box;border-radius:18px;padding:0 16px 0 12px;display:flex;align-items:center;gap:4px;transition:transform .22s var(--ease),opacity .22s}
.g3d .leave{width:44px;height:44px;flex:none;border:0;background:transparent;color:var(--color-ink-2);font-size:22px;line-height:1;border-radius:12px;cursor:pointer;display:grid;place-items:center;font-family:inherit}
.g3d .overall{flex:none;min-width:120px;display:flex;align-items:flex-start;justify-content:flex-end;gap:12px}
.g3d .overall .ov{display:flex;flex-direction:column;align-items:center}
.g3d .overall .ov b{font-size:28px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1;margin-top:2px}
.g3d .soundbtn{margin-right:-6px}
.g3d .soundbtn[aria-pressed=true] span{color:var(--color-accent-2-text);border-color:currentColor}
.g3d .rulesbtn{background:transparent;border:0;padding:0;margin:-11px -11px 0 0;width:44px;height:44px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit}
.g3d .rulesbtn span{border:1px solid rgb(255 255 255 / .16);color:var(--color-muted);font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;box-sizing:border-box}

/* hole info chip: the 2D hole info block */
.g3d .info{position:fixed;left:calc(8px + env(safe-area-inset-left));top:calc(104px + env(safe-area-inset-top));max-width:56%;box-sizing:border-box;border-radius:14px;padding:10px 14px;display:flex;flex-direction:column;gap:4px}
.g3d .info .shot{font-size:22px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:var(--color-ink);line-height:1}
.g3d .info .max{font-size:12px;font-weight:700;color:var(--color-warning)}

/* map slot (021 point 4): 96 x 300, 6 px padding, art 84 x 288; lighter surface, no body text */
.g3d .mapslot{position:fixed;right:calc(8px + env(safe-area-inset-right));top:calc(104px + env(safe-area-inset-top));width:96px;height:300px;box-sizing:border-box;padding:6px;border-radius:14px;background:rgb(10 15 30 / .45);cursor:pointer;color:inherit;font:inherit}
.g3d .mapslot canvas{display:block;width:84px;height:100%}

/* question / result panel */
.g3d .panel{position:fixed;left:calc(8px + env(safe-area-inset-left));right:calc(8px + env(safe-area-inset-right));bottom:calc(8px + env(safe-area-inset-bottom));box-sizing:border-box;border-radius:20px;padding:14px 14px 12px;display:flex;flex-direction:column;gap:10px;transition:bottom .3s var(--ease),transform .22s var(--ease);animation:g3d-up .22s var(--ease) both}
@keyframes g3d-up{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
.g3d .panel .fg-res{background:transparent}
.g3d .qblock{padding:4px 0 8px;border-bottom:1px solid var(--color-rule);font-size:17px;line-height:1.3}
.g3d .hud-target{display:none;gap:8px;font-size:13px;font-weight:700;color:var(--color-ink-2);margin-bottom:4px;font-variant-numeric:tabular-nums}
.g3d .hud-target .m{color:var(--color-warning)}
.g3d .picks{display:flex;flex-direction:column;gap:6px}
.g3d .picks .pickl{padding-bottom:6px;border-bottom:1px solid var(--color-rule)}
.g3d .picks .sep{height:1px;background:var(--color-rule);margin:0}
.g3d .take{width:100%;border:none;border-radius:100px;padding:12px 0;font-size:15px;font-weight:800;font-family:inherit;cursor:pointer;background:var(--color-accent-2);color:var(--color-accent-ink)}
.g3d .take:disabled{background:rgb(255 255 255 / .08);color:var(--color-muted);cursor:default}
.g3d .fg-pick-list.g3d-inline{position:static;margin-top:6px;max-height:132px;box-shadow:none;transform-origin:top;animation:g3d-drop .18s var(--ease) both}
@keyframes g3d-drop{from{transform:scaleY(.6);opacity:0}to{transform:none;opacity:1}}
.g3d .chips{display:none;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px}
.g3d .chip{position:relative;height:32px;border-radius:999px;background:rgb(255 255 255 / .05);border:1px solid rgb(255 255 255 / .08);display:flex;align-items:center;font-size:13px;font-weight:700;padding-left:9px;min-width:0;box-sizing:border-box}
.g3d .chip svg{flex:none}
.g3d .chip .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;margin-left:5px}
.g3d .chip button{width:32px;height:32px;border:0;background:none;color:var(--color-muted);font-size:16px;flex:none;cursor:pointer;font-family:inherit}

/* in-flight readout: the 2D one, on glass */
.g3d .fly{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);border-radius:14px;padding:8px 16px;min-width:100px;box-sizing:border-box}
.g3d .fly .l{font-size:10px;font-weight:800;color:rgba(255,255,255,0.35);text-transform:uppercase;letter-spacing:.1em;margin-bottom:2px}
.g3d .fly b{display:block;font-size:40px;font-weight:900;color:white;line-height:1;font-variant-numeric:tabular-nums}
.g3d .fly .p{font-size:11px;font-weight:700;color:rgba(255,255,255,0.4);margin-top:3px}
.g3d .fly .p span{color:rgba(255,255,255,0.25)}

/* hole result pop (ui 010). Phone: in the panel slot, clear of the map (Ben, 015 Updates 2026-12-03). */
.g3d .popwrap{position:fixed;left:calc(8px + env(safe-area-inset-left));right:calc(8px + env(safe-area-inset-right));bottom:calc(8px + env(safe-area-inset-bottom));display:flex;justify-content:center;pointer-events:none}
.g3d .popwrap .fg-hole-pop{pointer-events:auto;width:100%;box-sizing:border-box;animation:g3d-up .22s var(--ease) both}

/* map sheet (phone): Dialog standard, 80% height */
.g3d .scrim{position:fixed;inset:0;background:rgb(0 0 0 / .6);z-index:20;display:flex;align-items:flex-end;justify-content:center;animation:g3d-fade .22s var(--ease) both}
@keyframes g3d-fade{from{opacity:0}to{opacity:1}}
.g3d .sheet{width:100%;height:80%;box-sizing:border-box;background:var(--color-paper-2);border-top:1px solid var(--color-rule);border-radius:20px 20px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;animation:g3d-up .22s var(--ease) both}
.g3d .sheet .art{flex:1;min-height:0;display:flex;justify-content:center}
.g3d .sheet canvas{width:100%;height:100%;display:block}
.g3d .btn2{width:100%;min-height:48px;border-radius:999px;background:transparent;border:1px solid rgb(255 255 255 / .16);color:var(--color-ink);font-size:15px;font-weight:800;font-family:inherit;cursor:pointer}
.g3d .dlg{width:320px;max-width:calc(100% - 32px);margin:auto;box-sizing:border-box;background:var(--color-paper-2);border:1px solid var(--color-rule);border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:10px}
.g3d .dlg h2{margin:0;font-size:22px;font-weight:800;letter-spacing:-.03em}
.g3d .dlg p{margin:0 0 6px;font-size:15px;color:var(--color-ink-2);line-height:1.4}
.g3d .scrim.center{align-items:center}

/* loading (021 point 7) */
.g3d .load{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:radial-gradient(700px 360px at 50% -80px, oklch(55% .14 150 / .16), transparent 70%),var(--color-paper);text-align:center;padding:24px;box-sizing:border-box}
.g3d .load h1{margin:0 0 8px;font-size:28px;font-weight:800;letter-spacing:-.03em}
.g3d .load .bar{width:220px;height:6px;border-radius:999px;background:rgb(255 255 255 / .08);overflow:hidden}
.g3d .load .bar i{display:block;height:100%;background:var(--color-accent-2);border-radius:999px;transition:width .3s var(--ease)}
.g3d .load .st{font-size:12px;color:var(--color-muted)}
.g3d .load a{color:var(--color-ink);font-size:14px;font-weight:700;margin-top:8px}
.g3d .dbg{position:fixed;left:8px;bottom:2px;color:#fff;background:#0008;padding:2px 6px;border-radius:6px;font:10px monospace;white-space:pre;z-index:40;pointer-events:none}

/* phone, keyboard open (021 point 3): question pinned, chips, field, suggestions under it */
@media (max-width:959px){
  .g3d.typing .top{transform:translateY(-140%);opacity:0;pointer-events:none}
  .g3d.typing .info,.g3d.typing .mapslot,.g3d.typing .picks .pickl,.g3d.typing .take,.g3d.typing .picks .sep{display:none}
  .g3d.typing .hud-target{display:flex}
  .g3d.typing .chips.has{display:grid}
  .g3d.typing .g3d-prow:not(.active){display:none}
  .g3d.typing .g3d-prow.active{min-height:calc(42px + 6px + 132px)}
  .g3d.typing.tight .g3d-prow.active{min-height:calc(42px + 6px + 88px)}
  .g3d.typing.tight .fg-pick-list.g3d-inline{max-height:88px}
}
@media (min-width:960px){
  .g3d .top{top:24px;left:24px;right:auto;width:452px;padding:0 16px 0 28px}
  .g3d .leave{margin-left:-16px}
  .g3d .info{top:124px;left:24px}
  .g3d .mapslot{top:24px;right:24px;width:190px;height:600px;cursor:default}
  .g3d .mapslot canvas{width:178px;height:100%}
  .g3d .panel{left:24px;right:auto;bottom:24px;width:400px;padding:16px 16px 14px}
  .g3d .fg-pick-list.g3d-inline{max-height:176px}
  .g3d .g3d-prow.active{min-height:calc(42px + 6px + 176px)}
  .g3d .popwrap{left:50%;right:auto;bottom:auto;top:38%;transform:translate(-50%,-50%)}
  .g3d .popwrap .fg-hole-pop{width:auto}
}
@media (prefers-reduced-motion:reduce){.g3d *{transition:opacity .15s!important;animation-name:g3d-fade!important;animation-duration:.15s!important}}
`
