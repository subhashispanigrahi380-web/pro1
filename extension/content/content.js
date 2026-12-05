window.Memora = window.Memora || {};

window.Memora.getActiveAdapter = function() {
  const url = window.location.href;
  const adapters = window.Memora.adapters || {};
  
  for (const key in adapters) {
    if (adapters[key].matches(url)) {
      return adapters[key];
    }
  }
  return null;
};

if (!window.Memora.listenerAdded) {
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    const adapter = window.Memora.getActiveAdapter();
    
    if (request.action === 'detect_platform') {
      if (adapter) {
        sendResponse({ 
          status: 'supported', 
          platform: adapter.name, 
          platformId: adapter.id 
        });
      } else {
        sendResponse({ status: 'unsupported' });
      }
    } 
    else if (request.action === 'extract_conversation') {
      if (adapter) {
        const data = adapter.extractMessages();
        sendResponse(data);
      } else {
        sendResponse({ status: 'error', error: 'No active adapter found.' });
      }
    }
    
  });
  window.Memora.listenerAdded = true;
  console.log("Memora content script listening for extraction requests.");
}
