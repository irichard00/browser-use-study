/**
 * Example integration of Browser Use DOM TypeScript library in a Chrome Extension
 * This example shows how to use the library in different parts of your extension
 */

// ============================================================================
// 1. MANIFEST.JSON CONFIGURATION
// ============================================================================
/*
{
  "manifest_version": 3,
  "name": "DOM Analysis Extension",
  "version": "1.0.0",
  "permissions": [
    "activeTab",
    "scripting",
    "webNavigation",
    "tabs",
    "storage"
  ],
  "optional_permissions": ["debugger"],
  "background": {
    "service_worker": "background.js"
  },
  "action": {
    "default_popup": "popup.html"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"]
    }
  ]
}
*/

// ============================================================================
// 2. BACKGROUND SCRIPT (background.ts)
// ============================================================================
import {
	DomService,
	getAccessibilityTree,
	getAllFrames,
	executeInAllFrames
} from 'browser-use-dom-ts';

// Initialize DOM service for active tab
async function initializeDomService(tabId: number) {
	const browserSession = {
		tab_id: tabId,
		frame_id: null
	};

	const domService = new DomService(
		browserSession,
		console,
		false,    // cross_origin_iframes
		true,     // paint_order_filtering
		15,       // max_iframes
		3         // max_iframe_depth
	);

	return domService;
}

// Serialize DOM for current tab
async function serializeTabDOM(tabId: number) {
	try {
		const domService = await initializeDomService(tabId);
		const serializedDom = await domService.get_serialized_dom_tree();

		// Store serialized DOM for later use
		await chrome.storage.local.set({
			[`dom_${tabId}`]: {
				timestamp: Date.now(),
				dom: serializedDom.llm_representation()
			}
		});

		return serializedDom;
	} catch (error) {
		console.error('Failed to serialize DOM:', error);
		throw error;
	}
}

// Handle extension icon click
chrome.action.onClicked.addListener(async (tab) => {
	if (tab.id) {
		const serialized = await serializeTabDOM(tab.id);
		console.log('DOM serialized successfully:', serialized);
	}
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	if (request.type === 'SERIALIZE_DOM') {
		chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
			if (tabs[0]?.id) {
				try {
					const result = await serializeTabDOM(tabs[0].id);
					sendResponse({ success: true, data: result });
				} catch (error) {
					sendResponse({ success: false, error: error.message });
				}
			}
		});
		return true; // Keep message channel open for async response
	}

	if (request.type === 'GET_ACCESSIBILITY_TREE') {
		chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
			if (tabs[0]?.id) {
				try {
					const axTree = await getAccessibilityTree(tabs[0].id);
					sendResponse({ success: true, data: axTree });
				} catch (error) {
					sendResponse({ success: false, error: error.message });
				}
			}
		});
		return true;
	}

	if (request.type === 'GET_FRAME_INFO') {
		chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
			if (tabs[0]?.id) {
				try {
					const frames = await getAllFrames(tabs[0].id);
					sendResponse({ success: true, data: frames });
				} catch (error) {
					sendResponse({ success: false, error: error.message });
				}
			}
		});
		return true;
	}
});

// ============================================================================
// 3. CONTENT SCRIPT (content.ts)
// ============================================================================
import {
	getDocumentTree,
	captureSnapshot,
	findElements,
	getElementAtPoint,
	scrollIntoView,
	clickElement,
	typeIntoElement,
	highlightElement,
	isElementInViewport,
	waitForElement,
	observeMutations
} from 'browser-use-dom-ts/chrome/contentScript';

// Capture and send DOM snapshot to background
async function captureAndSendSnapshot() {
	try {
		const snapshot = await captureSnapshot();
		chrome.runtime.sendMessage({
			type: 'DOM_SNAPSHOT',
			data: snapshot
		});
	} catch (error) {
		console.error('Failed to capture snapshot:', error);
	}
}

// Find interactive elements
function findInteractiveElements() {
	const buttons = findElements('button, [role="button"]');
	const links = findElements('a[href]');
	const inputs = findElements('input, textarea, select');

	return {
		buttons: buttons.length,
		links: links.length,
		inputs: inputs.length,
		total: buttons.length + links.length + inputs.length
	};
}

// Highlight elements on hover
document.addEventListener('mouseover', (event) => {
	const target = event.target as Element;
	if (target && target.getAttribute) {
		const selector = target.tagName.toLowerCase() +
			(target.id ? `#${target.id}` : '') +
			(target.className ? `.${target.className.split(' ')[0]}` : '');

		highlightElement(selector, 'blue', 500);
	}
});

// Auto-scroll to elements not in viewport
async function ensureVisible(selector: string) {
	if (!isElementInViewport(selector)) {
		scrollIntoView(selector, { behavior: 'smooth', block: 'center' });
		await waitForElement(selector, 1000);
	}
}

// Monitor DOM changes
const observer = observeMutations((mutations) => {
	for (const mutation of mutations) {
		if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
			console.log('New nodes added:', mutation.addedNodes);
			// React to DOM changes
		}
	}
});

// Listen for commands from extension
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	if (request.type === 'CLICK_ELEMENT') {
		const success = clickElement(request.selector);
		sendResponse({ success });
	}

	if (request.type === 'TYPE_TEXT') {
		const success = typeIntoElement(request.selector, request.text);
		sendResponse({ success });
	}

	if (request.type === 'GET_ELEMENT_AT_POINT') {
		const element = getElementAtPoint(request.x, request.y);
		sendResponse({
			found: !!element,
			tagName: element?.tagName,
			id: element?.id,
			className: element?.className
		});
	}

	if (request.type === 'CAPTURE_DOM') {
		const tree = getDocumentTree();
		sendResponse({ tree });
	}
});

// ============================================================================
// 4. POPUP SCRIPT (popup.ts)
// ============================================================================
// UI for interacting with the DOM service
async function analyzePage() {
	// Request DOM serialization
	chrome.runtime.sendMessage(
		{ type: 'SERIALIZE_DOM' },
		(response) => {
			if (response.success) {
				displayResults(response.data);
			} else {
				showError(response.error);
			}
		}
	);
}

async function getFrameInfo() {
	chrome.runtime.sendMessage(
		{ type: 'GET_FRAME_INFO' },
		(response) => {
			if (response.success) {
				console.log('Frames:', response.data);
				displayFrameTree(response.data);
			}
		}
	);
}

function displayResults(serializedDom: any) {
	const resultsDiv = document.getElementById('results');
	if (resultsDiv) {
		resultsDiv.innerHTML = `
			<h3>DOM Analysis Complete</h3>
			<pre>${JSON.stringify(serializedDom, null, 2)}</pre>
		`;
	}
}

function displayFrameTree(frames: any[]) {
	const frameDiv = document.getElementById('frames');
	if (frameDiv) {
		frameDiv.innerHTML = `
			<h3>Frame Structure</h3>
			<ul>
				${frames.map(f => `<li>${f.url} (ID: ${f.frameId})</li>`).join('')}
			</ul>
		`;
	}
}

function showError(error: string) {
	const errorDiv = document.getElementById('error');
	if (errorDiv) {
		errorDiv.innerHTML = `<p class="error">Error: ${error}</p>`;
	}
}

// Attach event listeners
document.addEventListener('DOMContentLoaded', () => {
	const analyzeBtn = document.getElementById('analyze-btn');
	const framesBtn = document.getElementById('frames-btn');

	analyzeBtn?.addEventListener('click', analyzePage);
	framesBtn?.addEventListener('click', getFrameInfo);
});

// ============================================================================
// 5. ADVANCED USE CASES
// ============================================================================

// A. Web Scraping Extension
async function scrapeProductInfo(tabId: number) {
	const domService = await initializeDomService(tabId);
	const domTree = await domService.get_dom_tree('main');

	// Find product elements
	const products = [];
	function findProducts(node: any) {
		if (node.attributes?.['data-product-id']) {
			products.push({
				id: node.attributes['data-product-id'],
				name: node.get_all_children_text(2),
				price: node.attributes['data-price']
			});
		}
		if (node.children_nodes) {
			for (const child of node.children_nodes) {
				findProducts(child);
			}
		}
	}
	findProducts(domTree);
	return products;
}

// B. Accessibility Checker
async function checkAccessibility(tabId: number) {
	const axTree = await getAccessibilityTree(tabId);
	const issues = [];

	// Check for missing alt text on images
	for (const node of axTree.nodes || []) {
		if (node.role?.value === 'img' && !node.name?.value) {
			issues.push({
				type: 'MISSING_ALT_TEXT',
				nodeId: node.nodeId
			});
		}
	}

	return issues;
}

// C. Form Auto-filler
async function autoFillForm(tabId: number, formData: any) {
	// Execute in all frames to handle embedded forms
	const results = await executeInAllFrames(tabId, () => {
		const inputs = document.querySelectorAll('input, textarea, select');
		const filled = [];

		for (const input of inputs) {
			const elem = input as HTMLInputElement;
			const name = elem.name || elem.id;

			if (name && formData[name]) {
				elem.value = formData[name];
				elem.dispatchEvent(new Event('input', { bubbles: true }));
				filled.push(name);
			}
		}

		return filled;
	});

	return results;
}

// D. Visual Testing
async function captureVisualState(tabId: number) {
	const domService = await initializeDomService(tabId);
	const serialized = await domService.get_serialized_dom_tree();

	// Create visual fingerprint
	const fingerprint = {
		timestamp: Date.now(),
		elementCount: Object.keys(serialized.selector_map).length,
		dom: serialized.llm_representation(['class', 'id'])
	};

	// Store for comparison
	await chrome.storage.local.set({
		[`visual_${tabId}_${Date.now()}`]: fingerprint
	});

	return fingerprint;
}

// ============================================================================
// 6. ERROR HANDLING & DEBUGGING
// ============================================================================

// Wrap all API calls with error handling
async function safeExecute<T>(
	operation: () => Promise<T>,
	fallback?: T
): Promise<T | undefined> {
	try {
		return await operation();
	} catch (error) {
		console.error('Operation failed:', error);
		if (error.message.includes('cross-origin')) {
			console.warn('Cross-origin frame detected, skipping...');
		}
		return fallback;
	}
}

// Debug helper
function debugDomTree(node: any, depth: number = 0) {
	const indent = '  '.repeat(depth);
	console.log(`${indent}${node.tag_name} [${node.node_id}]`, {
		attributes: node.attributes,
		visible: node.is_visible,
		scrollable: node.is_scrollable
	});

	if (node.children_nodes) {
		for (const child of node.children_nodes) {
			debugDomTree(child, depth + 1);
		}
	}
}

// ============================================================================
// 7. PERFORMANCE OPTIMIZATION
// ============================================================================

// Cache DOM service instances
const domServiceCache = new Map<number, DomService>();

async function getCachedDomService(tabId: number): Promise<DomService> {
	if (!domServiceCache.has(tabId)) {
		const service = await initializeDomService(tabId);
		domServiceCache.set(tabId, service);
	}
	return domServiceCache.get(tabId)!;
}

// Clean up on tab close
chrome.tabs.onRemoved.addListener((tabId) => {
	domServiceCache.delete(tabId);
});

// Batch operations
async function batchProcess(tabIds: number[]) {
	const results = await Promise.all(
		tabIds.map(tabId => safeExecute(() => serializeTabDOM(tabId)))
	);
	return results.filter(Boolean);
}

export {
	initializeDomService,
	serializeTabDOM,
	scrapeProductInfo,
	checkAccessibility,
	autoFillForm,
	captureVisualState
};