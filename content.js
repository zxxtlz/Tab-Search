let overlay = null;

function createOverlay() {
  if (overlay) {
    overlay.style.display = 'flex';
    overlay.querySelector('input').focus();
    return;
  }

  overlay = document.createElement('div');
  overlay.id = 'grok-tab-search-overlay';
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.85);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;

  const card = document.createElement('div');
  card.style.cssText = 'width: 760px; max-width: 92vw; background: #1f1f1f; border-radius: 12px; box-shadow: 0 20px 70px -10px rgba(0,0,0,0.7); overflow: hidden; border: 1px solid #3a3a3c;';

  const inputWrap = document.createElement('div');
  inputWrap.style.cssText = 'padding: 16px 20px; border-bottom: 1px solid #3a3a3c;';

  const searchInput = document.createElement('input');
  searchInput.id = 'searchInput';
  searchInput.type = 'text';
  searchInput.placeholder = 'Type to search tabs...';
  searchInput.style.cssText = 'width: 100%; background: #2a2a2e; border: none; border-radius: 8px; padding: 16px 24px; font-size: 20px; color: #f5f5f5; outline: none; box-sizing: border-box; letter-spacing: 0.01em;';
  inputWrap.appendChild(searchInput);

  const resultsDiv = document.createElement('div');
  resultsDiv.id = 'results';
  resultsDiv.style.cssText = 'max-height: 60vh; overflow-y: auto;';

  const footer = document.createElement('div');
  footer.style.cssText = 'padding: 8px 20px; font-size: 12px; color: #999; display: flex; justify-content: space-between; border-top: 1px solid #3a3a3c;';
  const footerLeft = document.createElement('div');
  footerLeft.textContent = '↑ ↓ to navigate • Enter to switch • Esc to close';
  const footerRight = document.createElement('div');
  footerRight.textContent = 'Tab Search';
  footer.appendChild(footerLeft);
  footer.appendChild(footerRight);

  card.appendChild(inputWrap);
  card.appendChild(resultsDiv);
  card.appendChild(footer);
  overlay.appendChild(card);

  document.body.appendChild(overlay);

  const input = searchInput;
  const resultsContainer = resultsDiv;

  let tabs = [];
  let filteredTabs = [];
  let selectedIndex = 0;

  async function loadTabs() {
    tabs = await browser.runtime.sendMessage({ action: "getTabs" });
    filteredTabs = []; // Show nothing until user types
    renderResults();
  }

  function renderResults() {
    while (resultsContainer.firstChild) resultsContainer.removeChild(resultsContainer.firstChild);

    if (filteredTabs.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding: 60px; text-align: center; color: #999; font-size: 15px;';
      empty.textContent = input.value.trim() ? 'No matching tabs' : 'Start typing to search tabs';
      resultsContainer.appendChild(empty);
      return;
    }

    filteredTabs.forEach((tab, i) => {
      const item = document.createElement('div');
      const isSelected = i === selectedIndex;
      item.style.cssText = `
        display: flex;
        align-items: center;
        padding: 14px 24px;
        cursor: pointer;
        gap: 12px;
        background: ${isSelected ? '#3b82f6' : 'transparent'};
        transition: background 0.1s;
      `;

      if (!isSelected) {
        item.addEventListener('mouseenter', () => item.style.background = '#2a2a2e');
        item.addEventListener('mouseleave', () => item.style.background = 'transparent');
      }

      const favicon = tab.favIconUrl
        ? `<img src="${tab.favIconUrl}" style="width:20px;height:20px;flex-shrink:0;" onerror="this.style.display='none'">`
        : `<div style="width:18px;height:18px;flex-shrink:0;"></div>`;

      if (tab.favIconUrl) {
        const img = document.createElement('img');
        img.src = tab.favIconUrl;
        img.style.cssText = 'width:20px;height:20px;flex-shrink:0;';
        img.addEventListener('error', () => img.style.display = 'none');
        item.appendChild(img);
      } else {
        const spacer = document.createElement('div');
        spacer.style.cssText = 'width:20px;height:20px;flex-shrink:0;';
        item.appendChild(spacer);
      }

      const textWrap = document.createElement('div');
      textWrap.style.cssText = 'flex:1; min-width:0; color: #f0f0f0;';

      const title = document.createElement('div');
      title.style.cssText = 'white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size: 15px; font-weight: 500; letter-spacing: 0.01em;';
      title.textContent = tab.title || 'Untitled';

      const url = document.createElement('div');
      url.style.cssText = 'font-size:12px; color:#aaa; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top: 3px;';
      url.textContent = tab.url;

      textWrap.appendChild(title);
      textWrap.appendChild(url);
      item.appendChild(textWrap);

      item.addEventListener('click', () => switchToTab(tab.id));
      resultsContainer.appendChild(item);
    });

    const selectedEl = resultsContainer.children[selectedIndex];
    if (selectedEl) selectedEl.scrollIntoView({ block: 'nearest' });
  }

  function filterTabs(query) {
    const q = query.toLowerCase().trim();

    if (!q) {
      filteredTabs = []; // Clear list when query is emptied
      selectedIndex = 0;
      renderResults();
      return;
    }

    filteredTabs = tabs.filter(t =>
      (t.title && t.title.toLowerCase().includes(q)) ||
      (t.url && t.url.toLowerCase().includes(q))
    );

    selectedIndex = 0;
    renderResults();
  }

  async function switchToTab(tabId) {
    hideOverlay();
    await browser.runtime.sendMessage({ action: "switchTab", tabId });
  }

  function hideOverlay() {
    if (!overlay) return;
    overlay.style.display = 'none';
    input.value = '';
    filteredTabs = [];
    selectedIndex = 0;
    renderResults();
  }

  input.addEventListener('input', (e) => filterTabs(e.target.value));

  document.addEventListener('keydown', (e) => {
    if (!overlay || overlay.style.display === 'none') return;

    if (e.key === 'Escape') {
      hideOverlay();
    } else if (e.key === 'Enter') {
      if (filteredTabs[selectedIndex]) switchToTab(filteredTabs[selectedIndex].id);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIndex = Math.min(selectedIndex + 1, filteredTabs.length - 1);
      renderResults();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIndex = Math.max(selectedIndex - 1, 0);
      renderResults();
    }
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) hideOverlay();
  });

  loadTabs();
  input.focus();
}

browser.runtime.onMessage.addListener((message) => {
  if (message.action === "showTabSearch") {
    createOverlay();
  }
});

window.showTabSearch = createOverlay;
