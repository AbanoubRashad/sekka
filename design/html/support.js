/*
 * Minimal standalone runtime for Sekka design files.
 * Renders the <x-dc> template with the Component class in the page:
 * {{holes}}, <sc-for>, <sc-if>, onClick handlers, state + setState.
 * Open any .html file in this folder directly in a browser.
 */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      const next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, next);
      if (this.__render) this.__render();
    }
    forceUpdate() { if (this.__render) this.__render(); }
  }
  window.DCLogic = DCLogic;

  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    return path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), scope);
  }
  function interp(str, scope) {
    return str.replace(HOLE, (_, p) => { const v = lookup(p, scope); return v == null ? '' : String(v); });
  }

  function render(node, scope, out) {
    if (node.nodeType === 3) { out.push(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'helmet' || tag === 'dc-import') return;
    if (tag === 'sc-for') {
      const m = (node.getAttribute('list') || '').match(WHOLE);
      const list = m ? lookup(m[1], scope) : [];
      const as = node.getAttribute('as') || 'item';
      (list || []).forEach((item, i) => {
        const s = Object.assign(Object.create(scope), { [as]: item, $index: i });
        node.childNodes.forEach((c) => render(c, s, out));
      });
      return;
    }
    if (tag === 'sc-if') {
      const m = (node.getAttribute('value') || '').match(WHOLE);
      if (m && lookup(m[1], scope)) node.childNodes.forEach((c) => render(c, scope, out));
      return;
    }
    const el = node.namespaceURI && node.namespaceURI !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(node.namespaceURI, node.tagName)
      : document.createElement(tag);
    for (const a of Array.from(node.attributes)) {
      const name = a.name, val = a.value;
      const whole = val.match(WHOLE);
      if (/^on[a-z]+$/i.test(name) && whole) {
        const fn = lookup(whole[1], scope);
        if (typeof fn === 'function') el.addEventListener(name.slice(2).toLowerCase(), (e) => { e.preventDefault(); fn(e); });
        continue;
      }
      if (/^on[a-z]+$/i.test(name)) continue;
      if (/^hint-/.test(name)) continue;
      const v = whole ? lookup(whole[1], scope) : interp(val, scope);
      if (v === false || v == null) continue;
      try { el.setAttribute(name, String(v)); } catch (e) { /* ignore invalid attr */ }
    }
    const kids = [];
    (node.content || node).childNodes.forEach((c) => render(c, scope, kids));
    kids.forEach((k) => el.appendChild(k));
    out.push(el);
  }

  function boot() {
    const host = document.querySelector('x-dc');
    const scriptEl = document.querySelector('script[data-dc-script]');
    if (!host || !scriptEl) return;
    // move <helmet> contents (fonts, styles) into <head>
    const helmet = host.querySelector('helmet');
    if (helmet) Array.from(helmet.children).forEach((c) => document.head.appendChild(c));
    const tpl = document.createElement('template');
    tpl.innerHTML = host.innerHTML;
    const mount = document.createElement('div');
    host.replaceWith(mount);

    let props = {};
    try {
      const decl = JSON.parse(scriptEl.getAttribute('data-props') || '{}');
      Object.keys(decl).forEach((k) => { if (k[0] !== '$' && decl[k] && 'default' in decl[k]) props[k] = decl[k].default; });
    } catch (e) { /* no props */ }

    const Component = new Function('DCLogic', scriptEl.textContent + '\n;return Component;')(DCLogic);
    const comp = new Component(props);
    comp.props = props;
    comp.__render = () => {
      const vals = comp.renderVals ? comp.renderVals() : {};
      const out = [];
      tpl.content.childNodes.forEach((c) => render(c, vals, out));
      mount.replaceChildren(...out);
    };
    comp.__render();
    if (comp.componentDidMount) comp.componentDidMount();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
