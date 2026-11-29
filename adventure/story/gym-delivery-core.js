/* Gym delivery memory rules. No DOM, renderer, timers, or save side effects. */
(function (root) {
  'use strict';
  const families = Object.freeze(['glove', 'boot', 'belt', 'wrap', 'headguard', 'shorts']);
  const colors = Object.freeze(['oxblood', 'navy', 'forest', 'sand']);
  const ITEMS = Object.freeze(families.flatMap((family, f) => colors.map((color, style) =>
    Object.freeze({ id: family + '-' + color, family, color, style, slot: f * colors.length + style }))));
  const COUNT = 12; // A shift draws two designs per family; the permanent Shop catalogue keeps all 24.
  const designs = Object.freeze({
    oxblood: { tint: 0x893638, accent: 0xecd9ab, label: ['Oxblood', 'בורדו', 'Бордовый'] },
    navy: { tint: 0x244a68, accent: 0x84b6cb, label: ['Navy', 'כחול כהה', 'Тёмно-синий'] },
    forest: { tint: 0x395e47, accent: 0xd8b363, label: ['Forest', 'ירוק יער', 'Лесной'] },
    sand: { tint: 0xb8864d, accent: 0xb23e30, label: ['Sand', 'חול', 'Песочный'] }
  });
  const itemLabels = {
    glove: ['Gloves', 'כפפות', 'Перчатки'], boot: ['Boots', 'נעלי אגרוף', 'Ботинки'],
    belt: ['Belt', 'חגורה', 'Пояс'], wrap: ['Hand wraps', 'תחבושות ידיים', 'Бинты'],
    headguard: ['Headguard', 'מגן ראש', 'Шлем'], shorts: ['Shorts', 'מכנסיים', 'Шорты']
  };
  const prices = { glove:36, boot:42, belt:48, wrap:18, headguard:40, shorts:32 };
  function product(item) {
    const d=designs[item.color], label=itemLabels[item.family];
    return {
      id: 'delivery-' + item.id, delivery: item, price: prices[item.family] + item.style * 6,
      color: d.tint, accent: d.accent, style: item.style,
      names: Object.fromEntries(['en','he','ru'].map((lang,i)=>[lang,label[i]+' · '+d.label[i]]))
    };
  }

  function random(seed) {
    let state = (seed >>> 0) || 1;
    return () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; };
  }
  function arrange(seed) {
    const next = random(seed);
    const assortment=families.flatMap(family=>{
      const choices=ITEMS.filter(v=>v.family===family),a=choices.splice(Math.floor(next()*choices.length),1)[0];
      return [a,choices[Math.floor(next()*choices.length)]];
    });
    const boxes = assortment.flatMap(item => [0, 1].map(side => ({ item, side })));
    for (let i = boxes.length - 1; i > 0; --i) {
      const j = Math.floor(next() * (i + 1));
      [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
    }
    return boxes.map((box, id) => ({ ...box, id, state: 'closed' }));
  }
  class Delivery {
    constructor(seed) {
      this._boxes = arrange(seed);
      this._open = [];
      this._pairs = [];
      this._pending = null;
      this._serial = 0;
    }
    get completed() { return this._pairs.length === COUNT; }
    tap(id) {
      const box = Number.isInteger(id) && this._boxes[id];
      if (!box || box.state !== 'closed' || this._pending || this.completed) return null;
      box.state = 'open';
      this._open.push(id);
      if (this._open.length === 1) return { kind: 'open', id };
      const ids = [...this._open];
      const kind = this._boxes[ids[0]].item === this._boxes[ids[1]].item ? 'match' : 'miss';
      this._pending = { token: ++this._serial, kind, ids };
      return { token: this._serial, kind, ids: [...ids] };
    }
    resolve(token) {
      if (!this._pending || token !== this._pending.token) return null;
      const { kind, ids } = this._pending;
      let shelf = null;
      if (kind === 'match') {
        const item = this._boxes[ids[0]].item;
        shelf = this._pairs.length;
        this._pairs.push({ item, ids: [...ids], shelf });
      }
      for (const id of ids) this._boxes[id].state = shelf === null ? 'closed' : 'shelved';
      this._open = [];
      this._pending = null;
      return { kind, ids: [...ids], shelf, completed: this.completed };
    }
    view() {
      return {
        boxes: this._boxes.map(b => ({ id: b.id, state: b.state, item: b.state === 'closed' ? null : b.item, side: b.state === 'closed' ? null : b.side })),
        pairs: this._pairs.map(pair => ({ ...pair, ids: [...pair.ids] })),
        pending: this._pending ? { ...this._pending, ids: [...this._pending.ids] } : null,
        matched: this._pairs.length, total: COUNT, completed: this.completed
      };
    }
  }
  const api = { Delivery, ITEMS, COUNT, designs, product };
  if (typeof module !== 'undefined') module.exports = api;
  else root.GymDeliveryCore = api;
})(typeof globalThis === 'object' ? globalThis : this);
