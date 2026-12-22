// A very small DOM, enough to run the shipped bundle in Node without
// dependencies: element tree, simple selectors, bubbling events and
// MutationObserver. It is not a browser; layout and focus rules are missing.

const VOID_TAGS = new Set(["input", "br", "img"]);

function matchesCompound(el, compound) {
  const parts = compound.match(/[#.]?[\w-]+|\[[^\]]+\]/g) || [];
  return parts.every((part) => {
    if (part[0] === "#") return el.id === part.slice(1);
    if (part[0] === ".") return el.classList.contains(part.slice(1));
    if (part[0] === "[") {
      const [, name, value] = part.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
      const actual = el.getAttribute(name);
      return value === undefined ? actual !== null : actual === value;
    }
    return el.tagName === part.toUpperCase();
  });
}

function matches(el, selector) {
  return selector.split(",").some((one) => {
    const chain = one.trim().split(/\s+/);
    if (!matchesCompound(el, chain.pop())) return false;
    let node = el.parentElement;
    while (chain.length) {
      while (node && !matchesCompound(node, chain[chain.length - 1])) node = node.parentElement;
      if (!node) return false;
      chain.pop();
      node = node.parentElement;
    }
    return true;
  });
}

const dataName = (prop) => `data-${prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

class MiniEvent {
  constructor(type, init = {}) {
    Object.assign(this, { bubbles: false, defaultPrevented: false, stopped: false }, init, { type });
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {
    this.stopped = true;
  }
  stopImmediatePropagation() {
    this.stopped = true;
    this.stoppedNow = true;
  }
}

class MiniTarget {
  constructor() {
    this.listeners = [];
  }
  addEventListener(type, fn, options) {
    this.listeners.push({ type, fn, capture: options === true || Boolean(options?.capture) });
  }
  removeEventListener(type, fn) {
    this.listeners = this.listeners.filter((l) => l.type !== type || l.fn !== fn);
  }
  run(event, capture) {
    [...this.listeners].forEach((l) => {
      if (l.type === event.type && l.capture === capture && !event.stoppedNow) l.fn.call(this, event);
    });
  }
}

function createDom() {
  const observers = new Set();

  class MiniObserver {
    constructor(callback) {
      this.callback = callback;
      this.records = [];
    }
    observe(target, options) {
      this.target = target;
      this.options = options;
      observers.add(this);
    }
    disconnect() {
      observers.delete(this);
      this.records = [];
    }
  }

  function record(target, type, attributeName) {
    observers.forEach((observer) => {
      const { options } = observer;
      if (!options[type]) return;
      if (observer.target !== target && !(options.subtree && observer.target.contains(target))) return;
      if (options.attributeFilter && attributeName && !options.attributeFilter.includes(attributeName)) return;
      observer.records.push({ type, target, attributeName });
      if (observer.records.length > 1) return;
      queueMicrotask(() => {
        const records = observer.records;
        observer.records = [];
        if (records.length) observer.callback(records);
      });
    });
  }

  class MiniElement extends MiniTarget {
    constructor(tagName) {
      super();
      this.tagName = tagName.toUpperCase();
      this.children = [];
      this.parentElement = null;
      this.attributes = new Map();
      this.text = "";
      this.scrollTop = 0;
      this.value = "";
      this.style = {
        display: "",
        setProperty(name, value) {
          this[name] = value;
        },
      };
      this.dataset = new Proxy({}, {
        get: (_t, prop) => this.attributes.get(dataName(String(prop))),
        set: (_t, prop, value) => {
          this.attributes.set(dataName(prop), String(value));
          return true;
        },
      });
      const classes = () => new Set((this.attributes.get("class") || "").split(/\s+/).filter(Boolean));
      const write = (set) => this.setAttribute("class", [...set].join(" "));
      this.classList = {
        contains: (name) => classes().has(name),
        add: (name) => write(classes().add(name)),
        remove: (name) => {
          const set = classes();
          if (set.delete(name)) write(set);
        },
        toggle: (name, force = !classes().has(name)) => this.classList[force ? "add" : "remove"](name),
      };
    }
    get id() {
      return this.attributes.get("id") || "";
    }
    set id(value) {
      this.attributes.set("id", value);
    }
    set className(value) {
      this.setAttribute("class", value);
    }
    getAttribute(name) {
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      record(this, "attributes", name);
    }
    removeAttribute(name) {
      this.attributes.delete(name);
    }
    get textContent() {
      return this.text + this.children.map((child) => child.textContent).join("");
    }
    set textContent(value) {
      this.replaceChildren();
      this.text = String(value);
      record(this, "childList");
    }
    set innerHTML(html) {
      this.replaceChildren();
      this.text = "";
      let parent = this;
      for (const [, close, tag, attrs, text] of html.matchAll(/<(\/?)([\w-]+)([^>]*)>|([^<]+)/g)) {
        if (text !== undefined) {
          if (text.trim()) parent.text += text.trim();
        } else if (close) {
          parent = parent.parentElement;
        } else {
          const el = new MiniElement(tag);
          for (const [, name, value] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) el.attributes.set(name, value ?? "");
          el.checked = el.attributes.has("checked");
          parent.appendChild(el);
          if (!VOID_TAGS.has(tag)) parent = el;
        }
      }
      if (this.querySelectorAll) {
        this.querySelectorAll("select").forEach((select) => {
          const options = select.children;
          select.value = (options.find((o) => o.attributes.has("selected")) || options[0])?.getAttribute("value") || "";
        });
      }
    }
    get isConnected() {
      return document.body.contains(this);
    }
    contains(node) {
      for (let el = node; el; el = el.parentElement) if (el === this) return true;
      return false;
    }
    appendChild(child) {
      child.remove();
      child.parentElement = this;
      this.children.push(child);
      record(this, "childList");
      return child;
    }
    append(...nodes) {
      nodes.forEach((node) => this.appendChild(node));
    }
    replaceChildren(...nodes) {
      [...this.children].forEach((child) => child.remove());
      this.append(...nodes);
    }
    remove() {
      const parent = this.parentElement;
      if (!parent) return;
      parent.children = parent.children.filter((child) => child !== this);
      this.parentElement = null;
      record(parent, "childList");
    }
    closest(selector) {
      for (let el = this; el; el = el.parentElement) if (matches(el, selector)) return el;
      return null;
    }
    querySelectorAll(selector) {
      const found = [];
      const visit = (el) => el.children.forEach((child) => {
        if (matches(child, selector)) found.push(child);
        visit(child);
      });
      visit(this);
      return found;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    focus() {
      document.activeElement = this;
    }
    scrollIntoView() {}
    dispatchEvent(event) {
      event.target = this;
      const path = [];
      for (let el = this; el; el = el.parentElement) path.push(el);
      path.push(document);
      for (const node of [...path].reverse()) {
        if (event.stopped) break;
        node.run(event, true);
      }
      for (const node of event.bubbles ? path : [this]) {
        if (event.stopped) break;
        node.run(event, false);
      }
      return !event.defaultPrevented;
    }
    click() {
      this.dispatchEvent(new MiniEvent("click", { bubbles: true, button: 0 }));
    }
  }

  const document = new MiniTarget();
  document.readyState = "interactive";
  document.body = new MiniElement("body");
  document.activeElement = document.body;
  document.createElement = (tag) => new MiniElement(tag);
  document.querySelectorAll = (selector) => document.body.querySelectorAll(selector);
  document.querySelector = (selector) => document.body.querySelector(selector);
  document.getElementById = (id) => document.body.querySelector(`#${id}`);

  const window = new MiniTarget();
  window.getComputedStyle = (el) => ({ backgroundColor: el.style.backgroundColor || "rgba(0, 0, 0, 0)" });

  return { document, window, MutationObserver: MiniObserver, Event: MiniEvent };
}

module.exports = { createDom };
