browser.commands.onCommand.addListener(async (command) => {
  if (command === "open-tab-search") {
    const tabs = await browser.tabs.query({
      active: true,
      currentWindow: true
    });
    if (tabs[0]) {
      try {
        await browser.tabs.sendMessage(
          tabs[0].id,
          { action: "showTabSearch" }
        );
      } catch (e) {
        try {
          await browser.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ["content.js"]
          });
          setTimeout(() => {
            browser.tabs.sendMessage(
              tabs[0].id,
              { action: "showTabSearch" }
            );
          }, 100);
        } catch (err) {
          console.error(err);
        }
      }
    }
  }
});

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "getTabs") {
    browser.tabs.query({}).then(sendResponse);
    return true;
  }

  if (message.action === "switchTab") {
    browser.tabs.get(message.tabId).then(async (tab) => {
      await browser.tabs.update(message.tabId, { active: true });
      await browser.windows.update(tab.windowId, { focused: true });
      sendResponse({ success: true });
    }).catch((err) => {
      console.error("switchTab failed:", err);
      sendResponse({ success: false });
    });
    return true;
  }
});
