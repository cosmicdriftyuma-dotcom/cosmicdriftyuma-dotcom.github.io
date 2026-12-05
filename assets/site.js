(() => {
  'use strict';

  const data = window.cosmicCatalog || {};
  const productPath = (id) => `/products/${id}/`;
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const search = document.querySelector('#catalog-search');
  const comparison = document.querySelector('#comparison');
  const cart = document.querySelector('#cart');
  const announcement = document.querySelector('#announcement');
  const prefix = 'cosmic-drift:';

  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
    } catch {
      // Interactions remain available in the current page when storage is disabled.
    }
  }

  function ids(key) {
    const values = read(key, []);
    return Array.isArray(values) ? [...new Set(values.filter((id) => Object.hasOwn(data, id)))] : [];
  }

  const favorites = new Set(ids('favorites'));
  const compared = new Set(ids('comparison').slice(0, 3));
  const storedCart = read('cart', []);
  const items = Array.isArray(storedCart) ? storedCart.filter((row) =>
    Object.hasOwn(data, row?.id) &&
    Number.isInteger(row.option) &&
    Number.isFinite(data[row.id].options?.[row.option]?.price) &&
    Number.isInteger(row.quantity) && row.quantity >= 1 && row.quantity <= 99
  ) : [];

  function make(tag, value) {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    return element;
  }

  function productLink(id) {
    const element = make('a', data[id].name);
    element.href = productPath(id);
    return element;
  }

  let announcementTimer;
  function say(message) {
    clearTimeout(announcementTimer);
    announcement.textContent = message;
    announcementTimer = setTimeout(() => {
      announcement.textContent = '';
    }, 5000);
  }

  const themeButton = document.querySelector('#theme');
  const preferredTheme = matchMedia('(prefers-color-scheme: light)');
  let theme = read('theme', null);
  function showTheme() {
    const light = theme === 'light' || (theme === null && preferredTheme.matches);
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    themeButton.setAttribute('aria-pressed', String(light));
    themeButton.title = light ? 'Switch to dark display' : 'Switch to light display';
  }
  showTheme();
  preferredTheme.addEventListener('change', showTheme);
  themeButton.addEventListener('click', () => {
    theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    save('theme', theme);
    showTheme();
  });

  const cards = search ? [...document.querySelectorAll('[data-item]')] : [];
  const category = document.querySelector('#catalog-category');
  const favoritesOnly = document.querySelector('#favorites-only');
  const simplify = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const searchText = new Map(cards.map((card) => {
    const entry = data[card.dataset.item];
    return [card, simplify([card.textContent, entry.description,
      ...(entry.options || []).map((option) => option.label)].join(' '))];
  }));

  function filterCatalog() {
    if (!search) return;
    const tokens = simplify(search.value).split(' ').filter(Boolean);
    let count = 0;
    for (const card of cards) {
      const matches = (!category.value || category.value === card.dataset.category)
        && (!favoritesOnly.checked || favorites.has(card.dataset.item))
        && tokens.every((word) => searchText.get(card).includes(word));
      card.hidden = !matches;
      if (matches) count++;
    }
    document.querySelector('#catalog-count').textContent = `${count} catalog ${count === 1 ? 'entry' : 'entries'}`;
    document.querySelector('#catalog-empty').hidden = count !== 0;
  }

  function syncSelections() {
    for (const button of document.querySelectorAll('[data-favorite], [data-compare]')) {
      const id = button.dataset.favorite || button.dataset.compare;
      const favoriteButton = button.hasAttribute('data-favorite');
      const selected = (favoriteButton ? favorites : compared).has(id);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', `${favoriteButton ? 'Favorite' : 'Compare'} ${data[id].name}`);
    }
  }

  function updateComparison(id, remove = false) {
    if (!Object.hasOwn(data, id)) return;
    if (remove) {
      compared.delete(id);
      say(`${data[id].name} removed from comparison.`);
    } else if (compared.has(id)) {
      say(`${data[id].name} is already selected.`);
    } else if (compared.size >= 3) {
      say('Comparison is full. Remove an item before adding another.');
      return;
    } else {
      compared.add(id);
      say(`${data[id].name} added to comparison.`);
    }
    save('comparison', [...compared]);
    syncSelections();
    showComparison();
  }

  function priceList(item) {
    if (item.category === 'Services') {
      return item.monthly === null ? '$8–$12 per user/month' : `${usd.format(item.monthly)}/month`;
    }
    return item.options.map((o) => `${o.label} · ${o.price === null ? 'Pending' : usd.format(o.price)}`).join('\n');
  }

  const compareSelect = document.querySelector('#compare-select');
  function showComparison() {
    if (!comparison) return;
    const entries = [...compared];
    comparison.replaceChildren();
    if (!entries.length) {
      comparison.append(make('p', 'Choose a concept or service to start comparing.'));
      return;
    }
    const table = make('table');
    table.append(make('caption', 'Selected concepts and proposed pricing'));
    const head = table.createTHead().insertRow();
    const field = make('th', 'Detail');
    field.scope = 'col';
    head.append(field);
    for (const id of entries) {
      const cell = make('th');
      cell.scope = 'col';
      const remove = make('button', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${data[id].name} from comparison`);
      remove.addEventListener('click', () => {
        updateComparison(id, true);
        compareSelect.focus();
      });
      cell.append(productLink(id), make('br'), remove);
      head.append(cell);
    }
    const body = table.createTBody();
    for (const [label, value] of [
      ['Category', (entry) => entry.category],
      ['Planned features', (entry) => entry.description],
      ['Proposed U.S. prices', priceList],
    ]) {
      const row = body.insertRow();
      const header = make('th', label);
      header.scope = 'row';
      row.append(header);
      for (const id of entries) row.insertCell().textContent = value(data[id]);
    }
    const wrapper = make('div');
    wrapper.className = 'table-wrap';
    wrapper.append(table);
    comparison.append(wrapper);
  }

  function updateCartTotals() {
    const counter = document.querySelector('#cart-count');
    const quantity = items.reduce((total, item) => total + item.quantity, 0);
    counter.textContent = quantity ? String(quantity) : '';
    const subtotal = cart?.querySelector('[data-cart-subtotal]');
    if (subtotal) {
      const total = items.reduce((sum, item) => sum + item.quantity * data[item.id].options[item.option].price, 0);
      subtotal.textContent = `Estimated subtotal ${usd.format(total)}`;
    }
  }

  function showCart() {
    if (!cart) {
      updateCartTotals();
      return;
    }
    cart.replaceChildren();
    if (!items.length) {
      cart.append(make('p', 'Your demo cart is empty.'));
      updateCartTotals();
      return;
    }
    for (const [index, item] of items.entries()) {
      const choice = data[item.id].options[item.option];
      const row = make('div');
      row.className = 'cart-row';
      const details = make('div');
      details.append(productLink(item.id), make('p', `${choice.label} · ${usd.format(choice.price)} target each`));
      const label = make('label', 'Quantity');
      const qty = make('input');
      qty.type = 'number';
      qty.min = '1';
      qty.max = '99';
      qty.value = item.quantity;
      qty.dataset.quantity = index;
      qty.setAttribute('aria-label', `Quantity for ${data[item.id].name} ${choice.label}`);
      label.append(qty);
      const remove = make('button', 'Remove');
      remove.type = 'button';
      remove.dataset.remove = index;
      remove.setAttribute('aria-label', `Remove ${data[item.id].name} ${choice.label}`);
      row.append(details, label, remove);
      cart.append(row);
    }
    const subtotal = make('p');
    subtotal.dataset.cartSubtotal = '';
    subtotal.className = 'price';
    subtotal.setAttribute('role', 'status');
    cart.append(subtotal);
    updateCartTotals();
  }

  if (cart) {
    cart.addEventListener('change', (event) => {
      const index = event.target.dataset.quantity;
      if (index === undefined) return;
      const value = event.target.valueAsNumber;
      if (!Number.isInteger(value) || !event.target.checkValidity()) {
        event.target.value = items[index].quantity;
        say('Enter a quantity from 1 to 99.');
        return;
      }
      items[index].quantity = value;
      save('cart', items);
      updateCartTotals();
    });
    cart.addEventListener('click', (event) => {
      const index = event.target.dataset.remove;
      if (index === undefined) return;
      const [removed] = items.splice(Number(index), 1);
      save('cart', items);
      showCart();
      say(`${data[removed.id].name} removed from demo cart.`);
      (cart.querySelector('[data-remove]') || document.querySelector('.panel a.button')).focus();
    });
  }

  if (search) {
    search.addEventListener('input', filterCatalog);
    category.addEventListener('change', filterCatalog);
    favoritesOnly.addEventListener('change', filterCatalog);
    document.querySelector('.catalog-grid').addEventListener('click', (event) => {
      const { favorite, compare } = event.target.dataset;
      if (favorite) {
        if (favorites.has(favorite)) favorites.delete(favorite);
        else favorites.add(favorite);
        save('favorites', [...favorites]);
        syncSelections();
        say(`${data[favorite].name} ${favorites.has(favorite) ? 'added to' : 'removed from'} favorites.`);
        if (favoritesOnly.checked && !favorites.has(favorite)) favoritesOnly.focus();
        filterCatalog();
      }
      if (compare) updateComparison(compare, compared.has(compare));
    });
    filterCatalog();
    syncSelections();
  }

  if (compareSelect) {
    for (const item of Object.values(data)) {
      const option = make('option', item.name);
      option.value = item.id;
      compareSelect.append(option);
    }
    document.querySelector('#compare-add').addEventListener('click', () => updateComparison(compareSelect.value));
    showComparison();
  }

  const detail = document.querySelector('[data-product]');
  if (detail) {
    const id = detail.dataset.product;
    const product = data[id];
    const selector = detail.querySelector('[data-configuration]');
    const add = detail.querySelector('[data-add]');
    const figure = detail.querySelector('[data-product-image]');
    const image = figure?.querySelector('img');
    const unavailable = detail.querySelector('[data-no-product-image]');
    const imageButtons = [...detail.querySelectorAll('[data-image]')];
    function updateConfiguration(index) {
      const option = product.options[index];
      if (!option) return;
      if (selector) selector.value = index;
      if (add) add.disabled = option.price === null;
      if (unavailable) {
        figure.hidden = !option.image;
        unavailable.hidden = Boolean(option.image);
        if (!option.image) say(unavailable.textContent);
      }
      if (image && option.image) {
        image.src = option.image.src;
        image.alt = option.image.alt;
        image.width = option.image.width;
        image.height = option.image.height;
      }
      for (const button of imageButtons) {
        button.setAttribute('aria-pressed', String(Boolean(option.image) && Number(button.dataset.image) === index));
      }
    }
    selector?.addEventListener('change', () => updateConfiguration(Number(selector.value)));
    for (const button of imageButtons) {
      button.addEventListener('click', () => updateConfiguration(Number(button.dataset.image)));
    }
    add?.addEventListener('click', () => {
      const option = Number(selector?.value || 0);
      if (!Number.isFinite(product.options[option]?.price)) return;
      const existing = items.find((item) => item.id === id && item.option === option);
      if (existing?.quantity === 99) {
        say('The demo cart supports up to 99 of each configuration.');
        return;
      }
      if (existing) existing.quantity++;
      else items.push({ id, option, quantity: 1 });
      save('cart', items);
      showCart();
      say(`${product.name} added to the demo cart.`);
    });
  }

  const calculator = document.querySelector('#calculator');
  if (calculator) {
    const price = document.querySelector('#calculator-price');
    const term = document.querySelector('#calculator-term');
    const output = document.querySelector('#calculator-result');
    function estimate() {
      output.textContent = price.checkValidity() && price.value !== ''
        ? `${usd.format(price.valueAsNumber / Number(term.value))}/month estimated`
        : 'Enter a price from $0 to $100,000.';
    }
    calculator.addEventListener('input', estimate);
    estimate();
  }

  showCart();
})();
