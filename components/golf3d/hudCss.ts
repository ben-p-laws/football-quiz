// HUD styles for the 3D mode: the 2D game's blocks (ui 007-010) as prototyped in hud.html, scoped to .g3d.
// M1 is a plain port; M2 (015 / ui 021) finishes them.
export const HUD_CSS = `
.g3d{position:fixed;inset:0;background:#0a0f1e;overflow:hidden;color:var(--color-ink);font-family:var(--font-inter),Inter,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;--glass:rgb(10 15 30 / var(--a,.72));overscroll-behavior:none}
.g3d canvas{touch-action:none}
.g3d .glass{background:var(--glass);backdrop-filter:blur(14px) saturate(1.15);-webkit-backdrop-filter:blur(14px) saturate(1.15);border:1px solid rgba(255,255,255,.10);box-shadow:0 20px 44px -18px rgb(0 0 0/.55)}
.g3d.noblur .glass{backdrop-filter:none;-webkit-backdrop-filter:none;--a:.86}
.g3d .lbl{font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--color-ink-2)}
.g3d .top{position:fixed;top:calc(8px + env(safe-area-inset-top));left:8px;right:8px;border-radius:16px;padding:8px 10px;display:flex;align-items:center;gap:10px;transition:transform .22s cubic-bezier(.2,.8,.2,1),opacity .22s;z-index:2}
.g3d .back{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:var(--color-ink-2);font-size:18px;text-decoration:none;flex:none}
.g3d table.sc{border-collapse:collapse;font-variant-numeric:tabular-nums}
.g3d table.sc th{font-size:10px;font-weight:700;letter-spacing:.08em;color:var(--color-ink-2);text-align:right;padding:2px 8px 2px 0}
.g3d table.sc td{width:28px;text-align:center;font-size:13px;font-weight:700;padding:2px 0;border-left:1px solid rgba(255,255,255,.08)}
.g3d table.sc td.cur{background:rgba(255,255,255,.08);box-shadow:inset 0 2px 0 var(--color-accent-2);border-radius:4px 4px 0 0;font-weight:800}
.g3d table.sc td .dot{color:var(--color-muted)}
.g3d table.sc td .bird{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#22c55e;color:#06210f;font-weight:800;font-size:12px}
.g3d table.sc td .bog{display:inline-grid;place-items:center;width:20px;height:20px;border:1.5px solid var(--color-warning);color:var(--color-ink);font-size:12px}
.g3d .overall{margin-left:auto;text-align:center;min-width:56px}
.g3d .overall b{display:block;font-size:26px;font-weight:800;line-height:1.05;letter-spacing:-.02em}
.g3d .mapwrap{position:fixed;right:8px;top:calc(96px + env(safe-area-inset-top));width:100px;border-radius:16px;padding:4px;transition:all .22s cubic-bezier(.2,.8,.2,1);z-index:3;cursor:pointer;border:0;color:inherit;font:inherit}
.g3d .mapwrap canvas{display:block;width:100%;border-radius:12px}
.g3d .mapwrap.big{right:50%;transform:translateX(50%);width:min(300px,78vw);top:calc(70px + env(safe-area-inset-top))}
.g3d .mapexp{position:absolute;right:8px;bottom:8px;width:20px;height:20px;border-radius:6px;background:rgba(10,15,30,.7);display:grid;place-items:center;font-size:11px;color:var(--color-ink-2)}
.g3d .info{position:fixed;left:8px;top:calc(104px + env(safe-area-inset-top));max-width:56%;border-radius:14px;padding:10px 14px;z-index:2}
.g3d .shot{font-size:22px;font-weight:800;letter-spacing:-.02em;margin:2px 0 0;font-variant-numeric:tabular-nums}
.g3d .max{color:var(--color-warning);font-weight:700;font-size:13px;margin-top:2px}
.g3d .panel{position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));border-radius:20px;padding:12px 12px 10px;max-width:520px;margin:0 auto;--a:.80;z-index:4;transition:bottom .22s cubic-bezier(.2,.8,.2,1)}
.g3d .rule{height:1px;background:rgba(255,255,255,.1);margin:8px 0}
.g3d .cat{font-size:17px;font-weight:800;letter-spacing:-.01em;line-height:1.25}
.g3d .take{margin-top:10px;width:100%;height:48px;border-radius:999px;background:#22c55e;color:#06210f;border:0;display:grid;place-items:center;font-weight:800;font-size:16px;cursor:pointer;font-family:inherit}
.g3d .take:disabled{opacity:.45;cursor:default}
.g3d .pickl{margin-top:10px}
.g3d .prow{position:relative;margin-top:8px}
.g3d .prow input{width:100%;box-sizing:border-box;height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:var(--color-paper-3);color:var(--color-ink);font:600 16px var(--font-inter),Inter,system-ui,sans-serif;padding:0 44px 0 14px;outline:none;-webkit-appearance:none;appearance:none}
.g3d .prow input::placeholder{color:rgba(255,255,255,.45)}
.g3d .prow input:focus{border-color:var(--color-accent-2);box-shadow:0 0 0 2px rgb(214 245 75 / .22)}
.g3d .prow.done input{border-color:rgba(34,197,94,.7);background:rgba(6,40,24,.85);padding-left:36px;font-weight:700}
.g3d .prow .tick{position:absolute;left:13px;top:13px;color:var(--color-success);font-weight:800;pointer-events:none}
.g3d .prow .clr{position:absolute;right:3px;top:3px;width:40px;height:40px;border:0;background:none;color:var(--color-ink-2);font-size:20px;cursor:pointer}
.g3d .list{margin-top:6px;max-height:132px;overflow-y:auto;border-radius:12px;background:var(--color-paper-3);border:1px solid rgba(255,255,255,.1);transform-origin:top;animation:g3ddrop .16s cubic-bezier(.2,.8,.2,1)}
@keyframes g3ddrop{from{transform:scaleY(.7);opacity:0}to{transform:none;opacity:1}}
.g3d .list div{min-height:44px;display:flex;align-items:center;padding:0 14px;font-size:15px;color:var(--color-ink-2);border-left:3px solid transparent;cursor:pointer;box-sizing:border-box;-webkit-user-select:none;user-select:none}
.g3d .list div b{color:var(--color-ink);font-weight:800}
.g3d .list div.hi{background:rgba(255,255,255,.07);border-left-color:var(--color-accent-2);color:var(--color-ink)}
.g3d .list div.none{color:var(--color-muted);cursor:default}
.g3d .target{display:none;gap:8px;font-size:13px;font-weight:700;color:var(--color-ink-2);margin-bottom:4px}
.g3d .target .m{color:var(--color-warning)}
.g3d .chips{display:none;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-top:8px}
.g3d .chip{height:32px;border-radius:999px;background:rgba(6,40,24,.85);border:1px solid rgba(34,197,94,.6);display:flex;align-items:center;font-size:13px;font-weight:700;padding-left:9px;min-width:0}
.g3d .chip .t{color:var(--color-success);flex:none}
.g3d .chip .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;margin-left:5px}
.g3d .chip button{width:32px;height:32px;border:0;background:none;color:var(--color-ink-2);font-size:16px;flex:none;cursor:pointer}
.g3d.typing .top{transform:translateY(-140%);opacity:0;pointer-events:none}
.g3d.typing .info,.g3d.typing .mapwrap,.g3d.typing .pickl,.g3d.typing .take{display:none}
.g3d.typing .target{display:flex}
.g3d.typing .chips.has{display:grid}
.g3d.typing .prow:not(.active){display:none}
.g3d.typing .prow.active{min-height:calc(46px + 6px + 132px)}
.g3d .res{text-align:center}
.g3d .res .head{font-size:30px;font-weight:800;letter-spacing:-.02em;display:flex;align-items:center;justify-content:center;gap:8px}
.g3d .res[data-tone=success] .head{color:var(--color-success)}
.g3d .res[data-tone=warning] .head{color:var(--color-warning)}
.g3d .res[data-tone=error] .head{color:var(--color-error)}
.g3d .res .sub{color:var(--color-ink-2);font-size:14px;margin-top:2px}
.g3d .br{display:flex;justify-content:space-between;font-size:15px;padding:4px;text-align:left}
.g3d .br b{font-variant-numeric:tabular-nums}
.g3d .br b.zero{color:var(--color-muted)}
.g3d .tot{border-top:1px solid rgba(255,255,255,.12);margin-top:6px;padding-top:8px;font-weight:800}
.g3d .next{margin-top:10px;width:100%;height:48px;border-radius:999px;background:var(--color-accent-2);color:#0a0f1e;border:0;display:grid;place-items:center;font-weight:800;font-size:17px;cursor:pointer;font-family:inherit}
.g3d .opts{display:grid;gap:8px;margin-top:10px}
.g3d .opt{min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.04);color:var(--color-ink);font:700 15px inherit;font-family:inherit;cursor:pointer}
.g3d .q{font-size:16px;font-weight:700;margin-top:8px;line-height:1.3}
.g3d .pop{position:fixed;left:50%;top:36%;transform:translate(-50%,-50%);border-radius:20px;border:2px solid var(--hr,var(--color-success));padding:16px 34px;text-align:center;--a:.86;z-index:5}
.g3d .pop b{display:block;color:var(--hr,var(--color-success));font-size:44px;font-weight:800;letter-spacing:-.02em;line-height:1.1}
.g3d .fly{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);border-radius:999px;padding:8px 18px;display:flex;align-items:baseline;gap:8px;z-index:4}
.g3d .fly b{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums}
.g3d .load{position:fixed;inset:0;display:grid;place-items:center;color:#fff;font-weight:600;background:#0a0f1e;transition:opacity .6s;z-index:30}
.g3d .dbg{position:fixed;left:8px;bottom:2px;color:#fff;background:#0008;padding:2px 6px;border-radius:6px;font:10px monospace;white-space:pre;z-index:9;pointer-events:none}
@media (min-width:960px){
  .g3d .top{left:24px;right:auto;width:420px}
  .g3d .mapwrap{right:24px;top:24px;width:200px}
  .g3d .panel{left:24px;right:auto;bottom:24px;width:400px}
  .g3d .info{left:24px;top:110px}
}
@media (prefers-reduced-motion:reduce){.g3d *{transition:none!important;animation:none!important}}
`
