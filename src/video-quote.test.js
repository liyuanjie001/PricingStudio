import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import quotePage from './video-quote.html?raw';
import { buildVideoQuoteWorkbook } from './video-quote-export';

let dom;
let document;
const storageKey = 'pricing-studio:video-quote-packages:v1';
const emptyState = JSON.stringify({ version: 1, packages: [], activeId: null,
  draft: { name: '套餐 1', mode: 'list',
    raw: { cost: '5', amount: '500', margin: '30', discount: '8', accountCost: '26', accountCount: '0' },
    edition: '', duration: '', annual: false, annualDiscount: '10' } });
function mount(saved = emptyState, configure) {
  dom?.window.close();
  dom = new JSDOM(quotePage, {
    runScripts: 'dangerously', url: 'http://localhost:5174/',
    beforeParse(window) {
      window.structuredClone = structuredClone;
      if (saved) window.localStorage.setItem(storageKey, saved);
      if (configure) configure(window);
    },
  });
  document = dom.window.document;
}
beforeEach(() => {
  mount();
});
afterEach(() => dom.window.close());
const text = id => document.getElementById(id).textContent;
function input(id, value) {
  const field = document.getElementById(id);
  field.value = value;
  field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
const click = id => document.getElementById(id).click();
const save = () => document.getElementById('package-form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
const stored = () => JSON.parse(dom.window.localStorage.getItem(storageKey));
function select(id, value) {
  document.getElementById(id).value = value;
  document.getElementById(id).dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}

it('ships the 14 saved packages in order with independent identifiers and annual settings', () => {
  mount(null);
  const state = stored();
  expect(state.packages.map(pkg => pkg.name)).toEqual([
    '500', '1000', '2000', '5000', '1000/席位', '2000/席位', '5000/席',
    '500年', '1000年', '2000年', '5000年', '1000/席位·年', '2000/席位·年', '5000/席·年',
  ]);
  expect(new Set(state.packages.map(pkg => pkg.id)).size).toBe(14);
  expect(state.packages.every(pkg => pkg.raw.cost === '1.67')).toBe(true);
  expect(state.packages.slice(0, 7).every(pkg => !pkg.annual && pkg.duration === '90')).toBe(true);
  expect(state.packages.slice(7).every(pkg => pkg.annual && pkg.duration === '360')).toBe(true);
  expect(state.packages.slice(7).map(pkg => pkg.annualDiscount)).toEqual(['9', '9', '8.5', '8', '8.5', '8', '7.5']);
  expect(state.packages[2].raw).toEqual({ cost: '1.67', amount: '2500', margin: '46', discount: '9', accountCost: '26', accountCount: '5' });
  expect(text('package-count')).toBe('14 个');
  expect(text('qty')).toBe('134');
  expect(text('package-save-status')).not.toContain('未保存修改');
  document.querySelectorAll('.package-open')[13].click();
  expect(text('qty')).toBe('10,248');
  expect(text('received')).toBe('¥24,000.00');
  expect(document.getElementById('annual-discount').value).toBe('7.5');
  const saved = dom.window.localStorage.getItem(storageKey);
  mount(saved);
  expect(stored().packages).toEqual(state.packages);
  expect(document.getElementById('package-name').value).toBe('5000/席·年');
});

it('retains existing empty lists and drafts instead of repopulating defaults', () => {
  const state = stored();
  state.draft.raw.amount = '1234';
  mount(JSON.stringify(state));
  expect(stored().packages).toEqual([]);
  expect(document.getElementById('amount').value).toBe('1234');
  expect(text('package-count')).toBe('0 个');
});

it('calculates the supplied default quote and renders its comparison matrix', () => {
  expect(document.getElementById('account-cost').value).toBe('26');
  expect(text('qty')).toBe('56');
  expect(text('received')).toBe('¥400.00');
  expect(text('gross-profit')).toBe('¥120.00');
  expect(text('actual-margin')).toBe('30.00%');
  expect(document.querySelectorAll('button.cell')).toHaveLength(30);
});

it('deducts gifted accounts as fixed costs before allocating videos', () => {
  input('account-cost', '10');
  input('account-count', '3');
  expect(text('qty')).toBe('50');
  expect(text('account-subtotal')).toBe('¥30.00（3 个账号）');
  expect(text('total-cost')).toBe('¥280.00');
  expect(text('gross-profit')).toBe('¥120.00');
});

it('switches to net revenue and keeps quantity constant across discounts', () => {
  const radio = document.querySelector('input[value="net"]');
  radio.checked = true;
  radio.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  expect(text('qty')).toBe('70');
  expect(text('received')).toBe('¥500.00');
  expect(text('list-price')).toBe('¥625.00');
  input('discount', '5');
  expect(text('qty')).toBe('70');
  expect(text('list-price')).toBe('¥1,000.00');
  const row = document.querySelector('button[data-margin-bp="3000"]').closest('tr');
  expect([...row.querySelectorAll('.cell-qty')].map(cell => cell.textContent).every(qty => qty === '70')).toBe(true);
});

it('floors quantities accurately for decimal costs and rounds receipts to cents', () => {
  input('amount', '1');
  input('cost', '0.07');
  expect(text('qty')).toBe('8');
  expect(text('total-cost')).toBe('¥0.56');
  input('amount', '0.01');
  input('discount', '5');
  expect(text('received')).toBe('¥0.01');
  expect(text('qty')).toBe('0');
});

it('distinguishes an exactly used budget from accounts exceeding the margin ceiling', () => {
  input('account-cost', '280');
  input('account-count', '1');
  expect(text('qty')).toBe('0');
  expect(document.getElementById('qty-flag').hidden).toBe(true);
  expect(text('calc-status')).toContain('正好全部用于');
  input('account-cost', '300');
  expect(document.getElementById('qty-flag').hidden).toBe(false);
  expect(text('actual-margin')).toBe('25.00%');
  expect(text('calc-status')).toContain('未达标');
  input('account-cost', '500');
  expect(text('gross-profit')).toBe('-¥100.00');
});

it('clears stale results on invalid input and recovers without reloading', () => {
  input('cost', '');
  expect(document.getElementById('cost').getAttribute('aria-invalid')).toBe('true');
  expect(text('qty')).toBe('—');
  expect(document.getElementById('table-scroll').hidden).toBe(true);
  input('cost', '5');
  expect(text('qty')).toBe('56');
  input('discount', '11');
  expect(text('discount-error')).toContain('不能超过 10 折');
  expect(text('qty')).toBe('—');
  expect(document.querySelectorAll('button.cell').length).toBeGreaterThan(0);
  input('discount', '8');
  expect(text('qty')).toBe('56');
});

it('adds custom comparison axes and synchronizes a selected cell with the form', () => {
  input('margin', '35.5');
  input('discount', '8.5');
  expect(document.querySelectorAll('button.cell')).toHaveLength(42);
  const selected = document.querySelector('button[data-margin-bp="4000"][data-discount-bp="9000"]');
  selected.click();
  expect(document.getElementById('margin').value).toBe('40');
  expect(document.getElementById('discount').value).toBe('9');
  expect(text('qty')).toBe('54');
  expect(document.activeElement.getAttribute('aria-pressed')).toBe('true');
  expect(text('calc-status')).toContain('已选择');
});

it('saves the screenshot quote as a named package and restores it after a reload', () => {
  input('package-name', '500 元基础套餐');
  input('cost', '2.17');
  input('amount', '500');
  input('margin', '60');
  input('discount', '10');
  input('account-cost', '26');
  input('account-count', '2');
  save();
  expect(stored().packages).toHaveLength(1);
  expect(text('saved-packages')).toContain('68 条视频');
  expect(document.querySelector('.package-open').title).toContain('¥300.44');
  expect(document.querySelector('.package-open').title).toContain('60.09%');
  const cells = document.querySelectorAll('.saved-package td');
  expect(cells).toHaveLength(11);
  expect(cells[3].textContent).toBe('¥500.00');
  expect(cells[4].textContent).toBe('10 折');
  expect(cells[5].textContent).toBe('¥500.00');
  expect(cells[7].textContent).toContain('2 个¥52.00');
  expect(cells[9].textContent).toBe('¥300.4460.09%');
  const data = dom.window.localStorage.getItem(storageKey);
  mount(data);
  expect(document.getElementById('package-name').value).toBe('500 元基础套餐');
  expect(document.getElementById('cost').value).toBe('2.17');
  expect(document.getElementById('account-count').value).toBe('2');
  expect(text('qty')).toBe('68');
  expect(text('package-count')).toBe('1 个');
  expect(text('save-package')).toBe('保存修改');
});

it('creates independent packages, reopens each and updates without duplicating', () => {
  input('package-name', '基础套餐');
  input('account-cost', '30');
  save();
  const firstId = stored().packages[0].id;
  click('new-package');
  expect(document.getElementById('account-cost').value).toBe('26');
  input('package-name', '进阶套餐');
  input('amount', '1000');
  save();
  expect(stored().packages).toHaveLength(2);
  expect(stored().packages[0].raw.amount).toBe('500');
  expect(stored().packages[1].raw.amount).toBe('1000');
  document.querySelector('.saved-package button').click();
  expect(document.getElementById('account-cost').value).toBe('30');
  expect(text('qty')).toBe('56');
  input('amount', '600');
  expect(stored().packages[0].raw.amount).toBe('500');
  expect(text('package-save-status')).toContain('未保存修改');
  save();
  expect(stored().packages).toHaveLength(2);
  expect(stored().packages[0].id).toBe(firstId);
  expect(stored().packages[0].raw.amount).toBe('600');
  expect(text('saved-packages')).toContain('67 条视频');
});

it('keeps an unsaved draft including invalid inputs separate from a saved package', () => {
  save();
  input('amount', '');
  const data = dom.window.localStorage.getItem(storageKey);
  mount(data);
  expect(document.getElementById('amount').value).toBe('');
  expect(text('qty')).toBe('—');
  expect(stored().packages[0].raw.amount).toBe('500');
  expect(text('saved-packages')).toContain('56 条视频');
  save();
  expect(text('package-save-status')).toContain('请修正');
  expect(stored().packages).toHaveLength(1);
});

it('copies a saved package into a new one including net revenue mode', () => {
  const radio = document.querySelector('input[value="net"]');
  radio.checked = true;
  radio.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  save();
  input('amount', '1000');
  click('copy-package');
  const state = stored();
  expect(state.packages).toHaveLength(2);
  expect(state.packages[0].id).not.toBe(state.packages[1].id);
  expect(state.packages[0].raw.amount).toBe('500');
  expect(state.packages[1].raw.amount).toBe('1000');
  expect(state.packages[1].mode).toBe('net');
  expect(state.packages[1].name).toContain('副本');
  mount(dom.window.localStorage.getItem(storageKey));
  expect(document.querySelector('input[value="net"]').checked).toBe(true);
  expect(text('qty')).toBe('140');
});

it('requires a name and renders package names as plain text', () => {
  input('package-name', ' ');
  save();
  expect(stored().packages).toHaveLength(0);
  expect(text('package-save-status')).toBe('请先输入套餐名称。');
  input('package-name', '<img src=x onerror=alert(1)>');
  save();
  expect(text('saved-packages')).toContain('<img src=x onerror=alert(1)>');
  expect(document.querySelector('#saved-packages img')).toBeNull();
});

it('lets the user cancel switching away from unsaved edits and cancel deletion', () => {
  save();
  input('amount', '700');
  dom.window.confirm = vi.fn().mockReturnValue(false);
  click('new-package');
  expect(document.getElementById('amount').value).toBe('700');
  expect(stored().activeId).toBe(stored().packages[0].id);
  const buttons = document.querySelectorAll('.saved-package button');
  buttons[1].click();
  expect(stored().packages).toHaveLength(1);
  dom.window.confirm = vi.fn().mockReturnValue(true);
  buttons[1].click();
  expect(stored().packages).toHaveLength(0);
  expect(stored().activeId).toBeNull();
  expect(text('qty')).toBe('78');
  mount(dom.window.localStorage.getItem(storageKey));
  expect(stored().packages).toHaveLength(0);
});

it('preserves corrupt stored data instead of silently overwriting it', () => {
  const corrupt = '{"version":1,"packages":';
  mount(corrupt);
  expect(dom.window.localStorage.getItem(storageKey)).toBe(corrupt);
  expect(text('package-save-status')).toContain('原数据已保留');
  expect(document.getElementById('save-package').disabled).toBe(true);
  input('cost', '2.17');
  expect(text('qty')).toBe('129');
  expect(dom.window.localStorage.getItem(storageKey)).toBe(corrupt);
});

it('reports storage failures without claiming the package was saved to disk', () => {
  mount(emptyState, window => {
    window.Storage.prototype.setItem = () => { throw new Error('quota'); };
  });
  save();
  expect(text('saved-packages')).toContain('56 条视频');
  expect(text('package-save-status')).toContain('未能保存到本机');
  expect(document.getElementById('package-save-status').classList.contains('is-error')).toBe(true);
});

it('shows package amount divided by video quantity in the result, saved list and matrix', () => {
  input('cost', '2.17');
  input('amount', '1000');
  input('margin', '56');
  input('discount', '10');
  input('account-cost', '26');
  input('account-count', '5');
  expect(text('qty')).toBe('142');
  expect(text('unit-price')).toBe('¥7.04/条');
  save();
  expect(document.querySelector('.package-unit-price').textContent).toBe('¥7.04/条');
  const cell = document.querySelector('button[data-margin-bp="5600"][data-discount-bp="6000"]');
  expect(cell.querySelector('.cell-qty').textContent).toBe('61');
  expect(cell.querySelector('.cell-price').textContent).toBe('¥16.39/条');
  cell.click();
  expect(text('unit-price')).toBe('¥16.39/条');
  expect(document.querySelector('.package-unit-price').textContent).toBe('¥7.04/条');
  save();
  expect(document.querySelector('.package-unit-price').textContent).toBe('¥16.39/条');
  mount(dom.window.localStorage.getItem(storageKey));
  expect(text('unit-price')).toBe('¥16.39/条');
});

it('shows no unit price for zero videos or invalid inputs', () => {
  input('amount', '0.01');
  expect(text('qty')).toBe('0');
  expect(text('unit-price')).toBe('—');
  expect([...document.querySelectorAll('.cell-price')].every(cell => cell.textContent === '—')).toBe(true);
  save();
  expect(document.querySelector('.package-unit-price').textContent).toBe('—');
  input('amount', '');
  expect(text('unit-price')).toBe('—');
});

it('saves both tags, combines filters and restores tags when opening a package', () => {
  input('package-name', '团队年套餐');
  select('package-edition', 'team');
  select('package-duration', '360');
  save();
  click('new-package');
  input('package-name', '个人季度套餐');
  select('package-edition', 'personal');
  select('package-duration', '90');
  save();
  expect(stored().packages[0]).toMatchObject({ edition: 'team', duration: '360' });
  expect(stored().packages[1]).toMatchObject({ edition: 'personal', duration: '90' });
  select('filter-edition', 'team');
  expect(document.querySelectorAll('.saved-package')).toHaveLength(1);
  expect(text('saved-packages')).toContain('团队年套餐');
  select('filter-duration', '90');
  expect(document.querySelectorAll('.saved-package')).toHaveLength(0);
  expect(text('package-empty')).toContain('没有符合筛选条件');
  expect(text('package-count')).toBe('0 / 2 个');
  select('filter-duration', '360');
  document.querySelector('.saved-package button').click();
  expect(document.getElementById('package-edition').value).toBe('team');
  expect(document.getElementById('package-duration').value).toBe('360');
  expect(text('package-save-status')).not.toContain('未保存修改');
  expect(text('package-count')).toBe('1 / 2 个');
  mount(dom.window.localStorage.getItem(storageKey));
  expect(document.getElementById('package-edition').value).toBe('team');
  expect(document.getElementById('package-duration').value).toBe('360');
  expect(text('saved-packages')).toContain('个人季度套餐');
});

it('opens legacy packages without inventing labels and allows assigning tags', () => {
  save();
  const state = stored();
  for (const snapshot of [...state.packages, state.draft]) {
    delete snapshot.edition;
    delete snapshot.duration;
  }
  mount(JSON.stringify(state));
  expect(text('saved-packages')).toContain('版本未设置');
  expect(text('saved-packages')).toContain('周期未设置');
  expect(text('package-save-status')).not.toContain('未保存修改');
  select('package-edition', 'team');
  select('package-duration', '90');
  select('filter-edition', 'personal');
  save();
  expect(document.querySelectorAll('.saved-package')).toHaveLength(1);
  expect(stored().packages[0]).toMatchObject({ edition: 'team', duration: '90' });
  expect(stored().packages[0].raw.amount).toBe('500');
  expect(text('qty')).toBe('56');
});

it.each([
  ['8.5', '¥3,400.00', '1,119', '85', '8500'],
  ['8.55', '¥3,420.00', '1,126', '85.5', '8550'],
])('calculates and preserves a %s decimal discount across save and reload', (discount, received, quantity, percent, bp) => {
  input('cost', '1.67');
  input('amount', '4000');
  input('margin', '45');
  input('discount', discount);
  expect(text('discount-error')).toBe('');
  expect(text('received')).toBe(received);
  expect(text('qty')).toBe(quantity);
  expect(text('discount-hint')).toContain('按标价 ' + percent + '% 收款');
  expect(document.querySelector('button[data-margin-bp="4500"][data-discount-bp="' + bp + '"]')).not.toBeNull();
  save();
  expect(stored().packages[0].raw.discount).toBe(discount);
  mount(dom.window.localStorage.getItem(storageKey));
  expect(document.getElementById('discount').value).toBe(discount);
  expect(text('received')).toBe(received);
  expect(text('qty')).toBe(quantity);
});

function threePackages() {
  for (let i = 1; i <= 3; i++) {
    if (i > 1) click('new-package');
    input('package-name', '套餐' + i);
    select('package-edition', i === 2 ? 'team' : 'personal');
    save();
  }
}
function dragOnto(sourceIndex, targetIndex, after = false) {
  const rows = document.querySelectorAll('.saved-package');
  rows[sourceIndex].querySelector('.package-drag-handle').dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  const drop = new dom.window.MouseEvent('drop', { bubbles: true, cancelable: true, clientY: after ? 1 : 0 });
  rows[targetIndex].dispatchEvent(drop);
}

it('drags packages into a new order and persists the order without changing the draft', () => {
  threePackages();
  const active = stored().activeId;
  input('amount', '777');
  dragOnto(2, 0);
  expect(stored().packages.map(pkg => pkg.name)).toEqual(['套餐3', '套餐1', '套餐2']);
  expect(stored().activeId).toBe(active);
  expect(stored().draft.raw.amount).toBe('777');
  expect(document.querySelector('.saved-package.is-active .package-title').textContent).toBe('套餐3');
  mount(dom.window.localStorage.getItem(storageKey));
  expect([...document.querySelectorAll('.package-title')].map(el => el.textContent)).toEqual(['套餐3', '套餐1', '套餐2']);
  expect(document.getElementById('amount').value).toBe('777');
  dragOnto(0, 2, true);
  expect(stored().packages.map(pkg => pkg.name)).toEqual(['套餐1', '套餐2', '套餐3']);
});

it('reorders filtered packages while keeping hidden packages in their positions', () => {
  threePackages();
  select('filter-edition', 'personal');
  dragOnto(1, 0);
  expect(stored().packages.map(pkg => pkg.name)).toEqual(['套餐3', '套餐2', '套餐1']);
  expect([...document.querySelectorAll('.package-title')].map(el => el.textContent)).toEqual(['套餐3', '套餐1']);
});

it('supports keyboard ordering and ignores cancelled drags', () => {
  threePackages();
  const handle = document.querySelector('.package-drag-handle');
  handle.dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  handle.dispatchEvent(new dom.window.Event('dragend', { bubbles: true }));
  expect(stored().packages.map(pkg => pkg.name)).toEqual(['套餐1', '套餐2', '套餐3']);
  handle.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  expect(stored().packages.map(pkg => pkg.name)).toEqual(['套餐2', '套餐1', '套餐3']);
  expect(document.activeElement.getAttribute('aria-label')).toBe('调整套餐顺序：套餐1');
});

function annual(enabled = true) {
  document.getElementById('annual-enabled').checked = enabled;
  document.getElementById('annual-enabled').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}

it('quadruples the current price and video allowance and adjusts only profit for annual discounts', () => {
  input('cost', '1.67');
  input('amount', '500');
  input('margin', '55');
  input('discount', '10');
  expect(text('qty')).toBe('134');
  annual();
  expect(text('qty')).toBe('536');
  expect(text('list-price')).toBe('¥2,000.00');
  expect(text('received')).toBe('¥2,000.00');
  expect(text('video-subtotal')).toBe('¥895.12');
  expect(text('gross-profit')).toBe('¥1,104.88');
  input('annual-discount', '8.5');
  expect(text('qty')).toBe('536');
  expect(text('received')).toBe('¥1,700.00');
  expect(text('total-cost')).toBe('¥895.12');
  expect(text('gross-profit')).toBe('¥804.88');
  expect(text('actual-margin')).toBe('47.35%');
  expect(text('unit-price')).toBe('¥3.17/条');
  expect(document.getElementById('qty-flag').hidden).toBe(false);
});

it('keeps base inputs intact when toggling annual billing repeatedly', () => {
  input('discount', '8.5');
  const quantity = text('qty');
  const received = text('received');
  annual();
  const annualQuantity = text('qty');
  annual(false);
  expect(text('qty')).toBe(quantity);
  expect(text('received')).toBe(received);
  expect(document.getElementById('amount').value).toBe('500');
  expect(document.getElementById('discount').value).toBe('8.5');
  expect(document.getElementById('package-duration').value).toBe('90');
  annual();
  expect(text('qty')).toBe(annualQuantity);
  expect(document.getElementById('package-duration').value).toBe('360');
});

it('preserves fixed gifted account costs and applies annual discounts to the current receipts', () => {
  input('account-count', '2');
  expect(text('qty')).toBe('45');
  annual();
  input('annual-discount', '8.55');
  expect(text('qty')).toBe('180');
  expect(text('list-price')).toBe('¥2,000.00');
  expect(text('received')).toBe('¥1,368.00');
  expect(text('account-subtotal')).toBe('¥52.00（2 个账号）');
  expect(text('total-cost')).toBe('¥952.00');
  expect(text('gross-profit')).toBe('¥416.00');
});

it('restores annual settings, duration and calculated totals from a saved package', () => {
  annual();
  input('annual-discount', '8.55');
  save();
  const snapshot = stored();
  expect(snapshot.packages[0]).toMatchObject({ annual: true, annualDiscount: '8.55', duration: '360' });
  expect(text('saved-packages')).toContain('224 条视频');
  const expected = text('gross-profit');
  mount(dom.window.localStorage.getItem(storageKey));
  expect(document.getElementById('annual-enabled').checked).toBe(true);
  expect(document.getElementById('annual-discount').value).toBe('8.55');
  expect(document.getElementById('annual-discount-field').hidden).toBe(false);
  expect(text('qty')).toBe('224');
  expect(text('gross-profit')).toBe(expected);
  expect(text('package-save-status')).not.toContain('未保存修改');
});

it('keeps annual quantities constant across matrix discounts and selects the annual field', () => {
  annual();
  const cells = [...document.querySelectorAll('button[data-margin-bp="3000"]')];
  expect(new Set(cells.map(cell => cell.querySelector('.cell-qty').textContent))).toEqual(new Set(['224']));
  const target = document.querySelector('button[data-margin-bp="3000"][data-discount-bp="6000"]');
  expect(target.querySelector('.cell-profit').textContent).toBe('毛利 -¥160.00');
  target.click();
  expect(document.getElementById('annual-discount').value).toBe('6');
  expect(document.getElementById('discount').value).toBe('8');
  expect(text('qty')).toBe('224');
  expect(text('gross-profit')).toBe('-¥160.00');
});

it('validates annual discounts without saving an invalid package', () => {
  annual();
  input('annual-discount', '11');
  expect(text('qty')).toBe('—');
  expect(text('annual-discount-error')).toContain('不超过 10');
  save();
  expect(stored().packages).toHaveLength(0);
  input('annual-discount', '');
  expect(text('qty')).toBe('—');
  input('annual-discount', '9.25');
  expect(text('qty')).toBe('224');
  save();
  expect(stored().packages).toHaveLength(1);
  annual(false);
  expect(text('qty')).toBe('56');
});

it('applies annual discounts after resolving a base net-revenue quote', () => {
  select('package-duration', '90');
  const radio = document.querySelector('input[value="net"]');
  radio.checked = true;
  radio.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  expect(text('qty')).toBe('70');
  annual();
  input('annual-discount', '9');
  expect(text('list-price')).toBe('¥2,500.00');
  expect(text('received')).toBe('¥1,800.00');
  expect(text('qty')).toBe('280');
  expect(text('gross-profit')).toBe('¥400.00');
});

it('exports every saved package in sorted order despite filters and unsaved edits', async () => {
  threePackages();
  dragOnto(2, 0);
  select('filter-edition', 'team');
  input('amount', '777');
  const send = vi.spyOn(dom.window, 'postMessage').mockImplementation(() => {});
  click('export-packages');
  expect(send).toHaveBeenCalledOnce();
  const payload = send.mock.calls[0][0];
  expect(payload.type).toBe('video-quote:export');
  expect(payload.rows.map(row => row[1])).toEqual(['套餐3', '套餐1', '套餐2']);
  expect(payload.rows.every(row => row[6] === '500.00')).toBe(true);
  expect(document.getElementById('export-packages').disabled).toBe(true);
  click('export-packages');
  expect(send).toHaveBeenCalledOnce();
  const book = await buildVideoQuoteWorkbook(payload.rows);
  const sheet = book.getWorksheet('全部视频套餐');
  expect(sheet.rowCount).toBe(4);
  expect(sheet.getCell('N2').value).toBe(56);
  expect(sheet.getCell('U2').value).toBe(120);
  dom.window.dispatchEvent(new dom.window.MessageEvent('message', {
    source: dom.window.parent, origin: dom.window.location.origin,
    data: { type: 'video-quote:export-result', ok: true },
  }));
  expect(document.getElementById('export-packages').disabled).toBe(false);
  expect(text('export-status')).toContain('已导出');
});

it('exports annual totals and reloads a valid Excel file with numeric values and formatting', async () => {
  annual();
  input('annual-discount', '8.55');
  save();
  const send = vi.spyOn(dom.window, 'postMessage').mockImplementation(() => {});
  click('export-packages');
  const book = await buildVideoQuoteWorkbook(send.mock.calls[0][0].rows);
  const bytes = await book.xlsx.writeBuffer();
  const { Workbook } = await import('exceljs');
  const reopened = new Workbook();
  await reopened.xlsx.load(bytes);
  const sheet = reopened.getWorksheet('全部视频套餐');
  expect(sheet.getCell('D2').value).toBe('360 天');
  expect(sheet.getCell('E2').value).toBe('是');
  expect(sheet.getCell('K2').value).toBe(8.55);
  expect(sheet.getCell('L2').value).toBe(2000);
  expect(sheet.getCell('M2').value).toBe(1368);
  expect(sheet.getCell('N2').value).toBe(224);
  expect(sheet.getCell('O2').value).toBe(6.11);
  expect(sheet.getCell('T2').value).toBe(1120);
  expect(sheet.getCell('U2').value).toBe(248);
  expect(sheet.getCell('V2').value).toBe(0.1813);
  expect(sheet.getCell('V2').numFmt).toBe('0.00%');
  expect(sheet.getCell('M2').numFmt).toContain('¥');
  expect(sheet.autoFilter).toBe('A1:W1');
  expect(reopened.getWorksheet('导出说明')).toBeDefined();
  dom.window.dispatchEvent(new dom.window.MessageEvent('message', {
    source: dom.window.parent, origin: dom.window.location.origin,
    data: { type: 'video-quote:export-result', ok: false },
  }));
  expect(text('export-status')).toContain('导出失败');
  expect(document.getElementById('export-packages').disabled).toBe(false);
});

it('disables exports when there are no saved packages', () => {
  expect(document.getElementById('export-packages').disabled).toBe(true);
  expect(() => click('export-packages')).not.toThrow();
});
