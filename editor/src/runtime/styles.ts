export const styles = `
.pa-root{position:relative;width:100%;height:100%;overflow:hidden;background:#000;touch-action:manipulation}
.pa-root video{position:absolute;width:100%;height:100%;object-fit:cover;inset:0}
.pa-ov{position:absolute;transform:translate(-50%,-50%);padding:0;border:0;background:transparent;cursor:pointer;line-height:0}
.pa-ov img{width:100%;height:auto;pointer-events:none}
.pa-mute{position:absolute;right:12px;top:12px;width:40px;height:40px;border:0;border-radius:50%;background:#0009;color:white;cursor:pointer;z-index:2}
.pa-mute svg{width:24px;height:24px;pointer-events:none}
.pa-bounce img{animation:pa-bounce 1s infinite}
.pa-vibrate img{animation:pa-vibrate 1s infinite}
.pa-pulse img{animation:pa-pulse 1.2s infinite}
@keyframes pa-bounce{50%{transform:translateY(-12px)}}
@keyframes pa-vibrate{50%{transform:scale(1.1)}}
@keyframes pa-pulse{50%{transform:scale(1.05);opacity:.65}}
@media(prefers-reduced-motion:reduce){.pa-ov img{animation:none}}
`;

