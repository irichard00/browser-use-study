/**
 * Utils - Helper functions for DOM processing
 * Converted from Python browser_use/dom/utils.py
 */

export function cap_text_length(text: string, max_length: number): string {
	/**
	 * Cap text to a maximum length, adding ellipsis if truncated
	 */
	if (!text || text.length <= max_length) {
		return text;
	}
	return text.substring(0, max_length) + '...';
}