import type { ReviewContent } from './review-surface';

function escapeHtml(value: string): string {
  return value.replace(/[&<>]/g, character => character === '&' ? '&amp;' : character === '<' ? '&lt;' : '&gt;');
}

export function reviewDocument(input: ReviewContent, links: string[]): string {
  const title = escapeHtml(input.title || input.message);
  const order = [input.cancelId, ...input.buttons.keys()].filter((id, index, choices) => choices.indexOf(id) === index);
  const buttons = order.map(id => `<a class="${id === input.cancelId ? 'cancel' : 'action'}" href="${links[id]}"${id === input.cancelId ? ' autofocus' : ''}>${escapeHtml(input.buttons[id])}</a>`).join('');
  const summary = input.title && input.message !== input.title ? `<p>${escapeHtml(input.message)}</p>` : '';
  const detail = input.detail ? `<pre tabindex="0">${escapeHtml(input.detail)}</pre>` : '';
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${title}</title><style>
    :root{color-scheme:light dark;font:15px system-ui;background:Canvas;color:CanvasText}
    body{box-sizing:border-box;margin:0;border-top:2px solid #048577;min-height:100vh}
    main{max-width:74rem;margin:auto;padding:1rem 1.25rem;box-sizing:border-box}
    h1{font-size:1rem;margin:0}p{margin:.4rem 0 0}pre{font:inherit;font-size:.9rem;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;margin:.55rem 0}
    nav{display:flex;flex-wrap:wrap;justify-content:end;gap:.45rem;margin-top:.75rem}
    a{padding:.5rem .75rem;border-radius:.5rem;border:1px solid GrayText;color:CanvasText;text-decoration:none}
    a.action{background:#b4f2e5;color:#0a2540;border-color:#048577}a:focus-visible,pre:focus-visible{outline:3px solid Highlight;outline-offset:2px}
  </style></head><body><main aria-labelledby="revision"><h1 id="revision">${title}</h1>${summary}${detail}<nav aria-label="Decisión">${buttons}</nav></main></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
